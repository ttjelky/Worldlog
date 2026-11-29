import os
import urllib.error
import urllib.request

from django.contrib.auth.models import User
from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework import status

from api.models import Idea, Location, Membership, Note, Player, Project, Relationship, TodoItem
from api.views import BookmarkViewSet
from .base import APITestCaseBase, GIF_1PX, MediaTestMixin


class UserWorldsTests(APITestCaseBase):
    """Світи на сторінці профілю: свої — всі, чужі — публічні + спільні приватні."""

    def setUp(self):
        super().setUp()
        self.owner = User.objects.create_user(
            username='worldowner', email='o@test.com', password='Str0ng!Pass1'
        )
        self.stranger = User.objects.create_user(
            username='worldstranger', email='s@test.com', password='Str0ng!Pass1'
        )
        self.member = User.objects.create_user(
            username='worldmember', email='m@test.com', password='Str0ng!Pass1'
        )
        self.public_world = self.owner.worlds.create(name='Публічний', is_public=True)
        self.private_world = self.owner.worlds.create(name='Приватний', is_public=False)
        Membership.objects.create(
            world=self.private_world,
            user=self.member,
            role=Membership.Role.VIEWER,
            status=Membership.Status.ACTIVE,
        )

    def url(self, username):
        return f'/api/users/{username}/worlds/'

    def test_owner_sees_own_private_worlds(self):
        self.client.force_authenticate(self.owner)
        resp = self.client.get(self.url('worldowner'))
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual({w['name'] for w in resp.data}, {'Публічний', 'Приватний'})

    def test_stranger_sees_only_public_worlds(self):
        self.client.force_authenticate(self.stranger)
        resp = self.client.get(self.url('worldowner'))
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual([w['name'] for w in resp.data], ['Публічний'])

    def test_member_sees_shared_private_world(self):
        self.client.force_authenticate(self.member)
        resp = self.client.get(self.url('worldowner'))
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual({w['name'] for w in resp.data}, {'Публічний', 'Приватний'})

    def test_unknown_user_returns_404(self):
        self.client.force_authenticate(self.stranger)
        resp = self.client.get(self.url('nosuchuser'))
        self.assertEqual(resp.status_code, status.HTTP_404_NOT_FOUND)

    def test_anonymous_denied(self):
        resp = self.client.get(self.url('worldowner'))
        self.assertEqual(resp.status_code, status.HTTP_401_UNAUTHORIZED)


