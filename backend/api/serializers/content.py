from urllib.parse import urlparse

from django.core.exceptions import ValidationError as DjangoValidationError
from django.core.validators import URLValidator
from rest_framework import serializers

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
)
from .common import AbsoluteURLImageField, RELATION_MODEL_MAP, validate_image_file


class LocationScreenshotSerializer(serializers.ModelSerializer):
    image = AbsoluteURLImageField(validators=[validate_image_file])

    class Meta:
        model = LocationScreenshot
        fields = ('id', 'image')


class LocationSerializer(serializers.ModelSerializer):
    screenshots = LocationScreenshotSerializer(many=True, read_only=True)

    class Meta:
        model = Location
        fields = (
            'id',
            'world',
            'name',
            'description',
            'x',
            'y',
            'z',
            'dimension',
            'category',
            'screenshots',
            'created_at',
        )
        read_only_fields = ('world', 'created_at')

    def validate(self, attrs):
        attrs = super().validate(attrs)
        for field in ('x', 'y', 'z'):
            if field in attrs and attrs[field] is not None:
                if abs(attrs[field]) > 30_000_000:
                    raise serializers.ValidationError(
                        {field: 'Координата поза межами світу (±30 000 000).'}
                    )
        return attrs


class PlayerSerializer(serializers.ModelSerializer):
    avatar = AbsoluteURLImageField(
        required=False, allow_null=True, validators=[validate_image_file]
    )
    avatar_clear = serializers.BooleanField(write_only=True, required=False)
    home_location_name = serializers.SerializerMethodField()
    user_username = serializers.SerializerMethodField()

    class Meta:
        model = Player
        fields = (
            'id',
            'world',
            'nickname',
            'entity_type',
            'minecraft_username',
            'role_note',
            'bio',
            'faction',
            'home_location',
            'home_location_name',
            'user',
            'user_username',
            'status',
            'avatar',
            'avatar_clear',
            'created_at',
        )
        read_only_fields = ('world', 'created_at', 'home_location_name', 'user_username')

    def get_home_location_name(self, obj):
        return obj.home_location.name if obj.home_location else None

    def get_user_username(self, obj):
        return obj.user.username if obj.user else None

    def validate_home_location(self, value):
        if value is None:
            return value
        request = self.context.get('request')
        world_id = None
        if request and getattr(request, 'resolver_match', None):
            world_id = request.resolver_match.kwargs.get('world_id')
        if world_id is not None and str(value.world_id) != str(world_id):
            raise serializers.ValidationError('Локація належить іншому світу.')
        return value

    def create(self, validated_data):
        validated_data.pop('avatar_clear', None)
        return super().create(validated_data)

    def update(self, instance, validated_data):
        clear_avatar = validated_data.pop('avatar_clear', False)
        old_avatar = instance.avatar if instance.avatar else None
        old_name = old_avatar.name if old_avatar else None
        old_storage = old_avatar.storage if old_avatar else None
        if clear_avatar:
            validated_data['avatar'] = None
        updated = super().update(instance, validated_data)
        # Видаляємо старий файл лише ПІСЛЯ успішного збереження в БД.
        new_name = updated.avatar.name if updated.avatar else None
        if old_name and old_name != new_name:
            try:
                old_storage.delete(old_name)
            except OSError:
                pass
        return updated


class TodoItemSerializer(serializers.ModelSerializer):
    assigned_player_name = serializers.SerializerMethodField()

    class Meta:
        model = TodoItem
        fields = (
            'id',
            'world',
            'project',
            'assigned_player',
            'assigned_player_name',
            'title',
            'description',
            'is_done',
            'priority',
            'due_date',
            'order',
            'created_at',
        )
        read_only_fields = ('world', 'created_at', 'assigned_player_name')

    def get_assigned_player_name(self, obj):
        return obj.assigned_player.nickname if obj.assigned_player else None

    def validate_project(self, value):
        if value is None:
            return value
        request = self.context.get('request')
        world_id = None
        if request and getattr(request, 'resolver_match', None):
            world_id = request.resolver_match.kwargs.get('world_id')
        if world_id is not None and str(value.world_id) != str(world_id):
            raise serializers.ValidationError('Проєкт належить іншому світу.')
        return value

    def validate_assigned_player(self, value):
        if value is None:
            return value
        request = self.context.get('request')
        world_id = None
        if request and getattr(request, 'resolver_match', None):
            world_id = request.resolver_match.kwargs.get('world_id')
        if world_id is not None and str(value.world_id) != str(world_id):
            raise serializers.ValidationError('Персонаж належить іншому світу.')
        return value


