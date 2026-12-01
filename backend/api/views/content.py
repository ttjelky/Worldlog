from concurrent.futures import ThreadPoolExecutor, wait
from datetime import date
import time

from django.db import IntegrityError, transaction
from django.db.models import Count, Min, Prefetch, Q
from django.utils import timezone
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import NotFound, ValidationError
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from ..models import (
    Bookmark,
    Epoch,
    HistoryEvent,
    Idea,
    IdeaVote,
    Location,
    LocationScreenshot,
    Note,
    Player,
    Project,
    Relationship,
    TodoItem,
    WikiPage,
    World,
)
from ..permissions import IsOwnerOrMember, IsWorldEditorOrAbove
from ..serializers import (
    BookmarkSerializer,
    EpochSerializer,
    HistoryEventSerializer,
    IdeaSerializer,
    LocationScreenshotSerializer,
    LocationSerializer,
    NoteSerializer,
    PlayerSerializer,
    ProjectSerializer,
    RELATION_MODEL_MAP,
    RelationshipSerializer,
    TodoItemSerializer,
    WikiPageSerializer,
)
from ..services import build_safe_opener, build_wiki_graph, check_url, is_url_allowed
from .mixins import RelatedViewSetMixin

ENTITY_NAME_FIELDS = {
    'player': 'nickname',
    'location': 'name',
    'wiki_page': 'title',
    'project': 'title',
    'todo': 'title',
    'event': 'title',
    'note': 'title',
    'bookmark': 'title',
    'idea': 'title',
}


def _auto_game_day(world, event_date, explicit):
    """Ігровий день події від start_date світу. Явне значення не чіпаємо."""
    if explicit is not None:
        return explicit
    if world is None or not world.start_date or not event_date:
        return None
    delta = (event_date - world.start_date).days + 1
    return delta if delta >= 1 else None


class PlayerViewSet(RelatedViewSetMixin, viewsets.ModelViewSet):
    queryset = Player.objects.select_related('home_location', 'user').all()
    serializer_class = PlayerSerializer
    parser_classes = [JSONParser, MultiPartParser, FormParser]


class LocationViewSet(RelatedViewSetMixin, viewsets.ModelViewSet):
    queryset = Location.objects.prefetch_related('screenshots').all()
    serializer_class = LocationSerializer


class LocationScreenshotViewSet(viewsets.ModelViewSet):
    queryset = LocationScreenshot.objects.all()
    serializer_class = LocationScreenshotSerializer
    permission_classes = [permissions.IsAuthenticated, IsOwnerOrMember]
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def get_permissions(self):
        if self.action in ('list', 'retrieve'):
            return [permissions.IsAuthenticated(), IsOwnerOrMember()]
        return [permissions.IsAuthenticated(), IsWorldEditorOrAbove()]

    def get_queryset(self):
        return LocationScreenshot.objects.filter(
            location_id=self.kwargs.get('location_id'),
            location__world_id=self.kwargs.get('world_id'),
        )

    def perform_create(self, serializer):
        world_id = self.kwargs['world_id']
        location_id = self.kwargs['location_id']
        with transaction.atomic():
            location = (
                Location.objects.select_for_update()
                .filter(pk=location_id, world_id=world_id)
                .first()
            )
            if location is None:
                raise NotFound('Локацію не знайдено в цьому світі.')
            if LocationScreenshot.objects.filter(location_id=location.pk).count() >= 8:
                raise ValidationError('Максимум 8 фото на локацію.')
            serializer.save(location=location)

    def perform_destroy(self, instance):
        instance.delete()


