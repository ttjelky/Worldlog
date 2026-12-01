from datetime import date

from django.conf import settings
from django.db import models

from .world import World


class Player(models.Model):
    class Status(models.TextChoices):
        ALIVE = 'alive', 'Alive'
        DEAD = 'dead', 'Dead'
        MISSING = 'missing', 'Missing'

    class EntityType(models.TextChoices):
        PLAYER = 'player', 'Player'
        NPC = 'npc', 'NPC'

    world = models.ForeignKey(World, on_delete=models.CASCADE, related_name='players')
    nickname = models.CharField(max_length=100)
    entity_type = models.CharField(
        max_length=10, choices=EntityType.choices, default=EntityType.PLAYER
    )
    minecraft_username = models.CharField(max_length=64, blank=True)
    role_note = models.CharField(max_length=500, blank=True)
    bio = models.TextField(blank=True)
    faction = models.CharField(max_length=120, blank=True)
    home_location = models.ForeignKey(
        'Location',
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='residents',
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name='world_players',
    )
    status = models.CharField(
        max_length=10, choices=Status.choices, default=Status.ALIVE
    )
    avatar = models.ImageField(upload_to='player_avatars/', blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['nickname']

    def __str__(self):
        return self.nickname


class Location(models.Model):
    class Category(models.TextChoices):
        FARM = 'farm', 'Farm'
        MINE = 'mine', 'Mine'
        TOWN = 'town', 'Town'
        BASE = 'base', 'Base'
        STRUCTURE = 'structure', 'Structure'
        BIOME = 'biome', 'Biome'
        BUILD = 'build', 'Build'
        POI = 'poi', 'Point of interest'
        OTHER = 'other', 'Other'

    class Dimension(models.TextChoices):
        OVERWORLD = 'overworld', 'Overworld'
        NETHER = 'nether', 'Nether'
        END = 'end', 'End'

    world = models.ForeignKey(World, on_delete=models.CASCADE, related_name='locations')
    name = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    x = models.IntegerField()
    y = models.IntegerField()
    z = models.IntegerField()
    dimension = models.CharField(
        max_length=16, choices=Dimension.choices, default=Dimension.OVERWORLD
    )
    category = models.CharField(
        max_length=20, choices=Category.choices, default=Category.OTHER
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['name']

    def __str__(self):
        return self.name


class LocationScreenshot(models.Model):
    location = models.ForeignKey(
        Location, on_delete=models.CASCADE, related_name='screenshots'
    )
    image = models.ImageField(upload_to='location_screenshots/')
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at', '-id']


class Project(models.Model):
    # Статус проєкту — похідний (draft/planning/in_progress/completed),
    # обчислюється фронтендом із кількості завдань. Окремого поля нема.
    world = models.ForeignKey(World, on_delete=models.CASCADE, related_name='projects')
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    due_date = models.DateField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return self.title

    @property
    def progress(self):
        todos = self.todos.all()
        if not todos:
            return 0
        done = todos.filter(is_done=True).count()
        return round(done / todos.count() * 100)


class TodoItem(models.Model):
    class Priority(models.TextChoices):
        LOW = 'low', 'Low'
        MEDIUM = 'medium', 'Medium'
        HIGH = 'high', 'High'
        URGENT = 'urgent', 'Urgent'

    world = models.ForeignKey(World, on_delete=models.CASCADE, related_name='todos')
    project = models.ForeignKey(
        Project, on_delete=models.SET_NULL, null=True, blank=True, related_name='todos'
    )
    assigned_player = models.ForeignKey(
        Player, on_delete=models.SET_NULL, null=True, blank=True, related_name='assigned_todos'
    )
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    is_done = models.BooleanField(default=False)
    # Ручний порядок у межах проєкту (менше — вище). Нові стають нагору.
    order = models.IntegerField(default=0)
    priority = models.CharField(
        max_length=10, choices=Priority.choices, default=Priority.MEDIUM
    )
    due_date = models.DateField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
        indexes = [
            models.Index(fields=['world', 'project', 'order']),
            models.Index(fields=['world', 'due_date']),
        ]

    def __str__(self):
        return self.title


class Epoch(models.Model):
    world = models.ForeignKey(World, on_delete=models.CASCADE, related_name='epochs')
    name = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    start_date = models.DateField(auto_now_add=True)
    end_date = models.DateField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['created_at']

    def __str__(self):
        return self.name

    @property
    def is_active(self):
        return self.end_date is None

    @property
    def events_count(self):
        return self.events.count()


class HistoryEvent(models.Model):
    class EventType(models.TextChoices):
        BATTLE = 'battle', 'Битва'
        BUILDING = 'building', 'Будівництво'
        DEATH = 'death', 'Смерть'
        BOSS = 'boss', 'Бос'
        DISCOVERY = 'discovery', 'Відкриття'
        ACHIEVEMENT = 'achievement', 'Досягнення'
        OTHER = 'other', 'Інше'

    world = models.ForeignKey(World, on_delete=models.CASCADE, related_name='history')
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    date = models.DateField(default=date.today)
    epoch = models.ForeignKey(
        Epoch, on_delete=models.SET_NULL, null=True, blank=True, related_name='events'
    )
    event_type = models.CharField(
        max_length=20, choices=EventType.choices, default=EventType.OTHER
    )
    game_day = models.PositiveIntegerField(null=True, blank=True)
    is_important = models.BooleanField(default=False)
    coord_x = models.IntegerField(null=True, blank=True)
    coord_y = models.IntegerField(null=True, blank=True)
    coord_z = models.IntegerField(null=True, blank=True)
    image = models.ImageField(upload_to='history_events/', blank=True, null=True)
    participants = models.CharField(max_length=500, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['date', 'created_at']
        indexes = [
            models.Index(fields=['world', 'date']),
            models.Index(fields=['world', 'epoch']),
        ]

    def __str__(self):
        return self.title

    @property
    def image_url(self):
        if self.image:
            try:
                return self.image.url
            except (ValueError, OSError):
                return None
        return None

    @property
    def coordinates(self):
        if self.coord_x is not None and self.coord_y is not None and self.coord_z is not None:
            return {'x': self.coord_x, 'y': self.coord_y, 'z': self.coord_z}
        return None


class Note(models.Model):
    world = models.ForeignKey(World, on_delete=models.CASCADE, related_name='notes')
    title = models.CharField(max_length=200)
    content = models.TextField(blank=True)
    tags = models.CharField(max_length=500, blank=True)
    is_pinned = models.BooleanField(default=False)
    color = models.CharField(max_length=20, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return self.title


class Bookmark(models.Model):
    world = models.ForeignKey(World, on_delete=models.CASCADE, related_name='bookmarks')
    title = models.CharField(max_length=200)
    url = models.URLField(max_length=500)
    description = models.TextField(blank=True)
    tags = models.CharField(max_length=500, blank=True)
    is_pinned = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return self.title


class Idea(models.Model):
    class Status(models.TextChoices):
        OPEN = 'open', 'Open'
        ACCEPTED = 'accepted', 'Accepted'
        REJECTED = 'rejected', 'Rejected'

    world = models.ForeignKey(World, on_delete=models.CASCADE, related_name='ideas')
    title = models.CharField(max_length=200)
    content = models.TextField(blank=True)
    status = models.CharField(
        max_length=10, choices=Status.choices, default=Status.OPEN
    )
    votes = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return self.title


class IdeaVote(models.Model):
    """Один голос одного юзера за одну ідею — захист від накрутки."""

    idea = models.ForeignKey(Idea, on_delete=models.CASCADE, related_name='idea_votes')
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='idea_votes'
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('idea', 'user')


class WikiPage(models.Model):
    class PageType(models.TextChoices):
        LOCATION = 'location', 'Location'
        CHARACTER = 'character', 'Character'
        FACTION = 'faction', 'Faction'
        KINGDOM = 'kingdom', 'Kingdom'
        REGION = 'region', 'Region'
        ITEM = 'item', 'Item'
        EVENT = 'event', 'Event'
        WAR = 'war', 'War'
        CUSTOM = 'custom', 'Custom'

    world = models.ForeignKey(World, on_delete=models.CASCADE, related_name='wiki_pages')
    title = models.CharField(max_length=200)
    page_type = models.CharField(
        max_length=20, choices=PageType.choices, default=PageType.CUSTOM
    )
    content = models.TextField(blank=True)
    cover_image = models.ImageField(upload_to='wiki_covers/', blank=True, null=True)
    emoji = models.CharField(max_length=32, blank=True)
    # Пер-типові поля інфобоксу: {'race': 'Ельф', 'faction': 'Орден' ...}
    infobox = models.JSONField(default=dict, blank=True)
    tags = models.CharField(max_length=500, blank=True)
    # Дата в ігровому часі («Рік 4») + числовий порядок для таймлайну
    world_date = models.CharField(max_length=120, blank=True)
    world_date_order = models.PositiveIntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['title']
        unique_together = ('world', 'title')

    def __str__(self):
        return self.title


class Relationship(models.Model):
    class SourceType(models.TextChoices):
        PLAYER = 'player', 'Player'
        LOCATION = 'location', 'Location'
        WIKI_PAGE = 'wiki_page', 'Wiki Page'
        PROJECT = 'project', 'Project'
        TODO = 'todo', 'Todo'
        EVENT = 'event', 'Event'
        NOTE = 'note', 'Note'
        BOOKMARK = 'bookmark', 'Bookmark'
        IDEA = 'idea', 'Idea'

    world = models.ForeignKey(World, on_delete=models.CASCADE, related_name='relationships')
    source_type = models.CharField(max_length=20, choices=SourceType.choices)
    source_id = models.PositiveIntegerField()
    target_type = models.CharField(max_length=20, choices=SourceType.choices)
    target_id = models.PositiveIntegerField()
    label = models.CharField(max_length=200, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']
        unique_together = ('world', 'source_type', 'source_id', 'target_type', 'target_id')
        indexes = [
            models.Index(fields=['world', 'source_type', 'source_id']),
            models.Index(fields=['world', 'target_type', 'target_id']),
        ]

    def __str__(self):
        return f'{self.source_type}:{self.source_id} -> {self.target_type}:{self.target_id}'