class HistoryEventSerializer(serializers.ModelSerializer):
    image_url = serializers.SerializerMethodField()
    coordinates = serializers.SerializerMethodField()
    participants_list = serializers.SerializerMethodField()
    image = serializers.ImageField(
        write_only=True, allow_null=True, required=False, validators=[validate_image_file]
    )
    epoch_name = serializers.SerializerMethodField()

    class Meta:
        model = HistoryEvent
        fields = (
            'id',
            'world',
            'title',
            'description',
            'date',
            'created_at',
            'event_type',
            'game_day',
            'is_important',
            'epoch',
            'epoch_name',
            'coord_x',
            'coord_y',
            'coord_z',
            'coordinates',
            'image',
            'image_url',
            'participants',
            'participants_list',
        )
        read_only_fields = (
            'world',
            'created_at',
            'epoch_name',
            'image_url',
            'participants_list',
        )
        extra_kwargs = {
            'participants': {'required': False, 'allow_blank': True},
            'coord_x': {'required': False, 'allow_null': True},
            'coord_y': {'required': False, 'allow_null': True},
            'coord_z': {'required': False, 'allow_null': True},
        }

    def validate(self, attrs):
        attrs = super().validate(attrs)
        coord_fields = ('coord_x', 'coord_y', 'coord_z')
        if any(f in attrs for f in coord_fields):
            vals = {}
            for f in coord_fields:
                if f in attrs:
                    vals[f] = attrs[f]
                elif self.instance is not None:
                    vals[f] = getattr(self.instance, f)
                else:
                    vals[f] = None
            non_null = [v for v in vals.values() if v is not None]
            if 0 < len(non_null) < 3:
                raise serializers.ValidationError(
                    'Вкажіть усі три координати (X, Y, Z) або жодної.'
                )
            for f, v in vals.items():
                if v is not None and abs(v) > 30_000_000:
                    raise serializers.ValidationError(
                        {f: 'Координата поза межами світу (±30 000 000).'}
                    )
        return attrs

    def update(self, instance, validated_data):
        old_image = instance.image if instance.image else None
        old_name = old_image.name if old_image else None
        old_storage = old_image.storage if old_image else None
        updated = super().update(instance, validated_data)
        new_name = updated.image.name if updated.image else None
        if 'image' in validated_data and old_name and old_name != new_name:
            try:
                old_storage.delete(old_name)
            except OSError:
                pass
        return updated

    def get_epoch_name(self, obj):
        return obj.epoch.name if obj.epoch else None

    def get_image_url(self, obj):
        url = obj.image_url
        if not url:
            return None
        request = self.context.get('request')
        return request.build_absolute_uri(url) if request else url

    def get_coordinates(self, obj):
        return obj.coordinates

    def get_participants_list(self, obj):
        if not obj.participants:
            return []
        return [p.strip() for p in obj.participants.split(',') if p.strip()]


class EpochSerializer(serializers.ModelSerializer):
    is_active = serializers.BooleanField(read_only=True)
    events_count = serializers.SerializerMethodField()

    class Meta:
        model = Epoch
        fields = (
            'id',
            'world',
            'name',
            'description',
            'start_date',
            'end_date',
            'created_at',
            'is_active',
            'events_count',
        )
        read_only_fields = ('world',)

    def get_events_count(self, obj):
        annotated = getattr(obj, 'annotated_events_count', None)
        if annotated is not None:
            return annotated
        return obj.events_count


class NoteSerializer(serializers.ModelSerializer):
    class Meta:
        model = Note
        fields = (
            'id',
            'world',
            'title',
            'content',
            'tags',
            'is_pinned',
            'color',
            'created_at',
            'updated_at',
        )
        read_only_fields = ('world', 'created_at', 'updated_at')


