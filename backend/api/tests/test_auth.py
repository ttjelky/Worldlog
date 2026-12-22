from django.contrib.auth.models import User
from django.core.files.uploadedfile import SimpleUploadedFile
from rest_framework import status

from api.models import Friendship, UserProfile
from .base import APITestCaseBase, GIF_1PX, MediaTestMixin


class AuthRegistrationTests(APITestCaseBase):
    def setUp(self):
        super().setUp()
        self.register_url = '/api/auth/register/'

    def test_successful_registration(self):
        resp = self.client.post(self.register_url, {
            'username': 'testuser',
            'email': 'test@example.com',
            'password': 'Str0ng!Pass1',
        }, format='json')
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        self.assertIn('id', resp.data)
        self.assertEqual(resp.data['username'], 'testuser')
        self.assertEqual(resp.data['email'], 'test@example.com')
        self.assertNotIn('password', resp.data)

    def test_username_normalized_lowercase(self):
        self.client.post(self.register_url, {
            'username': 'TestUser',
            'email': 'test@example.com',
            'password': 'Str0ng!Pass1',
        }, format='json')
        user = User.objects.get(username='testuser')
        self.assertEqual(user.username, 'testuser')

    def test_email_normalized_lowercase(self):
        self.client.post(self.register_url, {
            'username': 'testuser',
            'email': 'TEST@EXAMPLE.COM',
            'password': 'Str0ng!Pass1',
        }, format='json')
        user = User.objects.get(username='testuser')
        self.assertEqual(user.email, 'test@example.com')

    def test_email_required(self):
        resp = self.client.post(self.register_url, {
            'username': 'noemail',
            'password': 'Str0ng!Pass1',
        }, format='json')
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('email', resp.data)

    def test_duplicate_email_rejected(self):
        self.client.post(self.register_url, {
            'username': 'user1',
            'email': 'same@example.com',
            'password': 'Str0ng!Pass1',
        }, format='json')
        resp = self.client.post(self.register_url, {
            'username': 'user2',
            'email': 'same@example.com',
            'password': 'Str0ng!Pass2',
        }, format='json')
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('email', resp.data)

    def test_duplicate_email_case_insensitive(self):
        self.client.post(self.register_url, {
            'username': 'user1',
            'email': 'Test@Example.com',
            'password': 'Str0ng!Pass1',
        }, format='json')
        resp = self.client.post(self.register_url, {
            'username': 'user2',
            'email': 'test@example.com',
            'password': 'Str0ng!Pass2',
        }, format='json')
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)

    def test_duplicate_username_rejected(self):
        self.client.post(self.register_url, {
            'username': 'testuser',
            'email': 'a@example.com',
            'password': 'Str0ng!Pass1',
        }, format='json')
        resp = self.client.post(self.register_url, {
            'username': 'testuser',
            'email': 'b@example.com',
            'password': 'Str0ng!Pass2',
        }, format='json')
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('username', resp.data)

    def test_duplicate_username_case_insensitive(self):
        self.client.post(self.register_url, {
            'username': 'TestUser',
            'email': 'a@example.com',
            'password': 'Str0ng!Pass1',
        }, format='json')
        resp = self.client.post(self.register_url, {
            'username': 'testuser',
            'email': 'b@example.com',
            'password': 'Str0ng!Pass2',
        }, format='json')
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)

    def test_password_too_short(self):
        resp = self.client.post(self.register_url, {
            'username': 'shortpass',
            'email': 'short@test.com',
            'password': '123',
        }, format='json')
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('password', resp.data)

    def test_password_not_in_response(self):
        resp = self.client.post(self.register_url, {
            'username': 'secure',
            'email': 'secure@test.com',
            'password': 'Str0ng!Pass1',
        }, format='json')
        self.assertNotIn('password', resp.data)

    def test_username_too_short(self):
        resp = self.client.post(self.register_url, {
            'username': 'ab',
            'email': 'ab@test.com',
            'password': 'Str0ng!Pass1',
        }, format='json')
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)

    def test_username_invalid_characters(self):
        resp = self.client.post(self.register_url, {
            'username': 'user name!',
            'email': 'spaces@test.com',
            'password': 'Str0ng!Pass1',
        }, format='json')
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)


