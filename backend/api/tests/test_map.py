from django.contrib.auth.models import User
from django.core.files.uploadedfile import SimpleUploadedFile

from api.models import MapImage, MapShape, Membership
from .base import APITestCaseBase, GIF_1PX, MediaTestMixin


class MapTests(MediaTestMixin, APITestCaseBase):
    def setUp(self):
        super().setUp()
        self.owner = User.objects.create_user('mapowner', 'mo@test.com', 'Str0ng!Pass1')
        self.viewer = User.objects.create_user('mapviewer', 'mv@test.com', 'Str0ng!Pass1')
        self.stranger = User.objects.create_user('mapother', 'mx@test.com', 'Str0ng!Pass1')
        self.world = self.owner.worlds.create(name='Світ')
        Membership.objects.create(
            world=self.world, user=self.viewer, role='viewer', status='active'
        )
        self.shapes = f'/api/worlds/{self.world.pk}/map-shapes/'
        self.images = f'/api/worlds/{self.world.pk}/map-images/'
        self.client.force_authenticate(self.owner)

    def shape(self, **extra):
        return {'kind': 'road', 'name': 'Тракт', 'points': [[0, 0], [100, -50]], **extra}

    def picture(self, **extra):
        return {
            'image': SimpleUploadedFile('map.gif', GIF_1PX, content_type='image/gif'),
            'dimension': 'overworld', 'x': -500, 'z': -500, 'width': 1000, **extra,
        }

    def test_create_and_edit_shape(self):
        resp = self.client.post(self.shapes, self.shape(), format='json')
        self.assertEqual(resp.status_code, 201, resp.data)
        self.assertEqual(resp.data['dimension'], 'overworld')
        url = f"{self.shapes}{resp.data['id']}/"
        resp = self.client.patch(url, {'color': 'sea', 'name': 'Канал'}, format='json')
        self.assertEqual(resp.data['points'], [[0, 0], [100, -50]])
        self.assertEqual(resp.data['color'], 'sea')

    def test_bad_points_are_rejected(self):
        bad = ([], 'x', [[0, 0]], [[0, 0], [1]], [[0, 0], [1.5, 2]], [[0, 0], [True, 2]],
               [[0, 0], [30_000_001, 0]], [[0, 0]] * 501)
        for points in bad:
            resp = self.client.post(self.shapes, self.shape(points=points), format='json')
            self.assertEqual(resp.status_code, 400, points)
        resp = self.client.post(self.shapes, self.shape(kind='area'), format='json')
        self.assertEqual(resp.status_code, 400)

    def test_viewer_reads_and_stranger_does_not(self):
        MapShape.objects.create(world=self.world, **self.shape())
        self.client.force_authenticate(self.viewer)
        self.assertEqual(len(self.client.get(self.shapes).data), 1)
        self.assertEqual(self.client.post(self.shapes, self.shape(), format='json').status_code, 403)
        self.assertEqual(self.client.post(self.images, self.picture()).status_code, 403)
        self.client.force_authenticate(self.stranger)
        for url in (self.shapes, self.images):
            self.assertIn(self.client.get(url).status_code, (403, 404))

    def test_one_image_per_dimension(self):
        resp = self.client.post(self.images, self.picture())
        self.assertEqual(resp.status_code, 201, resp.data)
        self.assertEqual(self.client.post(self.images, self.picture()).status_code, 400)
        self.assertEqual(
            self.client.post(self.images, self.picture(dimension='nether')).status_code, 201
        )
        self.assertEqual(self.client.post(self.images, self.picture(width=0)).status_code, 400)

    def test_image_files_do_not_stay_behind(self):
        self.client.post(self.images, self.picture())
        item = MapImage.objects.get()
        storage, first = item.image.storage, item.image.name
        url = f'{self.images}{item.pk}/'
        resp = self.client.patch(url, {'x': 10}, format='json')
        self.assertEqual(resp.data['x'], 10)
        self.assertTrue(storage.exists(first))
        self.client.patch(url, {'image': self.picture()['image']})
        item.refresh_from_db()
        self.assertFalse(storage.exists(first))
        self.assertEqual(self.client.delete(url).status_code, 204)
        self.assertFalse(storage.exists(item.image.name))

    def test_event_keeps_its_dimension(self):
        resp = self.client.post(
            f'/api/worlds/{self.world.pk}/history/',
            {'title': 'Фортеця', 'coord_x': 1, 'coord_y': 2, 'coord_z': 3, 'dimension': 'nether'},
            format='json',
        )
        self.assertEqual(resp.data['dimension'], 'nether')
