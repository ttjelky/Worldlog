from django.conf import settings
from django.db import models


class World(models.Model):
    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='worlds'
    )
    name = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    seed = models.CharField(max_length=200, blank=True)
    start_date = models.DateField(null=True, blank=True)
    cover_image = models.ImageField(upload_to='world_covers/', blank=True, null=True)

    class StockCover(models.TextChoices):
        FROZEN_SHIPWRECK = 'frozen-shipwreck', 'Крижаний берег'
        ANCIENT_RUINS = 'ancient-ruins', 'Давні руїни'
        DEEP_PORTAL = 'deep-portal', 'Глибинний портал'
        RAINY_TOWERS = 'rainy-towers', 'Вежі під дощем'
        BIRCH_FOREST = 'birch-forest', 'Березовий гай'
        SKY_TEMPLE = 'sky-temple', 'Небесний храм'
        MANGROVE_SWAMP = 'mangrove-swamp', 'Мангрові хащі'
        MOONLIT_LAKE = 'moonlit-lake', 'Місячне озеро'
        SUNSET_SWAMP = 'sunset-swamp', 'Захід над болотом'

    stock_cover = models.CharField(
        max_length=32, choices=StockCover.choices, blank=True, default=''
    )
    is_public = models.BooleanField(default=False)
    game_version = models.CharField(max_length=50, blank=True)
    server_address = models.CharField(max_length=200, blank=True)

    class Theme(models.TextChoices):
        SULFUR_CAVES = 'sulfur_caves', 'Сіркові печери'
        AMETHYST = 'amethyst', 'Аметистовий кристал'
        TRIAL_PALACE = 'trial_palace', 'Палац випробувань'
        DAPPLED_FOREST = 'dappled_forest', 'Строкатий ліс'
        CHERRY_GROVE = 'cherry_grove', 'Вишнева роща'
        SKIES = 'skies', 'Небеса'
        DESERT = 'desert', 'Пустеля'
        WARM_OCEAN = 'warm_ocean', 'Океан'
        PALE_GARDEN = 'pale_garden', 'Блідий сад'

    theme = models.CharField(
        max_length=20, choices=Theme.choices, default=Theme.SULFUR_CAVES
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return self.name


class WorldAccessRequest(models.Model):
    class Status(models.TextChoices):
        PENDING = 'pending', 'Pending'
        ACCEPTED = 'accepted', 'Accepted'
        REJECTED = 'rejected', 'Rejected'

    world = models.ForeignKey(World, on_delete=models.CASCADE, related_name='access_requests')
    requester = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='world_access_requests'
    )
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.PENDING)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('world', 'requester')
        ordering = ['-created_at']

    def __str__(self):
        return f'{self.requester} -> {self.world} ({self.status})'


class Membership(models.Model):
    class Role(models.TextChoices):
        OWNER = 'owner', 'Owner'
        EDITOR = 'editor', 'Editor'
        VIEWER = 'viewer', 'Viewer'

    class Status(models.TextChoices):
        PENDING = 'pending', 'Pending'
        ACTIVE = 'active', 'Active'

    world = models.ForeignKey(World, on_delete=models.CASCADE, related_name='memberships')
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='memberships'
    )
    role = models.CharField(max_length=10, choices=Role.choices, default=Role.VIEWER)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.PENDING)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('world', 'user')
        indexes = [
            models.Index(fields=['user', 'status']),
        ]