class AuthLoginTests(APITestCaseBase):
    def setUp(self):
        super().setUp()
        self.login_url = '/api/auth/token/'
        User.objects.create_user(
            username='testuser', email='test@example.com', password='TestPass123!'
        )

    def test_successful_login(self):
        resp = self.client.post(self.login_url, {
            'email': 'test@example.com',
            'password': 'TestPass123!',
        }, format='json')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertIn('access', resp.data)
        self.assertIn('refresh', resp.data)

    def test_login_case_insensitive_email(self):
        resp = self.client.post(self.login_url, {
            'email': 'TEST@EXAMPLE.COM',
            'password': 'TestPass123!',
        }, format='json')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)

    def test_login_wrong_password(self):
        resp = self.client.post(self.login_url, {
            'email': 'test@example.com',
            'password': 'WrongPass123!',
        }, format='json')
        self.assertEqual(resp.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_login_nonexistent_email(self):
        resp = self.client.post(self.login_url, {
            'email': 'nobody@example.com',
            'password': 'TestPass123!',
        }, format='json')
        self.assertEqual(resp.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_login_empty_credentials(self):
        resp = self.client.post(self.login_url, {
            'email': '',
            'password': '',
        }, format='json')
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)


class AuthLogoutTests(APITestCaseBase):
    def setUp(self):
        super().setUp()
        User.objects.create_user(
            username='testuser', email='test@example.com', password='TestPass123!'
        )
        resp = self.client.post('/api/auth/token/', {
            'email': 'test@example.com',
            'password': 'TestPass123!',
        }, format='json')
        self.access = resp.data['access']
        self.refresh = resp.data['refresh']

    def test_logout_invalidates_refresh_token(self):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.access}')
        resp = self.client.post('/api/auth/logout/', {'refresh': self.refresh}, format='json')
        self.assertEqual(resp.status_code, status.HTTP_205_RESET_CONTENT)

        resp2 = self.client.post('/api/auth/token/refresh/', {'refresh': self.refresh}, format='json')
        self.assertEqual(resp2.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_logout_without_refresh(self):
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {self.access}')
        resp = self.client.post('/api/auth/logout/', {}, format='json')
        self.assertEqual(resp.status_code, status.HTTP_205_RESET_CONTENT)

    def test_logout_requires_auth(self):
        resp = self.client.post('/api/auth/logout/', {'refresh': 'bad'}, format='json')
        self.assertEqual(resp.status_code, status.HTTP_401_UNAUTHORIZED)


class UserProfileTests(APITestCaseBase):
    def setUp(self):
        super().setUp()
        self.user = User.objects.create_user(
            username='testuser', email='test@example.com', password='TestPass123!'
        )
        resp = self.client.post('/api/auth/token/', {
            'email': 'test@example.com', 'password': 'TestPass123!'
        }, format='json')
        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {resp.data["access"]}')

    def test_get_own_profile(self):
        resp = self.client.get('/api/me/')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data['username'], 'testuser')
        self.assertEqual(resp.data['email'], 'test@example.com')

    def test_patch_profile_without_existing_profile_row(self):
        UserProfile.objects.filter(user=self.user).delete()
        resp = self.client.patch('/api/me/profile/', {'display_name': 'Тест'}, format='json')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data['display_name'], 'Тест')

    def test_update_profile_requires_current_password(self):
        resp = self.client.patch('/api/me/', {
            'username': 'newname',
            'current_password': 'wrongpass',
        }, format='json')
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)

    def test_update_profile_with_correct_password(self):
        resp = self.client.patch('/api/me/', {
            'email': 'new@example.com',
            'current_password': 'TestPass123!',
        }, format='json')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.user.refresh_from_db()
        self.assertEqual(self.user.email, 'new@example.com')

    def test_update_password(self):
        resp = self.client.patch('/api/me/', {
            'current_password': 'TestPass123!',
            'new_password': 'NewPass456!',
        }, format='json')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password('NewPass456!'))

    def test_duplicate_email_on_update(self):
        User.objects.create_user(username='other', email='taken@example.com', password='Pass123!')
        resp = self.client.patch('/api/me/', {
            'email': 'taken@example.com',
            'current_password': 'TestPass123!',
        }, format='json')
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)

    def test_password_not_in_me_response(self):
        resp = self.client.get('/api/me/')
        self.assertNotIn('password', resp.data)