class TodoViewSet(RelatedViewSetMixin, viewsets.ModelViewSet):
    queryset = TodoItem.objects.select_related('assigned_player').all()
    serializer_class = TodoItemSerializer

    def perform_create(self, serializer):
        world_id = self.kwargs['world_id']
        if not World.objects.filter(pk=world_id).exists():
            raise NotFound('Світ не знайдено.')
        project = serializer.validated_data.get('project')
        if not serializer.validated_data.get('order'):
            min_order = TodoItem.objects.filter(
                world_id=world_id, project=project
            ).aggregate(m=Min('order'))['m']
            serializer.save(
                world_id=world_id,
                order=(min_order - 1) if min_order is not None else 0,
            )
        else:
            serializer.save(world_id=world_id)

    @action(detail=False, methods=['post'], url_path='bulk-toggle')
    def bulk_toggle(self, request, world_id=None):
        """Масово позначити/зняти виконання завдань у межах проєкту або списку ID."""
        is_done = bool(request.data.get('is_done'))
        project_id = request.data.get('project', '__unset__')
        ids = request.data.get('ids')
        qs = TodoItem.objects.filter(world_id=world_id)
        if isinstance(ids, list) and ids:
            qs = qs.filter(id__in=ids)
        elif project_id != '__unset__':
            qs = qs.filter(project_id=project_id)
        else:
            raise ValidationError('Вкажіть project або ids.')
        updated = qs.update(is_done=is_done)
        self._touch_world(world_id)
        return Response({'ok': True, 'updated': updated, 'is_done': is_done})

    @action(detail=False, methods=['post'], url_path='reorder')
    def reorder(self, request, world_id=None):
        """Переставити завдання: {project: id|null, ids: [...] зверху вниз}."""
        ids = request.data.get('ids')
        project_id = request.data.get('project')
        if not isinstance(ids, list) or not ids:
            raise ValidationError('Поле ids має бути непорожнім списком.')
        with transaction.atomic():
            todos = list(
                TodoItem.objects.select_for_update().filter(world_id=world_id, id__in=ids)
            )
            if len(todos) != len(set(ids)):
                raise ValidationError('Знайдено не всі завдання в цьому світі.')
            if project_id is None:
                if any(t.project_id is not None for t in todos):
                    raise ValidationError("Усі завдання мають бути неприв'язаними.")
            elif any(t.project_id != project_id for t in todos):
                raise ValidationError('Усі завдання мають належати одному проєкту.')
            order_map = {todo_id: index for index, todo_id in enumerate(ids)}
            for todo in todos:
                todo.order = order_map[todo.id]
            TodoItem.objects.bulk_update(todos, ['order'])
        return Response({'ok': True, 'ids': ids})


class HistoryEventViewSet(RelatedViewSetMixin, viewsets.ModelViewSet):
    queryset = HistoryEvent.objects.select_related('epoch').all()
    serializer_class = HistoryEventSerializer
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def perform_create(self, serializer):
        world_id = self.kwargs['world_id']
        world = World.objects.filter(pk=world_id).first()
        if world is None:
            raise NotFound('Світ не знайдено.')
        data = serializer.validated_data
        epoch = (
            data.get('epoch')
            or Epoch.objects.filter(world_id=world_id, end_date__isnull=True).first()
            or Epoch.objects.filter(world_id=world_id).order_by('-created_at').first()
        )
        if epoch is not None and str(epoch.world_id) != str(world_id):
            raise ValidationError({'epoch': 'Розділ належить іншому світу.'})
        data['world_id'] = world_id
        data['game_day'] = _auto_game_day(
            world, data.get('date') or date.today(), data.get('game_day')
        )
        if epoch:
            data['epoch'] = epoch
        serializer.save(**data)

    def perform_update(self, serializer):
        world_id = self.kwargs.get('world_id')
        epoch = serializer.validated_data.get('epoch')
        if epoch is not None and world_id is not None and str(epoch.world_id) != str(world_id):
            raise ValidationError({'epoch': 'Розділ належить іншому світу.'})
        kwargs = {}
        if 'date' in serializer.validated_data and 'game_day' not in serializer.validated_data:
            world = World.objects.filter(pk=world_id).first()
            kwargs['game_day'] = _auto_game_day(world, serializer.validated_data['date'], None)
        serializer.save(**kwargs)


