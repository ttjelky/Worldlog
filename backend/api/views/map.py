from django.db import IntegrityError, transaction
from rest_framework import viewsets
from rest_framework.exceptions import ValidationError
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser

from ..models import MapImage, MapShape
from ..serializers import MapImageSerializer, MapShapeSerializer
from .mixins import RelatedViewSetMixin


class MapShapeViewSet(RelatedViewSetMixin, viewsets.ModelViewSet):
    queryset = MapShape.objects.all()
    serializer_class = MapShapeSerializer


class MapImageViewSet(RelatedViewSetMixin, viewsets.ModelViewSet):
    queryset = MapImage.objects.all()
    serializer_class = MapImageSerializer
    parser_classes = [JSONParser, MultiPartParser, FormParser]

    def _save_unique(self, save, serializer):
        try:
            with transaction.atomic():
                save(serializer)
        except IntegrityError as exc:
            raise ValidationError({'dimension': 'У цьому вимірі вже є картинка.'}) from exc

    def perform_create(self, serializer):
        self._save_unique(super().perform_create, serializer)

    def perform_update(self, serializer):
        self._save_unique(super().perform_update, serializer)
