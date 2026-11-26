from django.contrib.auth.models import User
from django.db import IntegrityError
from django.db.models import Q
from rest_framework import permissions, status, viewsets
from rest_framework.response import Response
from rest_framework.views import APIView

from ..models import Friendship, Membership, Notification
from ..serializers import (
    FriendshipSerializer,
    NotificationSerializer,
    UserPublicSerializer,
    WorldSerializer,
)
from .mixins import annotate_user_counts, world_list_queryset


class FriendshipViewSet(viewsets.ViewSet):
    permission_classes = [permissions.IsAuthenticated]

    def list(self, request):
        user = request.user
        friendships = Friendship.objects.filter(
            Q(user_a=user) | Q(user_b=user)
        ).select_related('user_a', 'user_b', 'user_a__profile', 'user_b__profile', 'sender')

        status_filter = request.query_params.get('status')
        if status_filter:
            friendships = friendships.filter(status=status_filter)

        serializer = FriendshipSerializer(
            friendships,
            many=True,
            context={'request': request.user, 'request_obj': request},
        )
        return Response(serializer.data)

    def destroy(self, request, pk=None):
        user = request.user
        try:
            friendship = Friendship.objects.get(pk=pk)
        except Friendship.DoesNotExist:
            return Response(
                {'detail': 'Friendship not found.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        if friendship.status != Friendship.Status.ACCEPTED:
            return Response(
                {'detail': 'This is not an active friendship.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if user.id not in (friendship.user_a_id, friendship.user_b_id):
            return Response(
                {'detail': 'Not your friendship.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        friendship.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class SendFriendRequestView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    throttle_scope = 'friend'

    def post(self, request):
        user = request.user
        target_id = request.data.get('user_id')

        if not target_id:
            return Response(
                {'detail': 'user_id is required.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            target = User.objects.get(pk=target_id)
        except User.DoesNotExist:
            return Response(
                {'detail': 'User not found.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        if target.id == user.id:
            return Response(
                {'detail': 'Cannot send friend request to yourself.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        user_a_id, user_b_id = sorted([user.id, target.id])

        existing = Friendship.objects.filter(
            user_a_id=user_a_id, user_b_id=user_b_id
        ).first()

        if existing:
            if existing.status == Friendship.Status.ACCEPTED:
                return Response(
                    {'detail': 'You are already friends.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if existing.status == Friendship.Status.BLOCKED:
                return Response(
                    {'detail': 'Unable to send friend request.'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if existing.status == Friendship.Status.PENDING:
                sender_id = existing.sender_id or existing.user_a_id
                if sender_id == user.id:
                    return Response(
                        {'detail': 'Friend request already sent.'},
                        status=status.HTTP_400_BAD_REQUEST,
                    )
                existing.status = Friendship.Status.ACCEPTED
                existing.save()
                Notification.objects.create(
                    user_id=sender_id,
                    notification_type=Notification.Type.FRIEND_ACCEPTED,
                    from_user=user,
                    message=f'{user.username} прийняв ваш запит у друзі',
                )
                serializer = FriendshipSerializer(
                    existing, context={'request': user, 'request_obj': request}
                )
                return Response(serializer.data, status=status.HTTP_200_OK)

        try:
            friendship = Friendship.objects.create(
                user_a_id=user_a_id,
                user_b_id=user_b_id,
                sender=user,
                status=Friendship.Status.PENDING,
            )
        except IntegrityError:
            return Response(
                {'detail': 'Friend request already exists.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        Notification.objects.create(
            user=target,
            notification_type=Notification.Type.FRIEND_REQUEST,
            from_user=user,
            message=f'{user.username} хоче додати вас у друзі',
        )

        serializer = FriendshipSerializer(
            friendship, context={'request': user, 'request_obj': request}
        )
        return Response(serializer.data, status=status.HTTP_201_CREATED)


class AcceptFriendRequestView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    throttle_scope = 'friend'

    def post(self, request, pk):
        user = request.user
        try:
            friendship = Friendship.objects.get(pk=pk)
        except Friendship.DoesNotExist:
            return Response(
                {'detail': 'Friend request not found.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        if user.id not in (friendship.user_a_id, friendship.user_b_id):
            return Response(
                {'detail': 'Not your friendship.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        sender_id = friendship.sender_id or friendship.user_a_id
        if sender_id == user.id:
            return Response(
                {'detail': 'You can only accept requests sent to you.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        if friendship.status != Friendship.Status.PENDING:
            return Response(
                {'detail': 'This request is no longer pending.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        friendship.status = Friendship.Status.ACCEPTED
        friendship.save()

        Notification.objects.create(
            user_id=(friendship.sender_id or friendship.user_a_id),
            notification_type=Notification.Type.FRIEND_ACCEPTED,
            from_user=user,
            message=f'{user.username} прийняв ваш запит у друзі',
        )

        serializer = FriendshipSerializer(
            friendship, context={'request': user, 'request_obj': request}
        )
        return Response(serializer.data)


class RejectFriendRequestView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    throttle_scope = 'friend'

    def post(self, request, pk):
        user = request.user
        try:
            friendship = Friendship.objects.get(pk=pk)
        except Friendship.DoesNotExist:
            return Response(
                {'detail': 'Friend request not found.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        if user.id not in (friendship.user_a_id, friendship.user_b_id):
            return Response(
                {'detail': 'Not your friendship.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        sender_id = friendship.sender_id or friendship.user_a_id
        if sender_id == user.id:
            return Response(
                {'detail': 'You can only reject requests sent to you.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        if friendship.status != Friendship.Status.PENDING:
            return Response(
                {'detail': 'This request is no longer pending.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        friendship.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class CancelFriendRequestView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    throttle_scope = 'friend'

    def post(self, request, pk):
        user = request.user
        try:
            friendship = Friendship.objects.get(pk=pk)
        except Friendship.DoesNotExist:
            return Response(
                {'detail': 'Friend request not found.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        if user.id not in (friendship.user_a_id, friendship.user_b_id):
            return Response(
                {'detail': 'Not your friendship.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        sender_id = friendship.sender_id or friendship.user_a_id
        if sender_id != user.id:
            return Response(
                {'detail': 'You can only cancel requests you sent.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        if friendship.status != Friendship.Status.PENDING:
            return Response(
                {'detail': 'This request is no longer pending.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        friendship.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class UserSearchView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    throttle_scope = 'friend'

    def get(self, request):
        query = request.query_params.get('q', '').strip()
        if len(query) < 2:
            return Response([])

        users = list(
            annotate_user_counts(
                User.objects.filter(username__icontains=query).exclude(id=request.user.id)
            )[:20]
        )

        user_ids = [u.id for u in users]
        friendships = Friendship.objects.filter(
            Q(user_a_id__in=user_ids, user_b=request.user)
            | Q(user_b_id__in=user_ids, user_a=request.user)
        )
        friendship_map = {}
        for f in friendships:
            other_id = f.user_b_id if f.user_a_id == request.user.id else f.user_a_id
            friendship_map[other_id] = f

        results = []
        for u in users:
            data = UserPublicSerializer(u, context={'request': request}).data
            f = friendship_map.get(u.id)
            if f:
                data['friendship'] = FriendshipSerializer(
                    f, context={'request': request.user, 'request_obj': request}
                ).data
            else:
                data['friendship'] = None
            results.append(data)

        return Response(results)


class UserPublicProfileView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, username):
        try:
            user = annotate_user_counts(User.objects.all()).get(username=username)
        except User.DoesNotExist:
            return Response(
                {'detail': 'User not found.'},
                status=status.HTTP_404_NOT_FOUND,
            )

        data = UserPublicSerializer(user, context={'request': request}).data

        if user.id != request.user.id:
            user_a_id, user_b_id = sorted([request.user.id, user.id])
            try:
                friendship = Friendship.objects.get(
                    user_a_id=user_a_id, user_b_id=user_b_id
                )
                data['friendship'] = FriendshipSerializer(
                    friendship, context={'request': request.user}
                ).data
            except Friendship.DoesNotExist:
                data['friendship'] = None
        else:
            data['friendship'] = None

        return Response(data)


class UserFriendsView(APIView):
    """Прийняті друзі користувача (для сторінки профілю)."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, username):
        try:
            user = User.objects.get(username=username)
        except User.DoesNotExist:
            return Response(
                {'detail': 'User not found.'},
                status=status.HTTP_404_NOT_FOUND,
            )
        friendships = Friendship.objects.filter(
            Q(user_a=user) | Q(user_b=user),
            status=Friendship.Status.ACCEPTED,
        ).select_related('user_a', 'user_b', 'user_a__profile', 'user_b__profile')
        results = []
        for f in friendships:
            try:
                other = f.get_other_user(user)
            except ValueError:
                continue
            results.append(UserPublicSerializer(other, context={'request': request}).data)
        return Response(results)


class UserWorldsView(APIView):
    """Світи користувача для профілю: свої — всі створені, чужі — публічні та спільні приватні."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request, username):
        try:
            user = User.objects.get(username=username)
        except User.DoesNotExist:
            return Response(
                {'detail': 'User not found.'},
                status=status.HTTP_404_NOT_FOUND,
            )
        qs = world_list_queryset(request.user).filter(owner=user)
        if user.id != request.user.id:
            qs = qs.filter(
                Q(is_public=True)
                | Q(
                    memberships__user=request.user,
                    memberships__status=Membership.Status.ACTIVE,
                )
            )
        serializer = WorldSerializer(qs.distinct(), many=True, context={'request': request})
        return Response(serializer.data)


class NotificationListView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        notifications = (
            Notification.objects.filter(user=request.user)
            .select_related(
                'from_user', 'from_user__profile', 'access_request', 'access_request__world'
            )
            .order_by('-created_at')[:50]
        )
        serializer = NotificationSerializer(
            notifications, many=True, context={'request': request}
        )
        return Response(serializer.data)


class NotificationReadView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request, pk):
        try:
            notification = Notification.objects.get(pk=pk, user=request.user)
        except Notification.DoesNotExist:
            return Response(
                {'detail': 'Notification not found.'},
                status=status.HTTP_404_NOT_FOUND,
            )
        notification.is_read = True
        notification.save()
        return Response({'detail': 'Marked as read.'})


class NotificationReadAllView(APIView):
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        Notification.objects.filter(user=request.user, is_read=False).update(is_read=True)
        return Response({'detail': 'All marked as read.'})
