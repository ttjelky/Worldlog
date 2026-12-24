from django.db.models import Count, IntegerField, OuterRef, Prefetch, Q, Subquery, Value
from django.db.models.functions import Coalesce
from django.utils import timezone
from rest_framework import permissions
from rest_framework.exceptions import NotFound

from ..models import (
    Epoch,
    Friendship,
    HistoryEvent,
    Idea,
    Location,
    Membership,
    Note,
    Player,
    Project,
    TodoItem,
    WikiPage,
    World,
)
from ..permissions import IsOwnerOrMember, IsWorldEditorOrAbove


def public_name(user):
    """Імʼя для сповіщень: відображуване, а без нього нікнейм, як і в інтерфейсі."""
    profile = getattr(user, 'profile', None)
    return (profile.display_name if profile else '') or user.username


def name_matches(query):
    """Пошук людей: інтерфейс показує відображуване імʼя, тож шукаємо і за ним."""
    return Q(username__icontains=query) | Q(profile__display_name__icontains=query)


def _world_count_subquery(model, **extra_filters):
    qs = model.objects.filter(world=OuterRef('pk'), **extra_filters)
    return Coalesce(
        Subquery(
            qs.values('world').annotate(c=Count('pk')).values('c')[:1],
            output_field=IntegerField(),
        ),
        Value(0),
    )


def world_list_queryset(user):
    """Світи з лічильниками через корельовані підзапити (без Cartesian JOIN),
    select_related для власника та prefetch лише своїх memberships."""
    my_memberships_qs = (
        Membership.objects.filter(user=user)
        if getattr(user, 'is_authenticated', False)
        else Membership.objects.none()
    )
    return (
        World.objects.select_related('owner', 'owner__profile')
        .prefetch_related(
            Prefetch(
                'memberships',
                queryset=my_memberships_qs,
                to_attr='my_membership',
            )
        )
        .annotate(
            players_count=_world_count_subquery(Player),
            locations_count=_world_count_subquery(Location),
            todos_count=_world_count_subquery(TodoItem),
            todos_done=_world_count_subquery(TodoItem, is_done=True),
            history_count=_world_count_subquery(HistoryEvent),
            epochs_count=_world_count_subquery(Epoch),
            notes_count=_world_count_subquery(Note),
            projects_count=_world_count_subquery(Project),
            ideas_count=_world_count_subquery(Idea),
            wiki_count=_world_count_subquery(WikiPage),
        )
    )


def annotate_user_counts(queryset):
    """Підвантажує профіль і скалярні лічильники світів/друзів без N+1."""
    friends_as_a = Coalesce(
        Subquery(
            Friendship.objects.filter(
                user_a=OuterRef('pk'), status=Friendship.Status.ACCEPTED
            )
            .values('user_a')
            .annotate(c=Count('pk'))
            .values('c')[:1],
            output_field=IntegerField(),
        ),
        Value(0),
    )
    friends_as_b = Coalesce(
        Subquery(
            Friendship.objects.filter(
                user_b=OuterRef('pk'), status=Friendship.Status.ACCEPTED
            )
            .values('user_b')
            .annotate(c=Count('pk'))
            .values('c')[:1],
            output_field=IntegerField(),
        ),
        Value(0),
    )
    return queryset.select_related('profile').annotate(
        annotated_all_worlds_count=Coalesce(
            Subquery(
                World.objects.filter(owner=OuterRef('pk'))
                .values('owner')
                .annotate(c=Count('pk'))
                .values('c')[:1],
                output_field=IntegerField(),
            ),
            Value(0),
        ),
        annotated_public_worlds_count=Coalesce(
            Subquery(
                World.objects.filter(owner=OuterRef('pk'), is_public=True)
                .values('owner')
                .annotate(c=Count('pk'))
                .values('c')[:1],
                output_field=IntegerField(),
            ),
            Value(0),
        ),
        annotated_friends_count=friends_as_a + friends_as_b,
    )


class RelatedViewSetMixin:
    permission_classes = [IsOwnerOrMember]

    def get_permissions(self):
        if self.action in ('list', 'retrieve'):
            return [IsOwnerOrMember()]
        return [permissions.IsAuthenticated(), IsWorldEditorOrAbove()]

    def get_queryset(self):
        queryset = super().get_queryset()
        world_id = self.kwargs.get('world_id')
        if world_id:
            queryset = queryset.filter(world_id=world_id)
        return queryset

    def _touch_world(self, world_id):
        if world_id:
            World.objects.filter(pk=world_id).update(updated_at=timezone.now())

    def perform_create(self, serializer):
        world_id = self.kwargs['world_id']
        if not World.objects.filter(pk=world_id).exists():
            raise NotFound('Світ не знайдено.')
        serializer.save(world_id=world_id)
        self._touch_world(world_id)

    def perform_update(self, serializer):
        serializer.save()
        self._touch_world(self.kwargs.get('world_id'))

    def perform_destroy(self, instance):
        world_id = getattr(instance, 'world_id', None) or self.kwargs.get('world_id')
        instance.delete()
        self._touch_world(world_id)