class SecurityHardeningTests(APITestCaseBase):
    def test_bookmark_safe_redirect_blocks_loopback(self):
        opener = BookmarkViewSet._build_safe_opener()
        handler = next(
            h for h in opener.handlers if isinstance(h, urllib.request.HTTPRedirectHandler)
        )
        req = urllib.request.Request('https://example.com')
        with self.assertRaises(urllib.error.URLError):
            handler.redirect_request(req, None, 302, 'Found', {}, 'http://127.0.0.1/admin')

    def test_user_public_profile_hides_private_worlds_count_from_others(self):
        owner = User.objects.create_user(
            username='cntowner', email='cntowner@test.com', password='Str0ng!Pass1'
        )
        viewer = User.objects.create_user(
            username='cntviewer', email='cntviewer@test.com', password='Str0ng!Pass1'
        )
        owner.worlds.create(name='Публічний', is_public=True)
        owner.worlds.create(name='Приватний', is_public=False)

        self.client.force_authenticate(viewer)
        resp = self.client.get('/api/users/cntowner/')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data['worlds_count'], 1)

        self.client.force_authenticate(owner)
        resp_self = self.client.get('/api/users/cntowner/')
        self.assertEqual(resp_self.status_code, status.HTTP_200_OK)
        self.assertEqual(resp_self.data['worlds_count'], 2)

    def test_editor_cannot_add_editor_and_added_viewer_gets_notification(self):
        """B2: редактор може додавати лише viewer; доданий учасник отримує сповіщення."""
        from api.models import Membership, Notification

        owner = User.objects.create_user(
            username='b2owner', email='b2owner@test.com', password='Str0ng!Pass1'
        )
        editor = User.objects.create_user(
            username='b2editor', email='b2editor@test.com', password='Str0ng!Pass1'
        )
        newcomer = User.objects.create_user(
            username='b2newcomer', email='b2newcomer@test.com', password='Str0ng!Pass1'
        )
        world = owner.worlds.create(name='Командний світ')
        Membership.objects.create(
            world=world, user=editor, role=Membership.Role.EDITOR, status=Membership.Status.ACTIVE
        )

        self.client.force_authenticate(editor)
        resp_forbidden = self.client.post(
            f'/api/worlds/{world.pk}/memberships/',
            {'user': newcomer.pk, 'role': 'editor'},
            format='json',
        )
        self.assertEqual(resp_forbidden.status_code, status.HTTP_403_FORBIDDEN)

        resp_ok = self.client.post(
            f'/api/worlds/{world.pk}/memberships/',
            {'user': newcomer.pk, 'role': 'viewer'},
            format='json',
        )
        self.assertEqual(resp_ok.status_code, status.HTTP_201_CREATED)
        self.assertTrue(
            Notification.objects.filter(
                user=newcomer, notification_type=Notification.Type.WORLD_ACCESS_ACCEPTED
            ).exists()
        )

    def test_profile_shared_worlds_and_search_finds_own_public(self):
        """B7: shared_worlds включає світи, де власник — поточний користувач; пошук знаходить свій публічний світ."""
        from api.models import Membership

        alice = User.objects.create_user(
            username='b7alice', email='b7alice@test.com', password='Str0ng!Pass1'
        )
        bob = User.objects.create_user(
            username='b7bob', email='b7bob@test.com', password='Str0ng!Pass1'
        )
        alice_world = alice.worlds.create(name='Світ Аліси Унікальний', is_public=True)
        Membership.objects.create(
            world=alice_world, user=bob, role=Membership.Role.VIEWER, status=Membership.Status.ACTIVE
        )

        self.client.force_authenticate(alice)
        resp_prof = self.client.get('/api/users/b7bob/')
        self.assertEqual(resp_prof.status_code, status.HTTP_200_OK)
        self.assertEqual([w['id'] for w in resp_prof.data['shared_worlds']], [alice_world.pk])

        resp_search = self.client.get('/api/worlds/search/', {'q': 'Аліси Унікальний'})
        self.assertEqual(resp_search.status_code, status.HTTP_200_OK)
        self.assertIn(alice_world.pk, [w['id'] for w in resp_search.data])

    def test_anonymous_guest_can_view_public_world_readonly_and_blocked_from_private(self):
        """D1: анонімний гість бачить публічний світ у read-only, але приватний і мутації заблоковано."""
        owner = User.objects.create_user(
            username='d1owner', email='d1owner@test.com', password='Str0ng!Pass1'
        )
        pub_world = owner.worlds.create(name='Публічна вітрина', is_public=True)
        priv_world = owner.worlds.create(name='Приватний світ', is_public=False)
        Location.objects.create(world=pub_world, name='Спавн', x=0, y=64, z=0)

        self.client.force_authenticate(user=None)
        # Публічний світ + контент доступні на читання
        self.assertEqual(
            self.client.get(f'/api/worlds/{pub_world.pk}/').status_code, status.HTTP_200_OK
        )
        self.assertEqual(
            self.client.get(f'/api/worlds/{pub_world.pk}/locations/').status_code,
            status.HTTP_200_OK,
        )
        self.assertEqual(
            self.client.get(f'/api/worlds/{pub_world.pk}/wiki/graph/').status_code,
            status.HTTP_200_OK,
        )
        # Мутація на публічному світі заблокована
        self.assertIn(
            self.client.post(
                f'/api/worlds/{pub_world.pk}/notes/', {'title': 'Спам'}, format='json'
            ).status_code,
            (status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN),
        )
        # Приватний світ та його контент недоступні
        self.assertIn(
            self.client.get(f'/api/worlds/{priv_world.pk}/').status_code,
            (status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN, status.HTTP_404_NOT_FOUND),
        )
        self.assertIn(
            self.client.get(f'/api/worlds/{priv_world.pk}/locations/').status_code,
            (status.HTTP_401_UNAUTHORIZED, status.HTTP_403_FORBIDDEN),
        )

    def test_location_screenshot_cross_world_idor_blocked(self):
        """A1: редактор Світу A не може завантажити фото в локацію чужого Світу B."""
        attacker = User.objects.create_user(
            username='idor_attacker', email='atk@test.com', password='Str0ng!Pass1'
        )
        victim = User.objects.create_user(
            username='idor_victim', email='vic@test.com', password='Str0ng!Pass1'
        )
        world_a = attacker.worlds.create(name='Світ А')
        world_b = victim.worlds.create(name='Приватний світ Б', is_public=False)
        victim_loc = Location.objects.create(world=world_b, name='Секретна база', x=1, y=64, z=1)

        self.client.force_authenticate(attacker)
        resp = self.client.post(
            f'/api/worlds/{world_a.pk}/locations/{victim_loc.pk}/screenshots/',
            {'image': SimpleUploadedFile('evil.gif', GIF_1PX, content_type='image/gif')},
            format='multipart',
        )
        self.assertEqual(resp.status_code, status.HTTP_404_NOT_FOUND)
        self.assertEqual(victim_loc.screenshots.count(), 0)

    def test_public_world_readonly_access_and_private_blocked(self):
        """A4: публічний світ доступний не-учаснику лише для читання; приватний — закритий."""
        owner = User.objects.create_user(
            username='pubowner', email='pubowner@test.com', password='Str0ng!Pass1'
        )
        guest = User.objects.create_user(
            username='pubguest', email='pubguest@test.com', password='Str0ng!Pass1'
        )
        pub_world = owner.worlds.create(name='Відкритий світ', is_public=True)
        priv_world = owner.worlds.create(name='Закритий світ', is_public=False)
        Player.objects.create(world=pub_world, nickname='Стів')

        self.client.force_authenticate(guest)

        # У /api/worlds/ чужі публічні світи НЕ засмічують список власних світів.
        list_resp = self.client.get('/api/worlds/')
        self.assertEqual(list_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(list_resp.data, [])

        # Прямий перегляд публічного світу і його контенту працює в read-only.
        detail = self.client.get(f'/api/worlds/{pub_world.pk}/')
        self.assertEqual(detail.status_code, status.HTTP_200_OK)
        self.assertIsNone(detail.data['current_user_role'])

        players = self.client.get(f'/api/worlds/{pub_world.pk}/players/')
        self.assertEqual(players.status_code, status.HTTP_200_OK)
        self.assertEqual(len(players.data), 1)

        entities = self.client.get(f'/api/worlds/{pub_world.pk}/entities/')
        self.assertEqual(entities.status_code, status.HTTP_200_OK)

        # Запис у чужий публічний світ заборонений.
        create_resp = self.client.post(
            f'/api/worlds/{pub_world.pk}/players/', {'nickname': 'Хакер'}, format='json'
        )
        self.assertEqual(create_resp.status_code, status.HTTP_403_FORBIDDEN)

        # Приватний світ недоступний.
        priv_resp = self.client.get(f'/api/worlds/{priv_world.pk}/')
        self.assertEqual(priv_resp.status_code, status.HTTP_404_NOT_FOUND)
        priv_players = self.client.get(f'/api/worlds/{priv_world.pk}/players/')
        self.assertEqual(priv_players.status_code, status.HTTP_403_FORBIDDEN)

    def test_throttling_scopes_hardening(self):
        """A8: пошук і читання запитів не спалюють квоти friend/access_request; auth на чутливих діях."""
        from api.views import (
            ChangePasswordView,
            DeleteAccountView,
            ParticipantSearchView,
            UserSearchView,
            WorldAccessRequestViewSet,
        )

        self.assertEqual(ChangePasswordView.throttle_scope, 'auth')
        self.assertEqual(DeleteAccountView.throttle_scope, 'auth')
        self.assertEqual(UserSearchView.throttle_scope, 'search')
        self.assertEqual(ParticipantSearchView.throttle_scope, 'search')

        list_view = WorldAccessRequestViewSet()
        list_view.action = 'list'
        list_view.get_throttles()
        self.assertFalse(hasattr(list_view, 'throttle_scope'))

        create_view = WorldAccessRequestViewSet()
        create_view.action = 'create'
        throttles = create_view.get_throttles()
        self.assertEqual(create_view.throttle_scope, 'access_request')
        self.assertEqual([t.__class__.__name__ for t in throttles], ['ScopedRateThrottle'])


class DataIntegrityAndOptimizationTests(MediaTestMixin, APITestCaseBase):
    def setUp(self):
        super().setUp()
        self.owner = User.objects.create_user(
            username='optowner', email='optowner@test.com', password='Str0ng!Pass1'
        )
        self.world = self.owner.worlds.create(name='Оптимізований світ')
        self.client.force_authenticate(self.owner)

    def test_delete_entity_cleans_up_orphaned_relationships_and_media(self):
        player = Player.objects.create(
            world=self.world,
            nickname='Стів',
            avatar=SimpleUploadedFile('steve.gif', GIF_1PX, content_type='image/gif'),
        )
        avatar_path = player.avatar.path
        self.assertTrue(os.path.exists(avatar_path))

        loc = Location.objects.create(world=self.world, name='База', x=0, y=64, z=0)
        Relationship.objects.create(
            world=self.world,
            source_type='player',
            source_id=player.pk,
            target_type='location',
            target_id=loc.pk,
            label='живе тут',
        )
        self.assertEqual(Relationship.objects.filter(world=self.world).count(), 1)

        resp = self.client.delete(f'/api/worlds/{self.world.pk}/players/{player.pk}/')
        self.assertEqual(resp.status_code, status.HTTP_204_NO_CONTENT)
        self.assertEqual(Relationship.objects.filter(world=self.world).count(), 0)
        self.assertFalse(os.path.exists(avatar_path))

    def test_convert_idea_transfers_relationships_atomically(self):
        idea = Idea.objects.create(world=self.world, title='Замок', content='На горі')
        loc = Location.objects.create(world=self.world, name='Гора', x=10, y=100, z=10)
        Relationship.objects.create(
            world=self.world,
            source_type='idea',
            source_id=idea.pk,
            target_type='location',
            target_id=loc.pk,
            label='місце',
        )
        resp = self.client.post(f'/api/worlds/{self.world.pk}/ideas/{idea.pk}/convert/')
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        project_id = resp.data['id']
        self.assertFalse(Idea.objects.filter(pk=idea.pk).exists())
        self.assertTrue(Project.objects.filter(pk=project_id, title='Замок').exists())
        rel = Relationship.objects.get(world=self.world)
        self.assertEqual(rel.source_type, 'project')
        self.assertEqual(rel.source_id, project_id)
        self.assertEqual(rel.target_type, 'location')
        self.assertEqual(rel.target_id, loc.pk)

    def test_world_list_scalar_subquery_counts_accurate(self):
        for i in range(3):
            Player.objects.create(world=self.world, nickname=f'P{i}')
        for i in range(2):
            Location.objects.create(world=self.world, name=f'L{i}', x=i, y=64, z=0)
        TodoItem.objects.create(world=self.world, title='T1', is_done=True)
        TodoItem.objects.create(world=self.world, title='T2', is_done=False)
        TodoItem.objects.create(world=self.world, title='T3', is_done=True)
        Note.objects.create(world=self.world, title='N1')

        resp = self.client.get('/api/worlds/')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        row = next(w for w in resp.data if w['id'] == self.world.pk)
        self.assertEqual(row['players_count'], 3)
        self.assertEqual(row['locations_count'], 2)
        self.assertEqual(row['todos_count'], 3)
        self.assertEqual(row['todos_done'], 2)
        self.assertEqual(row['notes_count'], 1)
        self.assertEqual(row['wiki_count'], 0)


class MembershipCreateTests(APITestCaseBase):
    def setUp(self):
        super().setUp()
        self.owner = User.objects.create_user(
            username='memowner', email='memowner@test.com', password='Str0ng!Pass1'
        )
        self.invitee = User.objects.create_user(
            username='meminvitee', email='meminvitee@test.com', password='Str0ng!Pass1'
        )
        self.world = self.owner.worlds.create(name='Світ учасників')
        self.client.force_authenticate(self.owner)
        self.url = f'/api/worlds/{self.world.pk}/memberships/'

    def test_create_membership_returns_201_with_avatar_url(self):
        resp = self.client.post(
            self.url, {'user': self.invitee.pk, 'role': 'editor'}, format='json'
        )
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(resp.data['user'], self.invitee.pk)
        self.assertEqual(resp.data['username'], 'meminvitee')
        self.assertEqual(resp.data['role'], 'editor')
        self.assertEqual(resp.data['status'], 'active')
        self.assertIn('avatar_url', resp.data)

    def test_duplicate_active_membership_returns_400(self):
        self.client.post(self.url, {'user': self.invitee.pk, 'role': 'viewer'}, format='json')
        resp = self.client.post(
            self.url, {'user': self.invitee.pk, 'role': 'editor'}, format='json'
        )
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)

    def test_pending_membership_activated_on_create(self):
        Membership.objects.create(
            world=self.world,
            user=self.invitee,
            role=Membership.Role.VIEWER,
            status=Membership.Status.PENDING,
        )
        resp = self.client.post(
            self.url, {'user': self.invitee.pk, 'role': 'editor'}, format='json'
        )
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(resp.data['status'], 'active')
        self.assertEqual(resp.data['role'], 'editor')
        m = Membership.objects.get(world=self.world, user=self.invitee)
        self.assertEqual(m.status, Membership.Status.ACTIVE)
        self.assertEqual(m.role, Membership.Role.EDITOR)


