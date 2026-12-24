from django.contrib.auth.models import User
from rest_framework import status
from rest_framework.test import APIClient

from api.models import UserProfile

from .base import APITestCaseBase


class MyAccessRequestsTests(APITestCaseBase):
    def setUp(self):
        super().setUp()
        self.owner = User.objects.create_user(
            username='mineowner', email='mineowner@test.com', password='Str0ng!Pass1'
        )
        self.requester = User.objects.create_user(
            username='minereq', email='minereq@test.com', password='Str0ng!Pass1'
        )
        self.world = self.owner.worlds.create(name='Світ очікування', is_public=True)
        self.client.force_authenticate(self.requester)

    def test_mine_returns_own_pending_with_world_fields(self):
        resp = self.client.post(f'/api/worlds/{self.world.pk}/access-requests/', {}, format='json')
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        resp = self.client.get('/api/world-access-requests/mine/')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(len(resp.data), 1)
        row = resp.data[0]
        self.assertEqual(row['world'], self.world.pk)
        self.assertEqual(row['world_name'], 'Світ очікування')
        self.assertEqual(row['world_owner_username'], 'mineowner')
        self.assertEqual(row['status'], 'pending')

    def test_mine_excludes_decided_and_foreign(self):
        self.client.post(f'/api/worlds/{self.world.pk}/access-requests/', {}, format='json')
        other = User.objects.create_user(
            username='mineother', email='mineother@test.com', password='Str0ng!Pass1'
        )
        w2 = self.owner.worlds.create(name='Чужий світ', is_public=True)
        oc = APIClient()
        oc.force_authenticate(other)
        oc.post(f'/api/worlds/{w2.pk}/access-requests/', {}, format='json')
        req = self.world.access_requests.get(requester=self.requester)
        req.status = 'rejected'
        req.save()
        resp = self.client.get('/api/world-access-requests/mine/')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data, [])

    def test_private_world_access_request_returns_404(self):
        private_world = self.owner.worlds.create(name='Таємний світ', is_public=False)
        resp = self.client.post(
            f'/api/worlds/{private_world.pk}/access-requests/', {}, format='json'
        )
        self.assertEqual(resp.status_code, status.HTTP_404_NOT_FOUND)

    def test_mine_requires_auth(self):
        resp = APIClient().get('/api/world-access-requests/mine/')
        self.assertEqual(resp.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_notification_exposes_world_id_and_access_request_status(self):
        resp = self.client.post(f'/api/worlds/{self.world.pk}/access-requests/', {}, format='json')
        req_id = resp.data['id']

        owner_client = APIClient()
        owner_client.force_authenticate(self.owner)
        notif_resp = owner_client.get('/api/notifications/')
        self.assertEqual(notif_resp.status_code, status.HTTP_200_OK)
        notif = next(n for n in notif_resp.data if n['access_request'] == req_id)
        self.assertEqual(notif['world_id'], self.world.pk)
        self.assertEqual(notif['access_request_status'], 'pending')

        owner_client.post(f'/api/world-access-requests/{req_id}/accept/')
        notif_resp_after = owner_client.get('/api/notifications/')
        notif_after = next(n for n in notif_resp_after.data if n['access_request'] == req_id)
        self.assertEqual(notif_after['access_request_status'], 'accepted')

        req_notifs = self.client.get('/api/notifications/').data
        accepted_notif = next(
            n for n in req_notifs if n['notification_type'] == 'world_access_accepted'
        )
        self.assertEqual(accepted_notif['world_id'], self.world.pk)


class PeopleSearchTests(APITestCaseBase):
    def test_finds_people_by_username_and_display_name(self):
        me = User.objects.create_user(username='seeker', password='Str0ng!Pass1')
        friend = User.objects.create_user(username='redstoner', password='Str0ng!Pass1')
        UserProfile.objects.update_or_create(user=friend, defaults={'display_name': 'Олена'})
        world = me.worlds.create(name='Світ пошуку')
        self.client.force_authenticate(me)
        for url in ('/api/users/search/', f'/api/worlds/{world.pk}/participants/search/'):
            for query in ('redst', 'Олен'):
                resp = self.client.get(url, {'q': query})
                self.assertEqual([u['username'] for u in resp.data], ['redstoner'], (url, query))