class ProjectSerializer(serializers.ModelSerializer):
    progress = serializers.SerializerMethodField()
    todos_count = serializers.IntegerField(read_only=True)
    todos_done = serializers.IntegerField(read_only=True)

    class Meta:
        model = Project
        fields = (
            'id',
            'world',
            'title',
            'description',
            'due_date',
            'progress',
            'todos_count',
            'todos_done',
            'created_at',
        )
        read_only_fields = ('world',)

    def get_progress(self, obj):
        total = getattr(obj, 'todos_count', None)
        done = getattr(obj, 'todos_done', None)
        if total is None or done is None:
            total = obj.todos.count()
            done = obj.todos.filter(is_done=True).count()
        return round(done / total * 100) if total else 0


class BookmarkSerializer(serializers.ModelSerializer):
    # Перевизначаємо URLField на CharField, щоб validate_url() встиг додати https://
    # до запуску URLValidator.
    url = serializers.CharField(max_length=500)

    class Meta:
        model = Bookmark
        fields = ('id', 'world', 'title', 'url', 'description', 'tags', 'is_pinned', 'created_at')
        read_only_fields = ('world',)

    def validate_url(self, value):
        url = (value or '').strip()
        if not url:
            raise serializers.ValidationError('URL не може бути порожнім.')
        if '://' not in url:
            url = 'https://' + url
        parsed = urlparse(url)
        if parsed.scheme not in ('http', 'https') or not parsed.hostname:
            raise serializers.ValidationError('Дозволені лише http(s) URL.')
        try:
            URLValidator(schemes=['http', 'https'])(url)
        except DjangoValidationError:
            raise serializers.ValidationError('Введіть коректне http(s) посилання.')
        return url


class IdeaSerializer(serializers.ModelSerializer):
    voted_by_me = serializers.SerializerMethodField()

    class Meta:
        model = Idea
        fields = ('id', 'world', 'title', 'content', 'status', 'votes', 'voted_by_me', 'created_at')
        read_only_fields = ('world', 'votes', 'voted_by_me')

    def get_voted_by_me(self, obj):
        request = self.context.get('request')
        user = getattr(request, 'user', None) if request else None
        if not user or not getattr(user, 'is_authenticated', False):
            return False
        prefetched = getattr(obj, 'my_votes', None)
        if prefetched is not None:
            return len(prefetched) > 0
        return IdeaVote.objects.filter(idea_id=obj.pk, user=user).exists()


class WikiPageSerializer(serializers.ModelSerializer):
    cover_image = AbsoluteURLImageField(
        required=False, allow_null=True, validators=[validate_image_file]
    )
    cover_image_clear = serializers.BooleanField(write_only=True, required=False)

    class Meta:
        model = WikiPage
        fields = (
            'id',
            'world',
            'title',
            'page_type',
            'content',
            'cover_image',
            'cover_image_clear',
            'emoji',
            'infobox',
            'tags',
            'world_date',
            'world_date_order',
            'created_at',
            'updated_at',
        )
        read_only_fields = ('world', 'created_at', 'updated_at')

    def validate_title(self, value):
        title = (value or '').strip()
        if not title:
            raise serializers.ValidationError('Назва сторінки не може бути порожньою.')
        request = self.context.get('request')
        world_id = None
        if request and getattr(request, 'resolver_match', None):
            world_id = request.resolver_match.kwargs.get('world_id')
        if world_id is not None:
            qs = WikiPage.objects.filter(world_id=world_id, title__iexact=title)
            if self.instance is not None:
                qs = qs.exclude(pk=self.instance.pk)
            if qs.exists():
                raise serializers.ValidationError('Сторінка з такою назвою вже існує.')
        return title

    def create(self, validated_data):
        validated_data.pop('cover_image_clear', None)
        return super().create(validated_data)

    def update(self, instance, validated_data):
        clear_cover = validated_data.pop('cover_image_clear', False)
        old_cover = instance.cover_image if instance.cover_image else None
        old_name = old_cover.name if old_cover else None
        old_storage = old_cover.storage if old_cover else None
        if clear_cover:
            validated_data['cover_image'] = None
        updated = super().update(instance, validated_data)
        new_name = updated.cover_image.name if updated.cover_image else None
        if old_name and old_name != new_name:
            try:
                old_storage.delete(old_name)
            except OSError:
                pass
        return updated

    def validate_title(self, value):
        title = (value or '').strip()
        if not title:
            raise serializers.ValidationError('Назва не може бути порожньою.')
        request = self.context.get('request')
        world_id = None
        if request and getattr(request, 'resolver_match', None):
            world_id = request.resolver_match.kwargs.get('world_id')
        if world_id is None and self.instance:
            world_id = self.instance.world_id
        if world_id is not None:
            qs = WikiPage.objects.filter(world_id=world_id, title__iexact=title)
            if self.instance:
                qs = qs.exclude(pk=self.instance.pk)
            if qs.exists():
                raise serializers.ValidationError('Сторінка з такою назвою вже існує.')
        return title


