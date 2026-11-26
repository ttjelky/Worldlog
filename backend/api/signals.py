import logging

from django.db.models import Q
from django.db.models.signals import post_delete
from django.dispatch import receiver

from .models import (
    Bookmark,
    HistoryEvent,
    Idea,
    Location,
    LocationScreenshot,
    Note,
    Player,
    Project,
    Relationship,
    TodoItem,
    UserProfile,
    WikiPage,
    World,
)

logger = logging.getLogger(__name__)

_MODEL_TO_RELATION_TYPE = {
    Player: Relationship.SourceType.PLAYER,
    Location: Relationship.SourceType.LOCATION,
    WikiPage: Relationship.SourceType.WIKI_PAGE,
    Project: Relationship.SourceType.PROJECT,
    TodoItem: Relationship.SourceType.TODO,
    HistoryEvent: Relationship.SourceType.EVENT,
    Note: Relationship.SourceType.NOTE,
    Bookmark: Relationship.SourceType.BOOKMARK,
    Idea: Relationship.SourceType.IDEA,
}


def _delete_file_safe(field_file):
    if not field_file or not getattr(field_file, 'name', None):
        return
    try:
        field_file.delete(save=False)
    except Exception:
        logger.warning('Не вдалося видалити файл зі сховища: %s', field_file.name, exc_info=True)


def _cleanup_relationships(sender, instance, **kwargs):
    etype = _MODEL_TO_RELATION_TYPE.get(sender)
    if not etype or not getattr(instance, 'world_id', None):
        return
    Relationship.objects.filter(world_id=instance.world_id).filter(
        Q(source_type=etype, source_id=instance.pk)
        | Q(target_type=etype, target_id=instance.pk)
    ).delete()


for _model in _MODEL_TO_RELATION_TYPE:
    post_delete.connect(
        _cleanup_relationships,
        sender=_model,
        dispatch_uid=f'cleanup_relationships_{_model._meta.model_name}',
    )


@receiver(post_delete, sender=World)
def _delete_world_media(sender, instance, **kwargs):
    _delete_file_safe(instance.cover_image)


@receiver(post_delete, sender=Player)
def _delete_player_media(sender, instance, **kwargs):
    _delete_file_safe(instance.avatar)


@receiver(post_delete, sender=LocationScreenshot)
def _delete_location_screenshot_media(sender, instance, **kwargs):
    _delete_file_safe(instance.image)


@receiver(post_delete, sender=HistoryEvent)
def _delete_history_event_media(sender, instance, **kwargs):
    _delete_file_safe(instance.image)


@receiver(post_delete, sender=UserProfile)
def _delete_user_profile_media(sender, instance, **kwargs):
    _delete_file_safe(instance.avatar)
    _delete_file_safe(instance.cover)
