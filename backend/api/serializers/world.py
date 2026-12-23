from rest_framework import serializers

from ..models import Membership, UserProfile, World, WorldAccessRequest
from .common import validate_image_file


class WorldSerializer(serializers.ModelSerializer):
    owner_username = serializers.CharField(source='owner.username', read_only=True)
    owner_display_name = serializers.CharField(
        source='owner.profile.display_name', read_only=True, default=''
    )
    owner_avatar_url = serializers.SerializerMethodField()
    players_count = serializers.IntegerField(read_only=True)
    locations_count = serializers.IntegerField(read_only=True)
    todos_count = serializers.IntegerField(read_only=True)
    todos_done = serializers.IntegerField(read_only=True)
    history_count = serializers.IntegerField(read_only=True)
    epochs_count = serializers.IntegerField(read_only=True)
    notes_count = serializers.IntegerField(read_only=True)
    projects_count = serializers.IntegerField(read_only=True)
    ideas_count = serializers.IntegerField(read_only=True)
    wiki_count = serializers.IntegerField(read_only=True)
    cover_image_url = serializers.SerializerMethodField()
    current_user_role = serializers.SerializerMethodField()

    class Meta:
        model = World
        fields = (
            'id',
            'owner',
            'owner_username',
            'owner_display_name',
            'owner_avatar_url',
            'name',
            'description',
            'seed',
            'start_date',
            'game_version',
            'server_address',
            'cover_image',
            'cover_image_url',
            'stock_cover',
            'is_public',
            'theme',
            'created_at',
            'updated_at',
            'players_count',
            'locations_count',
            'todos_count',
            'todos_done',
            'history_count',
            'epochs_count',
            'notes_count',
            'projects_count',
            'ideas_count',
            'wiki_count',
            'current_user_role',
        )
        read_only_fields = ('owner',)

    def get_cover_image_url(self, obj):
        if obj.cover_image:
            try:
                url = obj.cover_image.url
            except (ValueError, OSError):
                return None
            request = self.context.get('request')
            return request.build_absolute_uri(url) if request else url
        return None

    def validate_cover_image(self, value):
        return validate_image_file(value)

    def create(self, validated_data):
        if validated_data.get('cover_image'):
            validated_data['stock_cover'] = ''
        return super().create(validated_data)

    def update(self, instance, validated_data):
        old_cover = instance.cover_image if instance.cover_image else None
        old_name = old_cover.name if old_cover else None
        old_storage = old_cover.storage if old_cover else None
        if validated_data.get('cover_image'):
            validated_data['stock_cover'] = ''
        elif validated_data.get('stock_cover') and 'cover_image' not in validated_data:
            validated_data['cover_image'] = None
        updated = super().update(instance, validated_data)
        new_name = updated.cover_image.name if updated.cover_image else None
        if 'cover_image' in validated_data and old_name and old_name != new_name:
            try:
                old_storage.delete(old_name)
            except OSError:
                pass
        return updated

    def get_owner_avatar_url(self, obj):
        try:
            if obj.owner.profile.avatar:
                url = obj.owner.profile.avatar.url
                request = self.context.get('request')
                return request.build_absolute_uri(url) if request else url
        except UserProfile.DoesNotExist:
            pass
        return None

    def get_current_user_role(self, obj):
        request = self.context.get('request')
        if not request or not request.user.is_authenticated:
            return None
        mine = getattr(obj, 'my_membership', None)
        if mine is not None:
            if obj.owner_id == request.user.id:
                return Membership.Role.OWNER
            return mine[0].role if mine else None
        from ..permissions import get_user_role

        return get_user_role(request.user, obj)


class MembershipSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source='user.username', read_only=True)
    display_name = serializers.CharField(
        source='user.profile.display_name', read_only=True, default=''
    )
    world_name = serializers.CharField(source='world.name', read_only=True)
    avatar_url = serializers.SerializerMethodField()

    class Meta:
        model = Membership
        fields = (
            'id',
            'world',
            'world_name',
            'user',
            'username',
            'display_name',
            'role',
            'status',
            'avatar_url',
        )
        read_only_fields = ('world', 'status')

    def validate_role(self, value):
        if value == Membership.Role.OWNER:
            raise serializers.ValidationError(
                'Неможливо призначити роль owner через запрошення.'
            )
        return value

    def get_avatar_url(self, obj):
        try:
            if obj.user.profile.avatar:
                url = obj.user.profile.avatar.url
                request = self.context.get('request')
                return request.build_absolute_uri(url) if request else url
        except UserProfile.DoesNotExist:
            pass
        return None


class WorldAccessRequestSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source='requester.username', read_only=True)
    display_name = serializers.CharField(
        source='requester.profile.display_name', read_only=True, default=''
    )
    avatar_url = serializers.SerializerMethodField()
    world_name = serializers.CharField(source='world.name', read_only=True)
    world_cover_url = serializers.SerializerMethodField()
    world_stock_cover = serializers.CharField(source='world.stock_cover', read_only=True)
    world_is_public = serializers.BooleanField(source='world.is_public', read_only=True)
    world_owner_username = serializers.CharField(source='world.owner.username', read_only=True)
    world_owner_display_name = serializers.CharField(
        source='world.owner.profile.display_name', read_only=True, default=''
    )
    status_display = serializers.CharField(source='get_status_display', read_only=True)

    class Meta:
        model = WorldAccessRequest
        fields = (
            'id',
            'world',
            'world_name',
            'world_cover_url',
            'world_stock_cover',
            'world_is_public',
            'world_owner_username',
            'world_owner_display_name',
            'requester',
            'username',
            'display_name',
            'avatar_url',
            'status',
            'status_display',
            'created_at',
        )
        read_only_fields = ('requester', 'status', 'world')

    def get_world_cover_url(self, obj):
        if obj.world.cover_image:
            request = self.context.get('request')
            if request:
                return request.build_absolute_uri(obj.world.cover_image.url)
            return obj.world.cover_image.url
        return None

    def get_avatar_url(self, obj):
        profile = getattr(obj.requester, 'profile', None)
        if profile and profile.avatar:
            request = self.context.get('request')
            if request:
                return request.build_absolute_uri(profile.avatar.url)
            return profile.avatar.url
        return None
