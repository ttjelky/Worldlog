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
