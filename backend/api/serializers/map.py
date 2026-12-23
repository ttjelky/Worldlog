from rest_framework import serializers

from ..models import MapImage, MapShape
from .common import AbsoluteURLImageField, validate_image_file

MAX_COORD = 30_000_000
MAX_POINTS = 500


def _validate_coord(value):
    if abs(value) > MAX_COORD:
        raise serializers.ValidationError('Координата поза межами світу (±30 000 000).')
    return value


class MapShapeSerializer(serializers.ModelSerializer):
    class Meta:
        model = MapShape
        fields = ('id', 'world', 'kind', 'name', 'dimension', 'color', 'points', 'created_at')
        read_only_fields = ('world', 'created_at')

    def validate_points(self, value):
        if not isinstance(value, list) or len(value) > MAX_POINTS:
            raise serializers.ValidationError(f'Потрібен список до {MAX_POINTS} точок.')
        for point in value:
            if (
                not isinstance(point, list)
                or len(point) != 2
                # bool у Python теж int
                or any(type(c) is not int for c in point)
            ):
                raise serializers.ValidationError('Кожна точка — це пара цілих чисел [x, z].')
            for c in point:
                _validate_coord(c)
        return value

    def validate(self, attrs):
        attrs = super().validate(attrs)
        kind = attrs.get('kind', getattr(self.instance, 'kind', None))
        points = attrs.get('points', getattr(self.instance, 'points', None)) or []
        needed = 3 if kind == MapShape.Kind.AREA else 2
        if len(points) < needed:
            raise serializers.ValidationError({'points': f'Потрібно щонайменше {needed} точки.'})
        return attrs


class MapImageSerializer(serializers.ModelSerializer):
    image = AbsoluteURLImageField(validators=[validate_image_file])

    class Meta:
        model = MapImage
        fields = ('id', 'world', 'dimension', 'image', 'x', 'z', 'width', 'created_at')
        read_only_fields = ('world', 'created_at')
        extra_kwargs = {'width': {'min_value': 1, 'max_value': 2 * MAX_COORD}}

    def validate_x(self, value):
        return _validate_coord(value)

    def validate_z(self, value):
        return _validate_coord(value)

    def update(self, instance, validated_data):
        old_name = instance.image.name if instance.image else None
        storage = instance.image.storage if instance.image else None
        updated = super().update(instance, validated_data)
        if 'image' in validated_data and old_name and old_name != updated.image.name:
            try:
                storage.delete(old_name)
            except OSError:
                pass
        return updated
