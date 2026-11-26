import re

from rest_framework import serializers

from ..models import (
    Bookmark,
    HistoryEvent,
    Idea,
    Location,
    Note,
    Player,
    Project,
    TodoItem,
    WikiPage,
)

# Всі типи елементів світу, які можуть брати участь у зв'язках.
RELATION_MODEL_MAP = {
    'player': Player,
    'location': Location,
    'wiki_page': WikiPage,
    'project': Project,
    'todo': TodoItem,
    'event': HistoryEvent,
    'note': Note,
    'bookmark': Bookmark,
    'idea': Idea,
}

MAX_IMAGE_BYTES = 5 * 1024 * 1024
ALLOWED_IMAGE_TYPES = {'image/jpeg', 'image/png', 'image/webp', 'image/gif'}
USERNAME_RE = re.compile(r'^[\w.@+-]+$')


def validate_image_file(value):
    if value is None:
        return value
    size = getattr(value, 'size', None)
    if size is not None and size > MAX_IMAGE_BYTES:
        raise serializers.ValidationError('Файл завеликий (максимум 5 МБ).')
    content_type = getattr(value, 'content_type', None)
    if content_type and content_type not in ALLOWED_IMAGE_TYPES:
        raise serializers.ValidationError('Дозволені формати: JPG, PNG, WEBP, GIF.')
    return value


class AbsoluteURLImageField(serializers.ImageField):
    """Приймає файл при записі та повертає абсолютний URL при читанні."""

    def to_representation(self, value):
        if not value:
            return None
        try:
            url = value.url
        except (ValueError, OSError):
            return None
        request = self.context.get('request')
        return request.build_absolute_uri(url) if request else url