class EpochViewSet(RelatedViewSetMixin, viewsets.ModelViewSet):
    queryset = Epoch.objects.all()
    serializer_class = EpochSerializer

    def get_queryset(self):
        # Анотація прибирає N+1 запити для events_count на кожній епосі.
        return super().get_queryset().annotate(annotated_events_count=Count('events'))

    @action(detail=True, methods=['post'])
    def close(self, request, world_id=None, pk=None):
        """Завершити розділ (і за бажанням одразу почати новий, якщо передано name)."""
        new_name = (request.data.get('name') or '').strip()

        with transaction.atomic():
            epoch = self.get_object()
            epoch = Epoch.objects.select_for_update().get(pk=epoch.pk)
            if epoch.end_date is not None:
                raise ValidationError('Розділ вже завершено.')
            if new_name and Epoch.objects.filter(world_id=epoch.world_id, name=new_name).exists():
                raise ValidationError({'name': 'Розділ з такою назвою вже існує.'})

            epoch.end_date = timezone.localdate()
            epoch.save(update_fields=['end_date'])

            new_epoch = (
                Epoch.objects.create(world_id=epoch.world_id, name=new_name) if new_name else None
            )

        self._touch_world(epoch.world_id)
        return Response(
            {
                'closed': EpochSerializer(epoch, context={'request': request}).data,
                'new': (
                    EpochSerializer(new_epoch, context={'request': request}).data
                    if new_epoch
                    else None
                ),
            },
            status=status.HTTP_201_CREATED if new_epoch else status.HTTP_200_OK,
        )

    def destroy(self, request, *args, **kwargs):
        epoch = self.get_object()
        if epoch.events.exists():
            raise ValidationError('Не можна видалити розділ, що містить події.')
        return super().destroy(request, *args, **kwargs)


class NoteViewSet(RelatedViewSetMixin, viewsets.ModelViewSet):
    queryset = Note.objects.all()
    serializer_class = NoteSerializer

    @action(detail=True, methods=['post'], url_path='promote-to-wiki')
    def promote_to_wiki(self, request, world_id=None, pk=None):
        """Створити сторінку Вікі на основі нотатки та перенести зв'язки (опціонально видалити нотатку)."""
        delete_note = bool(request.data.get('delete_note', False))
        page_type = request.data.get('page_type') or WikiPage.PageType.CUSTOM
        valid_types = {choice[0] for choice in WikiPage.PageType.choices}
        if page_type not in valid_types:
            page_type = WikiPage.PageType.CUSTOM

        with transaction.atomic():
            note = self.get_object()
            base_title = (note.title or 'Нотатка').strip() or 'Нотатка'
            title = base_title
            suffix = 2
            while WikiPage.objects.filter(world_id=note.world_id, title__iexact=title).exists():
                title = f'{base_title} ({suffix})'
                suffix += 1
            page = WikiPage.objects.create(
                world_id=note.world_id,
                title=title,
                page_type=page_type,
                content=note.content,
                tags=note.tags,
            )
            if delete_note:
                Relationship.objects.filter(
                    world_id=note.world_id,
                    source_type=Relationship.SourceType.NOTE,
                    source_id=note.pk,
                ).update(
                    source_type=Relationship.SourceType.WIKI_PAGE,
                    source_id=page.pk,
                )
                Relationship.objects.filter(
                    world_id=note.world_id,
                    target_type=Relationship.SourceType.NOTE,
                    target_id=note.pk,
                ).update(
                    target_type=Relationship.SourceType.WIKI_PAGE,
                    target_id=page.pk,
                )
                note.delete()
        self._touch_world(page.world_id)
        return Response(
            WikiPageSerializer(page, context={'request': request}).data,
            status=status.HTTP_201_CREATED,
        )


class ProjectViewSet(RelatedViewSetMixin, viewsets.ModelViewSet):
    queryset = Project.objects.all()
    serializer_class = ProjectSerializer

    def get_queryset(self):
        queryset = super().get_queryset()
        return queryset.annotate(
            todos_count=Count('todos', distinct=True),
            todos_done=Count('todos', filter=Q(todos__is_done=True), distinct=True),
        )