class RelationshipSerializer(serializers.ModelSerializer):
    source_name = serializers.SerializerMethodField()
    target_name = serializers.SerializerMethodField()

    class Meta:
        model = Relationship
        fields = (
            'id',
            'world',
            'source_type',
            'source_id',
            'target_type',
            'target_id',
            'label',
            'source_name',
            'target_name',
            'created_at',
        )
        read_only_fields = ('world',)

    @staticmethod
    def get_entity_name(entity_type, entity_id, world_id=None):
        model = RELATION_MODEL_MAP.get(entity_type)
        if not model:
            return None
        try:
            qs = model.objects.filter(pk=entity_id)
            if world_id is not None:
                qs = qs.filter(world_id=world_id)
            obj = qs.first()
            return str(obj) if obj is not None else None
        except (ValueError, TypeError):
            return None

    def get_source_name(self, obj):
        entity_names = self.context.get('entity_names')
        if entity_names is not None:
            return entity_names.get((obj.source_type, obj.source_id))
        return self.get_entity_name(obj.source_type, obj.source_id, world_id=obj.world_id)

    def get_target_name(self, obj):
        entity_names = self.context.get('entity_names')
        if entity_names is not None:
            return entity_names.get((obj.target_type, obj.target_id))
        return self.get_entity_name(obj.target_type, obj.target_id, world_id=obj.world_id)

    def validate(self, attrs):
        attrs = super().validate(attrs)
        request = self.context.get('request')
        world_id = None
        if request and getattr(request, 'resolver_match', None):
            world_id = request.resolver_match.kwargs.get('world_id')
        if world_id is None and self.instance:
            world_id = self.instance.world_id

        source_type = attrs.get('source_type', getattr(self.instance, 'source_type', None))
        source_id = attrs.get('source_id', getattr(self.instance, 'source_id', None))
        target_type = attrs.get('target_type', getattr(self.instance, 'target_type', None))
        target_id = attrs.get('target_id', getattr(self.instance, 'target_id', None))

        if world_id is not None:
            if source_type is not None and source_id is not None:
                self._check_exists(world_id, source_type, source_id, 'source')
            if target_type is not None and target_id is not None:
                self._check_exists(world_id, target_type, target_id, 'target')

        if (
            source_type is not None
            and source_id is not None
            and source_type == target_type
            and source_id == target_id
        ):
            raise serializers.ValidationError("Не можна зв'язати елемент із самим собою")

        if (
            world_id is not None
            and source_type is not None
            and source_id is not None
            and target_type is not None
            and target_id is not None
        ):
            dup_qs = Relationship.objects.filter(
                world_id=world_id,
                source_type=source_type,
                source_id=source_id,
                target_type=target_type,
                target_id=target_id,
            )
            if self.instance is not None:
                dup_qs = dup_qs.exclude(pk=self.instance.pk)
            if dup_qs.exists():
                raise serializers.ValidationError("Такий зв'язок вже існує.")
        return attrs

    def _check_exists(self, world_id, entity_type, entity_id, field):
        model = RELATION_MODEL_MAP.get(entity_type)
        if model is None:
            raise serializers.ValidationError({field: 'Невідомий тип елемента'})
        if not model.objects.filter(world_id=world_id, pk=entity_id).exists():
            raise serializers.ValidationError({field: 'Елемент не знайдено у цьому світі'})
