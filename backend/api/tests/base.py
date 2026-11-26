import shutil
import tempfile
from unittest.mock import patch

from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from api.views import (
    BookmarkViewSet,
    RegisterView,
    ThrottledTokenObtainPairView,
    WorldAccessRequestViewSet,
)

GIF_1PX = (
    b'GIF89a\x01\x00\x01\x00\x80\x00\x00\x00\x00\x00\xff\xff\xff'
    b'!\xf9\x04\x01\x00\x00\x00\x00,\x00\x00\x00\x00\x01\x00\x01\x00\x00\x02\x02D\x01\x00;'
)


@override_settings(ALLOWED_HOSTS=['testserver'])
class APITestCaseBase(TestCase):
    """Базовий клас тестів API: чисто вимикає throttle_classes на рівні класу."""

    _throttled_views = (
        RegisterView,
        ThrottledTokenObtainPairView,
        WorldAccessRequestViewSet,
        BookmarkViewSet,
    )

    @classmethod
    def setUpClass(cls):
        super().setUpClass()
        cls._throttle_patchers = [
            patch.object(view_cls, 'throttle_classes', [])
            for view_cls in cls._throttled_views
        ]
        for p in cls._throttle_patchers:
            p.start()

    @classmethod
    def tearDownClass(cls):
        for p in getattr(cls, '_throttle_patchers', []):
            p.stop()
        super().tearDownClass()

    def setUp(self):
        super().setUp()
        self.client = APIClient()


class MediaTestMixin:
    """Ізольований MEDIA_ROOT для тестів завантаження/видалення файлів."""

    def setUp(self):
        super().setUp()
        self._tmp_media = tempfile.mkdtemp()
        self._media_override = override_settings(MEDIA_ROOT=self._tmp_media)
        self._media_override.enable()

    def tearDown(self):
        self._media_override.disable()
        shutil.rmtree(self._tmp_media, ignore_errors=True)
        super().tearDown()
