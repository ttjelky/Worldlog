import os
from datetime import date, timedelta

from django.contrib.auth.models import User
from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework import status

from api.models import Player
from .base import APITestCaseBase, GIF_1PX, MediaTestMixin


class GameDayTests(APITestCaseBase):
    """Розрахунок ігрового дня від дня старту світу."""

    def setUp(self):
        super().setUp()
        self.user = User.objects.create_user(
            username='histuser', email='hist@test.com', password='Str0ng!Pass1'
        )
        self.world = self.user.worlds.create(name='Світ')
        self.client.force_authenticate(self.user)

    def test_game_day_from_world_start(self):
        self.world.start_date = date(2026, 1, 1)
        self.world.save()
        resp = self.client.post(
            f'/api/worlds/{self.world.pk}/history/',
            {'title': 'Подія', 'date': '2026-01-01'}, format='json'
        )
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(resp.data['game_day'], 1)

        resp = self.client.post(
            f'/api/worlds/{self.world.pk}/history/',
            {'title': 'Подія 2', 'date': (date(2026, 1, 1) + timedelta(days=5)).isoformat()},
            format='json'
        )
        self.assertEqual(resp.data['game_day'], 6)

    def test_game_day_null_without_world_start(self):
        resp = self.client.post(
            f'/api/worlds/{self.world.pk}/history/',
            {'title': 'Подія'}, format='json'
        )
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        self.assertIsNone(resp.data['game_day'])

    def test_game_day_can_be_overridden(self):
        self.world.start_date = date(2026, 1, 1)
        self.world.save()
        resp = self.client.post(
            f'/api/worlds/{self.world.pk}/history/',
            {'title': 'Подія', 'date': '2026-01-01', 'game_day': 42}, format='json'
        )
        self.assertEqual(resp.data['game_day'], 42)

    def test_new_event_defaults_to_other_type(self):
        resp = self.client.post(
            f'/api/worlds/{self.world.pk}/history/',
            {'title': 'Подія'}, format='json'
        )
        self.assertEqual(resp.data['event_type'], 'other')
        self.assertFalse(resp.data['is_important'])


