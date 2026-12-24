from django.contrib.auth.models import User
from django.db import IntegrityError, transaction
from django.db.models import Q
from rest_framework import permissions, status, viewsets
from rest_framework.exceptions import NotFound, PermissionDenied, ValidationError
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from ..models import Friendship, Membership, Notification, World, WorldAccessRequest
from ..permissions import IsOwnerOrMember, IsWorldEditorOrAbove, IsWorldOwner
from ..serializers import (
    MembershipSerializer,
    UserPublicSerializer,
    WorldAccessRequestSerializer,
    WorldSerializer,
)
from .mixins import (
    RelatedViewSetMixin,
    annotate_user_counts,
    name_matches,
    public_name,
    world_list_queryset,
)


class WorldViewSet(viewsets.ModelViewSet):
    serializer_class = WorldSerializer
    permission_classes = [permissions.IsAuthenticated, IsOwnerOrMember]
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def get_permissions(self):
        if self.action == 'retrieve':
            return [IsOwnerOrMember()]
        if self.action in ('update', 'partial_update', 'destroy'):
            return [permissions.IsAuthenticated(), IsWorldOwner()]
        return [permissions.IsAuthenticated(), IsOwnerOrMember()]

    def get_queryset(self):
        qs = world_list_queryset(self.request.user)
        if not self.request.user.is_authenticated:
            if self.action == 'retrieve':
                return qs.filter(is_public=True).distinct()
            return qs.none()
        membership_filter = Q(owner=self.request.user) | Q(
            memberships__user=self.request.user,
            memberships__status=Membership.Status.ACTIVE,
        )
        if self.action == 'retrieve':
            return qs.filter(membership_filter | Q(is_public=True)).distinct()
        return qs.filter(membership_filter).distinct()

    def perform_create(self, serializer):
        serializer.save(owner=self.request.user)


class MembershipViewSet(RelatedViewSetMixin, viewsets.ModelViewSet):
    queryset = Membership.objects.select_related('user', 'user__profile').all()
    serializer_class = MembershipSerializer

    def get_permissions(self):
        if self.action in ('list', 'retrieve'):
            return [IsOwnerOrMember()]
        if self.action in ('update', 'partial_update'):
            return [permissions.IsAuthenticated(), IsWorldOwner()]
        if self.action == 'create':
            return [permissions.IsAuthenticated(), IsWorldEditorOrAbove()]
        if self.action == 'destroy':
            return [permissions.IsAuthenticated(), IsOwnerOrMember()]
        return [permissions.IsAuthenticated()]

    def perform_create(self, serializer):
        world_id = self.kwargs['world_id']
        world = World.objects.filter(pk=world_id).first()
        if world is None:
            raise NotFound('Світ не знайдено.')
        user_value = serializer.validated_data.get('user')
        user = (
            user_value
            if hasattr(user_value, 'id')
            else User.objects.filter(pk=user_value).first()
        )
        if user is None:
            raise ValidationError({'user': 'Користувача не знайдено.'})
        if world.owner_id == user.id:
            raise PermissionDenied('Власник вже є учасником світу.')
        role = serializer.validated_data.get('role', Membership.Role.VIEWER)
        if role == Membership.Role.OWNER:
            raise ValidationError({'role': 'Неможливо призначити роль owner.'})
        if world.owner_id != self.request.user.id and role != Membership.Role.VIEWER:
            raise PermissionDenied('Тільки власник світу може призначати роль редактора.')
        membership, created = Membership.objects.get_or_create(
            world_id=world_id,
            user=user,
            defaults={'role': role, 'status': Membership.Status.ACTIVE},
        )
        if not created:
            if membership.status == Membership.Status.ACTIVE:
                raise ValidationError('Цей користувач вже є учасником цього світу.')
            membership.status = Membership.Status.ACTIVE
            membership.role = role
            membership.save(update_fields=['status', 'role'])
        role_label = 'редактор' if role == Membership.Role.EDITOR else 'глядач'
        Notification.objects.create(
            user=user,
            notification_type=Notification.Type.WORLD_ACCESS_ACCEPTED,
            from_user=self.request.user,
            message=f'{public_name(self.request.user)} додає тебе до світу «{world.name}» ({role_label})',
        )
        serializer.instance = membership

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        world = instance.world
        if instance.user_id == world.owner_id:
            raise PermissionDenied('Неможливо видалити власника світу.')
        is_owner = world.owner_id == request.user.id
        is_self = instance.user_id == request.user.id
        if not (is_owner or is_self):
            raise PermissionDenied('Тільки власник або сам учасник може видалити доступ.')
        return super().destroy(request, *args, **kwargs)

    def perform_update(self, serializer):
        if (
            'user' in serializer.validated_data
            and serializer.validated_data['user'] != serializer.instance.user
        ):
            raise ValidationError({'user': 'Неможливо змінити користувача членства.'})
        if serializer.validated_data.get('role') == Membership.Role.OWNER:
            raise ValidationError({'role': 'Неможливо призначити роль owner.'})
        serializer.save()


