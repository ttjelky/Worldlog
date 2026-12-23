from django.db import models

from .content import Location
from .world import World


class MapShape(models.Model):
    """Намальоване на мапі: дорога (ламана) або землі (замкнена область)."""

    class Kind(models.TextChoices):
        ROAD = 'road', 'Дорога'
        AREA = 'area', 'Землі'

    class Color(models.TextChoices):
        STONE = 'stone', 'Камінь'
        MOSS = 'moss', 'Мох'
        SEA = 'sea', 'Море'
        SAND = 'sand', 'Пісок'
        BRICK = 'brick', 'Цегла'
        VIOLET = 'violet', 'Аметист'

    world = models.ForeignKey(World, on_delete=models.CASCADE, related_name='map_shapes')
    kind = models.CharField(max_length=8, choices=Kind.choices)
    name = models.CharField(max_length=120)
    dimension = models.CharField(
        max_length=16,
        choices=Location.Dimension.choices,
        default=Location.Dimension.OVERWORLD,
    )
    color = models.CharField(max_length=12, choices=Color.choices, default=Color.STONE)
    # [[x, z], …] у блоках
    points = models.JSONField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['id']

    def __str__(self):
        return self.name


class MapImage(models.Model):
    """Картинка під мапою: одна на вимір. x, z — її північно-західний кут."""

    world = models.ForeignKey(World, on_delete=models.CASCADE, related_name='map_images')
    dimension = models.CharField(
        max_length=16,
        choices=Location.Dimension.choices,
        default=Location.Dimension.OVERWORLD,
    )
    image = models.ImageField(upload_to='world_maps/')
    x = models.IntegerField()
    z = models.IntegerField()
    # Ширина в блоках; висота йде за пропорціями картинки
    width = models.PositiveIntegerField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['id']
        constraints = [
            models.UniqueConstraint(
                fields=['world', 'dimension'], name='one_map_image_per_dimension'
            )
        ]

    def __str__(self):
        return f'{self.world_id}: {self.dimension}'
