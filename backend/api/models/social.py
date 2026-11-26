import os
import uuid

from django.conf import settings
from django.db import models
from django.db.models import F, Q

from .world import WorldAccessRequest


def user_avatar_upload_path(instance, filename):
    """Store user avatars with a unique filename.

    Giving every upload a fresh name produces a new URL, so browsers always
    load a just-uploaded avatar while keeping previously seen avatars cached.
    """
    ext = os.path.splitext(filename)[1]
    name = f'{instance.user_id}-{uuid.uuid4().hex[:12]}{ext}'
    return os.path.join('user_avatars', name)


def user_cover_upload_path(instance, filename):
    ext = os.path.splitext(filename)[1]
    name = f'{instance.user_id}-cover-{uuid.uuid4().hex[:12]}{ext}'
    return os.path.join('user_covers', name)


class Friendship(models.Model):
    class Status(models.TextChoices):
        PENDING = 'pending', 'Pending'
        ACCEPTED = 'accepted', 'Accepted'
        BLOCKED = 'blocked', 'Blocked'

    user_a = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='friendships_as_a'
    )
    user_b = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='friendships_as_b'
    )
    # Хто надіслав заявку. user_a/user_b — відсортована пара для унікальності,
    # напрямок зберігається лише тут.
    sender = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='sent_friendships',
        null=True,
        blank=True,
    )
    status = models.CharField(
        max_length=10, choices=Status.choices, default=Status.PENDING
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']
        unique_together = ('user_a', 'user_b')
        indexes = [
            models.Index(fields=['status']),
        ]
        constraints = [
            models.CheckConstraint(
                condition=~Q(user_a=F('user_b')),
                name='friendship_no_self',
            ),
            models.CheckConstraint(
                condition=Q(user_a__lt=F('user_b')),
                name='friendship_ordered_pair',
            ),
        ]

    def __str__(self):
        return f'{self.user_a} <-> {self.user_b} ({self.status})'

    def clean(self):
        from django.core.exceptions import ValidationError

        if self.user_a_id and self.user_b_id and self.user_a_id == self.user_b_id:
            raise ValidationError('Cannot create friendship with yourself.')

    def get_other_user(self, user):
        if user.id == self.user_a_id:
            return self.user_b
        if user.id == self.user_b_id:
            return self.user_a
        raise ValueError('User is not part of this friendship')


class UserProfile(models.Model):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='profile'
    )
    display_name = models.CharField(max_length=100, blank=True)
    bio = models.TextField(max_length=500, blank=True)
    avatar = models.ImageField(upload_to=user_avatar_upload_path, blank=True, null=True)
    cover = models.ImageField(upload_to=user_cover_upload_path, blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f'Profile of {self.user.username}'


class Notification(models.Model):
    class Type(models.TextChoices):
        FRIEND_REQUEST = 'friend_request', 'Friend Request'
        FRIEND_ACCEPTED = 'friend_accepted', 'Friend Accepted'
        WORLD_ACCESS_REQUEST = 'world_access_request', 'World Access Request'
        WORLD_ACCESS_ACCEPTED = 'world_access_accepted', 'World Access Accepted'
        WORLD_ACCESS_REJECTED = 'world_access_rejected', 'World Access Rejected'

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='notifications'
    )
    notification_type = models.CharField(max_length=30, choices=Type.choices)
    from_user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='notifications_from',
        null=True,
        blank=True,
    )
    access_request = models.ForeignKey(
        WorldAccessRequest,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='notifications',
    )
    message = models.CharField(max_length=300)
    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['user', 'is_read', '-created_at']),
        ]

    def __str__(self):
        return f'{self.notification_type} for {self.user.username}'