class EpochTests(APITestCaseBase):
    def setUp(self):
        super().setUp()
        self.user = User.objects.create_user(
            username='epochuser', email='epoch@test.com', password='Str0ng!Pass1'
        )
        self.world = self.user.worlds.create(name='Світ')
        self.client.force_authenticate(self.user)

    def url(self, path=''):
        return f'/api/worlds/{self.world.pk}/epochs/{path}'

    def test_create_epoch(self):
        resp = self.client.post(self.url(), {'name': 'Епоха перша'}, format='json')
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        self.assertTrue(resp.data['is_active'])
        self.assertIsNone(resp.data['end_date'])

    def test_epoch_crud_and_list(self):
        created = self.client.post(self.url(), {'name': 'Нова'}, format='json').data
        pk = created['id']
        resp = self.client.get(self.url())
        self.assertEqual(len(resp.data), 1)

        resp = self.client.patch(self.url(f'{pk}/'), {'name': 'Перейменована'}, format='json')
        self.assertEqual(resp.data['name'], 'Перейменована')

        resp = self.client.delete(self.url(f'{pk}/'))
        self.assertEqual(resp.status_code, status.HTTP_204_NO_CONTENT)

    def test_new_events_land_in_active_epoch(self):
        epoch = self.world.epochs.create(name='Епоха')
        resp = self.client.post(
            f'/api/worlds/{self.world.pk}/history/', {'title': 'Подія'}, format='json'
        )
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(resp.data['epoch'], epoch.pk)
        self.assertEqual(resp.data['epoch_name'], 'Епоха')

    def test_close_epoch_creates_new(self):
        epoch = self.world.epochs.create(name='Перша')
        resp = self.client.post(self.url(f'{epoch.pk}/close/'), {'name': 'Друга'}, format='json')
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        self.assertIsNotNone(resp.data['closed']['end_date'])
        self.assertFalse(resp.data['closed']['is_active'])
        self.assertEqual(resp.data['new']['name'], 'Друга')
        self.assertTrue(resp.data['new']['is_active'])

    def test_close_epoch_without_new_name(self):
        """B6: закриття епохи без назви нової просто завершує поточну (200 OK, new=None)."""
        epoch = self.world.epochs.create(name='Перша')
        resp = self.client.post(self.url(f'{epoch.pk}/close/'), {}, format='json')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertIsNotNone(resp.data['closed']['end_date'])
        self.assertFalse(resp.data['closed']['is_active'])
        self.assertIsNone(resp.data['new'])

    def test_rejected_idea_cannot_convert_to_project(self):
        """B7: відхилену ідею не можна перетворити на проєкт."""
        idea = self.world.ideas.create(title='Відхилена', status='rejected')
        resp = self.client.post(f'/api/worlds/{self.world.pk}/ideas/{idea.pk}/convert/')
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(self.world.projects.count(), 0)

    def test_content_mutation_touches_world_updated_at(self):
        """B7: створення/зміна контенту оновлює world.updated_at."""
        from datetime import timedelta
        from django.utils import timezone
        from api.models import World

        old_ts = timezone.now() - timedelta(days=2)
        World.objects.filter(pk=self.world.pk).update(updated_at=old_ts)
        resp = self.client.post(
            f'/api/worlds/{self.world.pk}/notes/', {'title': 'Нотатка'}, format='json'
        )
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        self.world.refresh_from_db()
        self.assertGreater(self.world.updated_at, old_ts)

    def test_close_already_closed_epoch_rejected(self):
        epoch = self.world.epochs.create(name='Закрита', end_date=date(2026, 2, 1))
        resp = self.client.post(self.url(f'{epoch.pk}/close/'), {'name': 'Друга'}, format='json')
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)

    def test_cannot_delete_epoch_with_events(self):
        epoch = self.world.epochs.create(name='Епоха')
        self.world.history.create(title='Подія', epoch=epoch)
        resp = self.client.delete(self.url(f'{epoch.pk}/'))
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.world.epochs.get(pk=epoch.pk)

    def test_participants_split(self):
        self.client.post(
            f'/api/worlds/{self.world.pk}/history/',
            {'title': 'Подія', 'participants': 'Альдар, Грім,  Зоря'}, format='json'
        )
        resp = self.client.get(f'/api/worlds/{self.world.pk}/history/')
        self.assertEqual(resp.data[0]['participants_list'], ['Альдар', 'Грім', 'Зоря'])


class HistoryEventCoordinatesTests(APITestCaseBase):
    def setUp(self):
        super().setUp()
        self.owner = User.objects.create_user(
            username='histowner', email='histowner@test.com', password='Str0ng!Pass1'
        )
        self.world = self.owner.worlds.create(name='Світ історії')
        self.client.force_authenticate(self.owner)
        self.url = f'/api/worlds/{self.world.pk}/history/'

    def test_create_update_and_clear_coordinates(self):
        resp = self.client.post(self.url, {
            'title': 'Битва при мості',
            'date': '2026-01-10',
            'coord_x': 120,
            'coord_y': 64,
            'coord_z': -350,
        }, format='json')
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(resp.data['coordinates'], {'x': 120, 'y': 64, 'z': -350})
        event_id = resp.data['id']

        resp = self.client.patch(f'{self.url}{event_id}/', {
            'coord_x': 10, 'coord_y': 70, 'coord_z': 20,
        }, format='json')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data['coordinates'], {'x': 10, 'y': 70, 'z': 20})

        resp = self.client.patch(f'{self.url}{event_id}/', {
            'coord_x': None, 'coord_y': None, 'coord_z': None,
        }, format='json')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertIsNone(resp.data['coordinates'])

    def test_partial_or_out_of_bounds_coordinates_rejected(self):
        resp = self.client.post(self.url, {
            'title': 'Неповні координати',
            'date': '2026-01-10',
            'coord_x': 10,
            'coord_y': 64,
        }, format='json')
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)

        resp = self.client.post(self.url, {
            'title': 'За межами світу',
            'date': '2026-01-10',
            'coord_x': 30_000_001,
            'coord_y': 64,
            'coord_z': 0,
        }, format='json')
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)