class BookmarkViewSet(RelatedViewSetMixin, viewsets.ModelViewSet):
    queryset = Bookmark.objects.all()
    serializer_class = BookmarkSerializer

    _is_url_allowed = staticmethod(is_url_allowed)
    _build_safe_opener = staticmethod(build_safe_opener)
    _check_url = staticmethod(check_url)

    def get_permissions(self):
        if self.action == 'check':
            return [permissions.IsAuthenticated(), IsOwnerOrMember()]
        return super().get_permissions()

    def get_throttles(self):
        if self.action == 'check':
            self.throttle_scope = 'linkcheck'
            return [ScopedRateThrottle()]
        return super().get_throttles()

    @action(detail=False, methods=['post'], url_path='check')
    def check(self, request, world_id=None):
        """Перевірити доступність посилань (до 20 ID за раз)."""
        ids = request.data.get('ids') or []
        qs = self.get_queryset()
        if ids:
            try:
                ids = [int(i) for i in ids]
            except (TypeError, ValueError):
                ids = []
            qs = qs.filter(pk__in=ids)
        targets = list(qs[:20])
        if not targets:
            return Response({})
        # Загальний бюджет часу (12 с), щоб ніколи не блокувати WSGI-воркер до таймауту.
        deadline = time.monotonic() + 12.0
        results = {}
        pool = ThreadPoolExecutor(max_workers=min(8, len(targets)))
        try:
            future_to_bookmark = {
                pool.submit(self._check_url, b.url): b for b in targets
            }
            remaining = max(0.1, deadline - time.monotonic())
            done, not_done = wait(future_to_bookmark.keys(), timeout=remaining)
            for fut in done:
                b = future_to_bookmark[fut]
                try:
                    results[b.pk] = fut.result()
                except Exception:
                    results[b.pk] = {'ok': False, 'status': 0}
            for fut in not_done:
                fut.cancel()
                b = future_to_bookmark[fut]
                results[b.pk] = {'ok': False, 'status': 0, 'timeout': True}
        finally:
            pool.shutdown(wait=False, cancel_futures=True)
        return Response(results)


