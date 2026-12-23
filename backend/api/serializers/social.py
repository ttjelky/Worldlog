from django.contrib.auth.models import User
from django.db.models import Q
from rest_framework import serializers

from ..models import Friendship, Notification, UserProfile


class UserPublicSerializer(serializers.ModelSerializer):
    worlds_count = serializers.SerializerMethodField()
    friends_count = serializers.SerializerMethodField()
    display_name = serializers.SerializerMethodField()
    bio = serializers.SerializerMethodField()
    avatar_url = serializers.SerializerMethodField()
    cover_url = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = (
            'id',
            'username',
            'display_name',
            'bio',
            'avatar_url',
            'cover_url',
            'date_joined',
            'worlds_count',
            'friends_count',
        )

    def get_worlds_count(self, obj):
        request = self.context.get('request')
        viewer = getattr(request, 'user', None) if request else None
        is_self = bool(viewer and viewer.is_authenticated and viewer.id == obj.id)
        if is_self:
            if hasattr(obj, 'annotated_all_worlds_count'):
                return obj.annotated_all_worlds_count
            return obj.worlds.count()
        if viewer and viewer.is_authenticated:
            # Рахуємо публічні + спільні приватні світи, щоб лічильник у профілі
            # збігався зі списком у ProfileWorlds.
            return (
                obj.worlds.filter(
                    Q(is_public=True)
                    | Q(memberships__user=viewer, memberships__status='active')
                )
                .distinct()
                .count()
            )
        if hasattr(obj, 'annotated_public_worlds_count'):
            return obj.annotated_public_worlds_count
        return obj.worlds.filter(is_public=True).count()

    def get_friends_count(self, obj):
        if hasattr(obj, 'annotated_friends_count'):
            return obj.annotated_friends_count
        return Friendship.objects.filter(
            Q(user_a=obj, status=Friendship.Status.ACCEPTED)
            | Q(user_b=obj, status=Friendship.Status.ACCEPTED)
        ).count()

    def get_display_name(self, obj):
        try:
            return obj.profile.display_name
        except UserProfile.DoesNotExist:
            return ''

    def get_bio(self, obj):
        try:
            return obj.profile.bio
        except UserProfile.DoesNotExist:
            return ''

    def get_avatar_url(self, obj):
        try:
            if obj.profile.avatar:
                url = obj.profile.avatar.url
                request = self.context.get('request')
                return request.build_absolute_uri(url) if request else url
        except UserProfile.DoesNotExist:
            pass
        return None

    def get_cover_url(self, obj):
        try:
            if obj.profile.cover:
                url = obj.profile.cover.url
                request = self.context.get('request')
                return request.build_absolute_uri(url) if request else url
        except UserProfile.DoesNotExist:
            pass
        return None


class NotificationSerializer(serializers.ModelSerializer):
    from_user_username = serializers.CharField(
        source='from_user.username', read_only=True, default=''
    )
    from_user_display_name = serializers.CharField(
        source='from_user.profile.display_name', read_only=True, default=''
    )
    from_user_avatar_url = serializers.SerializerMethodField()
    world_id = serializers.IntegerField(
        source='access_request.world_id', read_only=True, default=None
    )
    access_request_status = serializers.CharField(
        source='access_request.status', read_only=True, default=None
    )

    class Meta:
        model = Notification
        fields = (
            'id',
            'notification_type',
            'from_user',
            'from_user_username',
            'from_user_display_name',
            'from_user_avatar_url',
            'access_request',
            'world_id',
            'access_request_status',
            'message',
            'is_read',
            'created_at',
        )

    def get_from_user_avatar_url(self, obj):
        if not obj.from_user:
            return None
        try:
            if obj.from_user.profile.avatar:
                url = obj.from_user.profile.avatar.url
                request = self.context.get('request')
                return request.build_absolute_uri(url) if request else url
        except UserProfile.DoesNotExist:
            pass
        return None


class FriendshipSerializer(serializers.ModelSerializer):
    other_user = serializers.SerializerMethodField()
    status_display = serializers.CharField(source='get_status_display', read_only=True)

    class Meta:
        model = Friendship
        fields = (
            'id',
            'user_a',
            'user_b',
            'sender',
            'status',
            'status_display',
            'other_user',
            'created_at',
            'updated_at',
        )
        read_only_fields = ('sender',)

    def get_other_user(self, obj):
        request_user = self.context.get('request')
        actual_user = getattr(request_user, 'user', None) or request_user
        if actual_user is None or not hasattr(actual_user, 'id'):
            return None
        try:
            other = obj.get_other_user(actual_user)
        except ValueError:
            return None
        request_obj = (
            request_user
            if hasattr(request_user, 'build_absolute_uri')
            else self.context.get('request_obj')
        )
        ctx = {'request': request_obj} if request_obj else {}
        return UserPublicSerializer(other, context=ctx).data