class WorldStockCoverTests(MediaTestMixin, APITestCaseBase):
    """Вибір стокової обкладинки світу при створенні та взаємодія з кастомним cover_image."""

    def setUp(self):
        super().setUp()
        self.owner = User.objects.create_user(
            username='coverowner', email='cover@test.com', password='Str0ng!Pass1'
        )
        self.client.force_authenticate(self.owner)

    def test_create_world_with_valid_stock_cover(self):
        resp = self.client.post(
            '/api/worlds/',
            {'name': 'Крижаний світ', 'stock_cover': 'frozen-shipwreck'},
            format='multipart',
        )
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(resp.data['stock_cover'], 'frozen-shipwreck')
        self.assertIsNone(resp.data['cover_image_url'])

    def test_create_world_with_invalid_stock_cover_returns_400(self):
        resp = self.client.post(
            '/api/worlds/',
            {'name': 'Невалідний', 'stock_cover': 'not-a-real-cover'},
            format='multipart',
        )
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('stock_cover', resp.data)

    def test_uploading_custom_cover_clears_stock_cover(self):
        create_resp = self.client.post(
            '/api/worlds/',
            {'name': 'Світ зі стоком', 'stock_cover': 'birch-forest'},
            format='multipart',
        )
        world_id = create_resp.data['id']
        gif = SimpleUploadedFile('cover.gif', GIF_1PX, content_type='image/gif')
        patch_resp = self.client.patch(
            f'/api/worlds/{world_id}/',
            {'cover_image': gif},
            format='multipart',
        )
        self.assertEqual(patch_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(patch_resp.data['stock_cover'], '')
        self.assertIsNotNone(patch_resp.data['cover_image_url'])