class IdeaViewSet(RelatedViewSetMixin, viewsets.ModelViewSet):
    queryset = Idea.objects.all()
    serializer_class = IdeaSerializer

    def get_queryset(self):
        qs = super().get_queryset()
        user = self.request.user
        if user.is_authenticated:
            return qs.prefetch_related(
                Prefetch(
                    'idea_votes',
                    queryset=IdeaVote.objects.filter(user=user),
                    to_attr='my_votes',
                )
            )
        return qs

    @action(detail=True, methods=['post'])
    def vote(self, request, world_id=None, pk=None):
        """Голосування за ідею — один голос одного юзера."""
        with transaction.atomic():
            idea = self.get_object()
            idea = Idea.objects.select_for_update().get(pk=idea.pk)
            vote_obj, created = IdeaVote.objects.get_or_create(idea=idea, user=request.user)
            if not created:
                return Response(
                    {'detail': 'Ви вже голосували за цю ідею.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            idea.votes = IdeaVote.objects.filter(idea=idea).count()
            idea.save(update_fields=['votes'])
            idea.my_votes = [vote_obj]
        return Response(IdeaSerializer(idea, context={'request': request}).data)

    @action(detail=True, methods=['post'])
    def unvote(self, request, world_id=None, pk=None):
        with transaction.atomic():
            idea = self.get_object()
            idea = Idea.objects.select_for_update().get(pk=idea.pk)
            deleted, _ = IdeaVote.objects.filter(idea=idea, user=request.user).delete()
            if not deleted:
                return Response(
                    {'detail': 'Ви не голосували за цю ідею.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            idea.votes = IdeaVote.objects.filter(idea=idea).count()
            idea.save(update_fields=['votes'])
            idea.my_votes = []
        return Response(IdeaSerializer(idea, context={'request': request}).data)

    @action(detail=True, methods=['post'])
    def convert(self, request, world_id=None, pk=None):
        """Атомарно перетворює ідею на проєкт і переносить її зв'язки."""
        with transaction.atomic():
            idea = self.get_object()
            idea = Idea.objects.select_for_update().get(pk=idea.pk)
            if idea.status == Idea.Status.REJECTED:
                raise ValidationError('Відхилену ідею не можна перетворити на проєкт.')
            project = Project.objects.create(
                world_id=idea.world_id,
                title=idea.title,
                description=idea.content,
            )
            Relationship.objects.filter(
                world_id=idea.world_id,
                source_type=Relationship.SourceType.IDEA,
                source_id=idea.pk,
            ).update(
                source_type=Relationship.SourceType.PROJECT,
                source_id=project.pk,
            )
            Relationship.objects.filter(
                world_id=idea.world_id,
                target_type=Relationship.SourceType.IDEA,
                target_id=idea.pk,
            ).update(
                target_type=Relationship.SourceType.PROJECT,
                target_id=project.pk,
            )
            idea.delete()
        self._touch_world(project.world_id)
        return Response(
            ProjectSerializer(project, context={'request': request}).data,
            status=status.HTTP_201_CREATED,
        )

    def get_permissions(self):
        if self.action in ('vote', 'unvote'):
            return [permissions.IsAuthenticated(), IsOwnerOrMember()]
        return super().get_permissions()


class WikiPageViewSet(RelatedViewSetMixin, viewsets.ModelViewSet):
    queryset = WikiPage.objects.all()
    serializer_class = WikiPageSerializer
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def get_permissions(self):
        if self.action == 'graph':
            return [IsOwnerOrMember()]
        return super().get_permissions()

    @action(detail=False, methods=['get'], url_path='graph')
    def graph(self, request, world_id=None):
        """Граф зв'язків вікі та елементів світу."""
        return Response(build_wiki_graph(self.kwargs.get('world_id')))


class RelationshipViewSet(RelatedViewSetMixin, viewsets.ModelViewSet):
    queryset = Relationship.objects.all()
    serializer_class = RelationshipSerializer

    def get_queryset(self):
        queryset = super().get_queryset()
        params = self.request.query_params
        if params.get('source_type') and params.get('source_id'):
            try:
                source_id = int(params['source_id'])
            except (TypeError, ValueError):
                return queryset.none()
            queryset = queryset.filter(
                source_type=params['source_type'], source_id=source_id
            )
        if params.get('target_type') and params.get('target_id'):
            try:
                target_id = int(params['target_id'])
            except (TypeError, ValueError):
                return queryset.none()
            queryset = queryset.filter(
                target_type=params['target_type'], target_id=target_id
            )
        return queryset

    def perform_create(self, serializer):
        try:
            super().perform_create(serializer)
        except IntegrityError:
            raise ValidationError("Такий зв'язок вже існує.")

    def perform_update(self, serializer):
        try:
            super().perform_update(serializer)
        except IntegrityError:
            raise ValidationError("Такий зв'язок вже існує.")

    def list(self, request, *args, **kwargs):
        items = list(self.filter_queryset(self.get_queryset()))
        world_id = self.kwargs.get('world_id')
        by_type = {}
        for rel in items:
            by_type.setdefault(rel.source_type, set()).add(rel.source_id)
            by_type.setdefault(rel.target_type, set()).add(rel.target_id)
        entity_names = {}
        for etype, ids in by_type.items():
            model = RELATION_MODEL_MAP.get(etype)
            if model is None:
                continue
            for obj in model.objects.filter(world_id=world_id, pk__in=ids):
                entity_names[(etype, obj.pk)] = str(obj)
        ctx = {**self.get_serializer_context(), 'entity_names': entity_names}
        serializer = self.get_serializer(items, many=True, context=ctx)
        return Response(serializer.data)


class WorldEntitiesView(APIView):
    """Список сутностей світу для пікера зв'язків у картках."""

    permission_classes = [IsOwnerOrMember]

    def get(self, request, world_id):
        world = World.objects.filter(pk=world_id).first()
        if world is None:
            return Response({'detail': 'Світ не знайдено.'}, status=status.HTTP_404_NOT_FOUND)
        if not world.is_public:
            if (
                not request.user.is_authenticated
                or (
                    world.owner_id != request.user.id
                    and not world.memberships.filter(user=request.user, status='active').exists()
                )
            ):
                return Response({'detail': 'Доступ заборонено.'}, status=status.HTTP_403_FORBIDDEN)

        q = request.query_params.get('q', '').strip()
        entity_type = request.query_params.get('type')
        exclude_type = request.query_params.get('exclude_type')
        raw_exclude_id = request.query_params.get('exclude_id')
        exclude_id = None
        if raw_exclude_id not in (None, ''):
            try:
                exclude_id = int(raw_exclude_id)
            except (TypeError, ValueError):
                exclude_id = None
        try:
            limit = min(int(request.query_params.get('limit', 200)), 500)
        except (TypeError, ValueError):
            limit = 200

        types = [
            (etype, model)
            for etype, model in RELATION_MODEL_MAP.items()
            if not entity_type or etype == entity_type
        ]
        per_type_limit = limit if len(types) <= 1 else max(15, limit // len(types))
        results = []
        for etype, model in types:
            name_field = ENTITY_NAME_FIELDS[etype]
            qs = model.objects.filter(world_id=world_id)
            if q:
                qs = qs.filter(**{f'{name_field}__icontains': q})
            if exclude_type == etype and exclude_id is not None:
                qs = qs.exclude(pk=exclude_id)
            for obj in qs.order_by(name_field)[:per_type_limit]:
                results.append(
                    {'id': obj.pk, 'type': etype, 'name': getattr(obj, name_field)}
                )
        return Response(results[:limit])