class ProjectTodoTests(APITestCaseBase):
    def setUp(self):
        super().setUp()
        self.user = User.objects.create_user(
            username='projuser', email='proj@test.com', password='Str0ng!Pass1'
        )
        self.world = self.user.worlds.create(name='Світ')
        self.client.force_authenticate(self.user)
        self.project = self.world.projects.create(title='Будівництво')

    def todos_url(self, path=''):
        return f'/api/worlds/{self.world.pk}/todos/{path}'

    def projects_url(self, path=''):
        return f'/api/worlds/{self.world.pk}/projects/{path}'

    def test_project_due_date_roundtrip(self):
        resp = self.client.patch(
            self.projects_url(f'{self.project.pk}/'),
            {'due_date': '2026-12-31'}, format='json'
        )
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data['due_date'], '2026-12-31')

    def test_new_project_todos_go_on_top(self):
        first = self.client.post(
            self.todos_url(), {'title': 'Перше', 'project': self.project.pk}, format='json'
        ).data
        second = self.client.post(
            self.todos_url(), {'title': 'Друге', 'project': self.project.pk}, format='json'
        ).data
        self.assertLess(second['order'], first['order'])

    def test_reorder_todos(self):
        a = self.world.todos.create(title='A', project=self.project)
        b = self.world.todos.create(title='B', project=self.project)
        resp = self.client.post(
            self.todos_url('reorder/'),
            {'project': self.project.pk, 'ids': [b.pk, a.pk]}, format='json'
        )
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        orders = {t.pk: t.order for t in self.project.todos.filter(pk__in=[a.pk, b.pk])}
        self.assertLess(orders[b.pk], orders[a.pk])

    def test_reorder_rejects_foreign_todos(self):
        other = self.user.worlds.create(name='Інший світ')
        alien = other.todos.create(title='Чуже')
        mine = self.world.todos.create(title='Моє', project=self.project)
        resp = self.client.post(
            self.todos_url('reorder/'),
            {'project': self.project.pk, 'ids': [mine.pk, alien.pk]}, format='json'
        )
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)

    def test_unassigned_todos_order_and_reorder(self):
        first = self.client.post(self.todos_url(), {'title': 'Перше'}, format='json').data
        second = self.client.post(self.todos_url(), {'title': 'Друге'}, format='json').data
        self.assertLess(second['order'], first['order'])
        resp = self.client.post(
            self.todos_url('reorder/'),
            {'project': None, 'ids': [first['id'], second['id']]}, format='json'
        )
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        orders = {t.pk: t.order for t in self.world.todos.filter(project__isnull=True)}
        self.assertLess(orders[first['id']], orders[second['id']])

    def test_reorder_rejects_mixed_project_todos(self):
        lone = self.world.todos.create(title='Без проєкту')
        mine = self.world.todos.create(title='Моє', project=self.project)
        resp = self.client.post(
            self.todos_url('reorder/'),
            {'project': None, 'ids': [lone.pk, mine.pk]}, format='json'
        )
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)