class AuthFlowTests(APITestCaseBase):
    def test_register_then_login(self):
        reg = self.client.post('/api/auth/register/', {
            'username': 'flowuser',
            'email': 'flow@test.com',
            'password': 'Str0ng!Pass1',
        }, format='json')
        self.assertEqual(reg.status_code, status.HTTP_201_CREATED)

        login = self.client.post('/api/auth/token/', {
            'email': 'flow@test.com',
            'password': 'Str0ng!Pass1',
        }, format='json')
        self.assertEqual(login.status_code, status.HTTP_200_OK)

        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {login.data["access"]}')
        me = self.client.get('/api/me/')
        self.assertEqual(me.status_code, status.HTTP_200_OK)
        self.assertEqual(me.data['username'], 'flowuser')

    def test_token_refresh_flow(self):
        self.client.post('/api/auth/register/', {
            'username': 'refreshuser',
            'email': 'refresh@test.com',
            'password': 'Str0ng!Pass1',
        }, format='json')

        login = self.client.post('/api/auth/token/', {
            'email': 'refresh@test.com',
            'password': 'Str0ng!Pass1',
        }, format='json')

        refresh_resp = self.client.post('/api/auth/token/refresh/', {
            'refresh': login.data['refresh'],
        }, format='json')
        self.assertEqual(refresh_resp.status_code, status.HTTP_200_OK)
        self.assertIn('access', refresh_resp.data)

    def test_me_requires_auth(self):
        resp = self.client.get('/api/me/')
        self.assertEqual(resp.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_register_rejects_sql_injection(self):
        resp = self.client.post('/api/auth/register/', {
            'username': "admin'--",
            'email': 'sqli@test.com',
            'password': 'Str0ng!Pass1',
        }, format='json')
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)

    def test_register_rejects_xss_in_username(self):
        resp = self.client.post('/api/auth/register/', {
            'username': '<script>alert(1)</script>',
            'email': 'xss@test.com',
            'password': 'Str0ng!Pass1',
        }, format='json')
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)


class ProfileAccountTests(MediaTestMixin, APITestCaseBase):
    """Зміна пароля, видалення акаунта, друзі користувача, обкладинка."""

    def setUp(self):
        super().setUp()
        self.user = User.objects.create_user(
            username='accuser', email='a@test.com', password='Str0ng!Pass1'
        )
        self.other = User.objects.create_user(
            username='accother', email='o@test.com', password='Str0ng!Pass1'
        )
        self.client.force_authenticate(self.user)

    def test_change_password(self):
        resp = self.client.post('/api/me/password/', {
            'current_password': 'Str0ng!Pass1',
            'new_password': 'An0ther!Pass2',
        }, format='json')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.user.refresh_from_db()
        self.assertTrue(self.user.check_password('An0ther!Pass2'))

    def test_change_password_revokes_other_sessions(self):
        self.client.force_authenticate(None)
        creds = {'email': 'a@test.com', 'password': 'Str0ng!Pass1'}
        other = self.client.post('/api/auth/token/', creds, format='json').data
        current = self.client.post('/api/auth/token/', creds, format='json').data

        self.client.credentials(HTTP_AUTHORIZATION=f'Bearer {current["access"]}')
        resp = self.client.post('/api/me/password/', {
            'current_password': 'Str0ng!Pass1',
            'new_password': 'An0ther!Pass2',
        }, format='json')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)

        self.client.credentials()
        url = '/api/auth/token/refresh/'
        for old in (other, current):
            old_resp = self.client.post(url, {'refresh': old['refresh']}, format='json')
            self.assertEqual(old_resp.status_code, status.HTTP_401_UNAUTHORIZED)
        new_resp = self.client.post(url, {'refresh': resp.data['refresh']}, format='json')
        self.assertEqual(new_resp.status_code, status.HTTP_200_OK)

    def test_health_is_public(self):
        self.client.force_authenticate(None)
        resp = self.client.get('/api/health/')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data, {'status': 'ok'})

    def test_change_password_wrong_current(self):
        resp = self.client.post('/api/me/password/', {
            'current_password': 'nope',
            'new_password': 'An0ther!Pass2',
        }, format='json')
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('current_password', resp.data)

    def test_delete_account(self):
        resp = self.client.post('/api/me/delete/', {
            'current_password': 'Str0ng!Pass1',
            'confirm': 'accuser',
        }, format='json')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertFalse(User.objects.filter(username='accuser').exists())

    def test_delete_account_requires_confirm(self):
        resp = self.client.post('/api/me/delete/', {
            'current_password': 'Str0ng!Pass1',
            'confirm': 'wrong',
        }, format='json')
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertTrue(User.objects.filter(username='accuser').exists())

    def test_user_friends_list(self):
        user_a_id, user_b_id = sorted([self.user.id, self.other.id])
        Friendship.objects.create(
            user_a_id=user_a_id,
            user_b_id=user_b_id,
            sender=self.user,
            status=Friendship.Status.ACCEPTED,
        )
        resp = self.client.get('/api/users/accother/friends/')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual([u['username'] for u in resp.data], ['accuser'])

    def test_user_friends_unknown_user(self):
        resp = self.client.get('/api/users/nosuchuser/friends/')
        self.assertEqual(resp.status_code, status.HTTP_404_NOT_FOUND)

    def test_cover_upload_and_clear(self):
        resp = self.client.patch('/api/me/profile/', {
            'cover': SimpleUploadedFile('c.gif', GIF_1PX, content_type='image/gif'),
        }, format='multipart')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertTrue(resp.data['cover_url'])
        resp = self.client.patch('/api/me/profile/', {
            'cover_clear': 'true',
        }, format='multipart')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertIsNone(resp.data['cover_url'])
