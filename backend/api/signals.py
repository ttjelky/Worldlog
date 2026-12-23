import logging
import threading

from django.db.models import Q
from django.db.models.signals import post_delete, pre_delete
from django.dispatch import receiver

from .models import (
    HistoryEvent,
    Idea,
    Location,
    LocationScreenshot,
    MapImage,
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
    Idea: Relationship.SourceType.IDEA,
}


def _delete_file_safe(field_file):
    if not field_file or not getattr(field_file, 'name', None):
        return
    try:
        field_file.delete(save=False)
    except Exception:
        logger.warning('Не вдалося видалити файл зі сховища: %s', field_file.name, exc_info=True)


_local = threading.local()


def _deleting_worlds():
    s = getattr(_local, 'deleting_worlds', None)
    if s is None:
        s = set()
        _local.deleting_worlds = s
    return s


def _cleanup_relationships(sender, instance, **kwargs):
    etype = _MODEL_TO_RELATION_TYPE.get(sender)
    world_id = getattr(instance, 'world_id', None)
    if not etype or not world_id:
        return
    # Якщо видаляється весь світ, CASCADE БД вже видаляє всі Relationship одним запитом.
    if world_id in _deleting_worlds():
        return
    Relationship.objects.filter(world_id=world_id).filter(
        Q(source_type=etype, source_id=instance.pk)
        | Q(target_type=etype, target_id=instance.pk)
    ).delete()


for _model in _MODEL_TO_RELATION_TYPE:
    post_delete.connect(
        _cleanup_relationships,
        sender=_model,
        dispatch_uid=f'cleanup_relationships_{_model._meta.model_name}',
    )


@receiver(pre_delete, sender=World)
def _mark_world_deleting(sender, instance, **kwargs):
    if instance.pk is not None:
        _deleting_worlds().add(instance.pk)


@receiver(post_delete, sender=World)
def _delete_world_media(sender, instance, **kwargs):
    if instance.pk is not None:
        _deleting_worlds().discard(instance.pk)
    _delete_file_safe(instance.cover_image)


@receiver(post_delete, sender=Player)
def _delete_player_media(sender, instance, **kwargs):
    _delete_file_safe(instance.avatar)


@receiver(post_delete, sender=WikiPage)
def _delete_wiki_media(sender, instance, **kwargs):
    _delete_file_safe(instance.cover_image)


@receiver(post_delete, sender=LocationScreenshot)
def _delete_location_screenshot_media(sender, instance, **kwargs):
    _delete_file_safe(instance.image)


@receiver(post_delete, sender=MapImage)
def _delete_map_image_media(sender, instance, **kwargs):
    _delete_file_safe(instance.image)


@receiver(post_delete, sender=HistoryEvent)
def _delete_history_event_media(sender, instance, **kwargs):
    _delete_file_safe(instance.image)


@receiver(post_delete, sender=UserProfile)
def _delete_user_profile_media(sender, instance, **kwargs):
    _delete_file_safe(instance.avatar)
    _delete_file_safe(instance.cover)