class PlayerTests(MediaTestMixin, APITestCaseBase):
    def setUp(self):
        super().setUp()
        self.user = User.objects.create_user(
            username='playeruser', email='player@test.com', password='Str0ng!Pass1'
        )
        self.world = self.user.worlds.create(name='Світ')
        self.client.force_authenticate(self.user)

    def url(self, path=''):
        return f'/api/worlds/{self.world.pk}/players/{path}'

    def test_player_status_roundtrip(self):
        resp = self.client.post(self.url(), {'nickname': 'Грім', 'status': 'dead'}, format='json')
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(resp.data['status'], 'dead')
        pk = resp.data['id']

        resp = self.client.patch(self.url(f'{pk}/'), {'status': 'missing'}, format='json')
        self.assertEqual(resp.data['status'], 'missing')

        resp = self.client.post(self.url(), {'nickname': 'Зоря'}, format='json')
        self.assertEqual(resp.data['status'], 'alive')

        resp = self.client.post(self.url(), {'nickname': 'Х', 'status': 'zombie'}, format='json')
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)

    def test_avatar_clear_removes_file(self):
        avatar = SimpleUploadedFile('hero.gif', GIF_1PX, content_type='image/gif')
        resp = self.client.post(
            self.url(), {'nickname': 'Грім', 'avatar': avatar}, format='multipart'
        )
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        self.assertTrue(resp.data['avatar'])
        pk = resp.data['id']

        stored = Player.objects.get(pk=pk).avatar.name
        resp = self.client.patch(
            self.url(f'{pk}/'), {'avatar_clear': 'true'}, format='multipart'
        )
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertIsNone(resp.data['avatar'])
        player = Player.objects.get(pk=pk)
        self.assertFalse(bool(player.avatar))
        self.assertFalse(os.path.exists(os.path.join(self._tmp_media, stored)))

    def test_avatar_replace_removes_old_file(self):
        first = SimpleUploadedFile('first.gif', GIF_1PX, content_type='image/gif')
        resp = self.client.post(
            self.url(), {'nickname': 'Грім', 'avatar': first}, format='multipart'
        )
        pk = resp.data['id']
        old_name = Player.objects.get(pk=pk).avatar.name

        second = SimpleUploadedFile('second.gif', GIF_1PX, content_type='image/gif')
        resp = self.client.patch(
            self.url(f'{pk}/'), {'avatar': second}, format='multipart'
        )
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertFalse(os.path.exists(os.path.join(self._tmp_media, old_name)))


class BookmarkAndLinkCheckerTests(APITestCaseBase):
    """A7: авто-https:// у закладках та коректна обробка HTTPError у link_checker."""

    def setUp(self):
        super().setUp()
        self.user = User.objects.create_user(
            username='bmuser', email='bm@test.com', password='Str0ng!Pass1'
        )
        self.world = self.user.worlds.create(name='Світ закладок')
        self.client.force_authenticate(self.user)

    def test_bookmark_auto_prepends_https(self):
        resp = self.client.post(
            f'/api/worlds/{self.world.pk}/bookmarks/',
            {'title': 'Modrinth', 'url': 'modrinth.com/mods'},
            format='json',
        )
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(resp.data['url'], 'https://modrinth.com/mods')

    def test_bookmark_rejects_invalid_scheme(self):
        resp = self.client.post(
            f'/api/worlds/{self.world.pk}/bookmarks/',
            {'title': 'XSS', 'url': 'javascript:alert(1)'},
            format='json',
        )
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)

    def test_link_checker_preserves_http_status_and_handles_bot_protection(self):
        import urllib.error
        from unittest.mock import patch

        from api.services.link_checker import check_url

        class _FakeOpener:
            def __init__(self, code):
                self.code = code

            def open(self, req, timeout=3):
                raise urllib.error.HTTPError(req.full_url, self.code, 'Err', {}, None)

        with patch('api.services.link_checker.is_url_allowed', return_value=True):
            with patch('api.services.link_checker.build_safe_opener', return_value=_FakeOpener(404)):
                res404 = check_url('https://example.com/missing')
                self.assertEqual(res404, {'ok': False, 'status': 404})

            with patch('api.services.link_checker.build_safe_opener', return_value=_FakeOpener(403)):
                res403 = check_url('https://modrinth.com/')
                self.assertTrue(res403['ok'])
                self.assertEqual(res403['status'], 403)