class ParticipantSearchView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    throttle_scope = 'search'

    def get(self, request, world_id):
        query = request.query_params.get('q', '').strip()
        if len(query) < 2:
            return Response([])

        try:
            world = World.objects.get(pk=world_id)
        except World.DoesNotExist:
            return Response(
                {'detail': 'Світ не знайдено.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        if world.owner_id != request.user.id and not world.memberships.filter(
            user=request.user, status=Membership.Status.ACTIVE
        ).exists():
            return Response(
                {'detail': 'Доступ заборонено.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        existing_user_ids = set(world.memberships.values_list('user_id', flat=True))
        existing_user_ids.add(world.owner_id)

        users = list(
            annotate_user_counts(
                User.objects.filter(name_matches(query)).exclude(id__in=existing_user_ids)
            )[:20]
        )

        user_ids = [u.id for u in users]
        friendships = Friendship.objects.filter(
            Q(user_a_id__in=user_ids, user_b=request.user)
            | Q(user_b_id__in=user_ids, user_a=request.user),
            status=Friendship.Status.ACCEPTED,
        )
        friend_ids = {
            f.user_b_id if f.user_a_id == request.user.id else f.user_a_id
            for f in friendships
        }

        results = []
        for u in users:
            data = UserPublicSerializer(u, context={'request': request}).data
            data['is_friend'] = u.id in friend_ids
            results.append(data)

        return Response(results)


class WorldSearchView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        query = request.query_params.get('q', '').strip()

        base = world_list_queryset(request.user).filter(is_public=True)
        if len(query) < 2:
            # У каталозі без запиту показуємо чужі публічні світи для відкриття нового.
            worlds = (
                base.exclude(owner=request.user)
                .exclude(
                    memberships__user=request.user,
                    memberships__status=Membership.Status.ACTIVE,
                )
                .order_by('-created_at')[:20]
            )
        else:
            # При явному пошуку шукаємо по всіх публічних світах, включно з власними/спільними.
            worlds = base.filter(
                Q(name__icontains=query) | Q(description__icontains=query)
            ).order_by('-created_at')[:20]

        serializer = WorldSerializer(worlds, many=True, context={'request': request})
        return Response(serializer.data)


class WorldAccessRequestViewSet(viewsets.ModelViewSet):
    serializer_class = WorldAccessRequestSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_throttles(self):
        if self.action == 'create':
            self.throttle_scope = 'access_request'
            return [ScopedRateThrottle()]
        return super().get_throttles()

    def get_queryset(self):
        world_id = self.kwargs.get('world_id')
        if not world_id:
            return WorldAccessRequest.objects.none()
        world = World.objects.filter(pk=world_id).first()
        if world is None or world.owner_id != self.request.user.id:
            return WorldAccessRequest.objects.none()
        return WorldAccessRequest.objects.filter(world_id=world_id).select_related(
            'requester', 'requester__profile', 'world', 'world__owner', 'world__owner__profile'
        )

    def perform_create(self, serializer):
        world_id = self.kwargs['world_id']
        world = World.objects.filter(pk=world_id).first()
        if world is None or not world.is_public:
            raise NotFound('Світ не знайдено.')
        user = self.request.user
        if world.owner_id == user.id:
            raise ValidationError('Це твій світ.')
        if Membership.objects.filter(
            world=world, user=user, status=Membership.Status.ACTIVE
        ).exists():
            raise ValidationError('Ти вже маєш доступ до цього світу.')
        if WorldAccessRequest.objects.filter(
            world=world, requester=user, status=WorldAccessRequest.Status.PENDING
        ).exists():
            raise ValidationError('Запит на доступ уже очікує розгляду.')
        WorldAccessRequest.objects.filter(
            world=world, requester=user, status=WorldAccessRequest.Status.REJECTED
        ).delete()
        stale = WorldAccessRequest.objects.filter(
            world=world, requester=user, status=WorldAccessRequest.Status.ACCEPTED
        ).first()
        if stale is not None:
            if not Membership.objects.filter(
                world=world, user=user, status=Membership.Status.ACTIVE
            ).exists():
                stale.delete()
            else:
                raise ValidationError('Запит на доступ уже існує.')
        try:
            instance = serializer.save(requester=user, world=world)
        except IntegrityError:
            raise ValidationError('Запит на доступ уже існує.')
        Notification.objects.create(
            user=world.owner,
            notification_type=Notification.Type.WORLD_ACCESS_REQUEST,
            from_user=user,
            message=f'{public_name(user)} просить доступ до світу «{world.name}»',
            access_request=instance,
        )


class MyAccessRequestsView(APIView):
    """Вихідні pending-запити поточного користувача (requester=user)."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        qs = (
            WorldAccessRequest.objects.filter(
                requester=request.user, status=WorldAccessRequest.Status.PENDING
            )
            .select_related(
                'world', 'world__owner', 'world__owner__profile', 'requester', 'requester__profile'
            )
            .order_by('-created_at')
        )
        serializer = WorldAccessRequestSerializer(qs, many=True, context={'request': request})
        return Response(serializer.data)


class AcceptWorldAccessRequestView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        with transaction.atomic():
            try:
                access_request = (
                    WorldAccessRequest.objects.select_for_update()
                    .select_related('world', 'requester')
                    .get(pk=pk)
                )
            except WorldAccessRequest.DoesNotExist:
                return Response(
                    {'detail': 'Запит не знайдено.'},
                    status=status.HTTP_404_NOT_FOUND,
                )

            world = access_request.world
            if world.owner_id != request.user.id:
                return Response(
                    {'detail': 'Лише власник світу може приймати запити.'},
                    status=status.HTTP_403_FORBIDDEN,
                )

            if access_request.status != WorldAccessRequest.Status.PENDING:
                return Response(
                    {'detail': 'Цей запит уже оброблено.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            access_request.status = WorldAccessRequest.Status.ACCEPTED
            access_request.save(update_fields=['status'])

            membership, _ = Membership.objects.get_or_create(
                world=world,
                user=access_request.requester,
                defaults={'role': Membership.Role.VIEWER, 'status': Membership.Status.ACTIVE},
            )
            if membership.status != Membership.Status.ACTIVE:
                membership.status = Membership.Status.ACTIVE
                membership.save(update_fields=['status'])

            Notification.objects.create(
                user=access_request.requester,
                notification_type=Notification.Type.WORLD_ACCESS_ACCEPTED,
                from_user=request.user,
                message=f'Твій запит на доступ до світу «{world.name}» прийнято',
                access_request=access_request,
            )

        return Response(
            WorldAccessRequestSerializer(access_request, context={'request': request}).data
        )


class RejectWorldAccessRequestView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        with transaction.atomic():
            try:
                access_request = (
                    WorldAccessRequest.objects.select_for_update()
                    .select_related('world', 'requester')
                    .get(pk=pk)
                )
            except WorldAccessRequest.DoesNotExist:
                return Response(
                    {'detail': 'Запит не знайдено.'},
                    status=status.HTTP_404_NOT_FOUND,
                )

            world = access_request.world
            if world.owner_id != request.user.id:
                return Response(
                    {'detail': 'Лише власник світу може відхиляти запити.'},
                    status=status.HTTP_403_FORBIDDEN,
                )

            if access_request.status != WorldAccessRequest.Status.PENDING:
                return Response(
                    {'detail': 'Цей запит уже оброблено.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            access_request.status = WorldAccessRequest.Status.REJECTED
            access_request.save(update_fields=['status'])

            Notification.objects.create(
                user=access_request.requester,
                notification_type=Notification.Type.WORLD_ACCESS_REJECTED,
                from_user=request.user,
                message=f'Твій запит на доступ до світу «{world.name}» відхилено',
                access_request=access_request,
            )

        return Response(
            WorldAccessRequestSerializer(access_request, context={'request': request}).data
        )
