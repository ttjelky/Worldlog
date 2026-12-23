from django.contrib import admin

from .models import (
    Epoch,
    Friendship,
    HistoryEvent,
    Idea,
    IdeaVote,
    Location,
    LocationScreenshot,
    MapImage,
    MapShape,
    Membership,
    Note,
    Notification,
    Player,
    Project,
    Relationship,
    TodoItem,
    UserProfile,
    WikiPage,
    World,
    WorldAccessRequest,
)


@admin.register(World)
class WorldAdmin(admin.ModelAdmin):
    list_display = ('id', 'name', 'owner', 'is_public', 'theme', 'created_at')
    list_filter = ('is_public', 'theme')
    search_fields = ('name', 'owner__username')


@admin.register(UserProfile)
class UserProfileAdmin(admin.ModelAdmin):
    list_display = ('id', 'user', 'display_name', 'updated_at')
    search_fields = ('user__username', 'display_name')


@admin.register(Friendship)
class FriendshipAdmin(admin.ModelAdmin):
    list_display = ('id', 'user_a', 'user_b', 'sender', 'status', 'created_at')
    list_filter = ('status',)
    search_fields = ('user_a__username', 'user_b__username')


@admin.register(WorldAccessRequest)
class WorldAccessRequestAdmin(admin.ModelAdmin):
    list_display = ('id', 'world', 'requester', 'status', 'created_at')
    list_filter = ('status',)
    search_fields = ('world__name', 'requester__username')


@admin.register(Notification)
class NotificationAdmin(admin.ModelAdmin):
    list_display = ('id', 'user', 'notification_type', 'from_user', 'is_read', 'created_at')
    list_filter = ('notification_type', 'is_read')
    search_fields = ('user__username', 'from_user__username', 'message')


@admin.register(IdeaVote)
class IdeaVoteAdmin(admin.ModelAdmin):
    list_display = ('id', 'idea', 'user', 'created_at')
    search_fields = ('idea__title', 'user__username')


admin.site.register(Player)
admin.site.register(Location)
admin.site.register(LocationScreenshot)
admin.site.register(MapShape)
admin.site.register(MapImage)
admin.site.register(TodoItem)
admin.site.register(HistoryEvent)
admin.site.register(Epoch)
admin.site.register(Membership)
admin.site.register(Note)
admin.site.register(Project)
admin.site.register(Idea)
admin.site.register(WikiPage)
admin.site.register(Relationship)
