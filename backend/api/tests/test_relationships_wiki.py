from django.contrib.auth.models import User
from rest_framework import status

from .base import APITestCaseBase


class RelationshipTests(APITestCaseBase):
    def setUp(self):
        super().setUp()
        self.user = User.objects.create_user(
            username='reluser', email='rel@test.com', password='Str0ng!Pass1'
        )
        self.world = self.user.worlds.create(name="Світ зв'язків")
        self.client.force_authenticate(self.user)
        self.location = self.world.locations.create(name='Печера', x=1, y=1, z=1)
        self.wiki = self.world.wiki_pages.create(title='Дракон', page_type='character')
        self.note = self.world.notes.create(title='Легенда')

    def url(self, path=''):
        return f'/api/worlds/{self.world.pk}/relationships/{path}'

    def test_create_relationship_between_any_types(self):
        resp = self.client.post(self.url(), {
            'source_type': 'wiki_page',
            'source_id': self.wiki.pk,
            'target_type': 'location',
            'target_id': self.location.pk,
            'label': 'мешкає в',
        }, format='json')
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(resp.data['source_name'], 'Дракон')
        self.assertEqual(resp.data['target_name'], 'Печера')

    def test_create_note_to_project(self):
        project = self.world.projects.create(title='Будівництво')
        resp = self.client.post(self.url(), {
            'source_type': 'note',
            'source_id': self.note.pk,
            'target_type': 'project',
            'target_id': project.pk,
        }, format='json')
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(resp.data['target_name'], 'Будівництво')

    def test_filtering_by_source_and_target(self):
        self.world.relationships.create(
            source_type='wiki_page',
            source_id=self.wiki.pk,
            target_type='location',
            target_id=self.location.pk,
        )
        self.world.relationships.create(
            source_type='note',
            source_id=self.note.pk,
            target_type='location',
            target_id=self.location.pk,
        )

        resp = self.client.get(self.url(), {
            'source_type': 'wiki_page', 'source_id': self.wiki.pk,
        })
        self.assertEqual(len(resp.data), 1)
        self.assertEqual(resp.data[0]['target_name'], 'Печера')

        resp = self.client.get(self.url(), {
            'target_type': 'location', 'target_id': self.location.pk,
        })
        self.assertEqual(len(resp.data), 2)

    def test_rejects_link_to_missing_entity(self):
        resp = self.client.post(self.url(), {
            'source_type': 'wiki_page',
            'source_id': self.wiki.pk,
            'target_type': 'location',
            'target_id': 99999,
        }, format='json')
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)

    def test_rejects_link_to_other_world_entity(self):
        other_world = self.user.worlds.create(name='Інший світ')
        other_loc = other_world.locations.create(name='Чужак', x=0, y=0, z=0)
        resp = self.client.post(self.url(), {
            'source_type': 'wiki_page',
            'source_id': self.wiki.pk,
            'target_type': 'location',
            'target_id': other_loc.pk,
        }, format='json')
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)

    def test_rejects_self_link(self):
        resp = self.client.post(self.url(), {
            'source_type': 'wiki_page',
            'source_id': self.wiki.pk,
            'target_type': 'wiki_page',
            'target_id': self.wiki.pk,
        }, format='json')
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)

    def test_entities_endpoint_lists_all_types_and_searches(self):
        resp = self.client.get(f'/api/worlds/{self.world.pk}/entities/')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        types = {e['type'] for e in resp.data}
        self.assertIn('wiki_page', types)
        self.assertIn('location', types)
        self.assertIn('note', types)

        resp = self.client.get(f'/api/worlds/{self.world.pk}/entities/', {'q': 'ракон'})
        self.assertEqual(len(resp.data), 1)
        self.assertEqual(resp.data[0]['name'], 'Дракон')

        resp = self.client.get(
            f'/api/worlds/{self.world.pk}/entities/',
            {'exclude_type': 'wiki_page', 'exclude_id': self.wiki.pk},
        )
        self.assertNotIn('Дракон', [e['name'] for e in resp.data])

    def test_duplicate_relationship_returns_400_and_invalid_ids_do_not_500(self):
        """A6: дубль зв'язку дає 400 (не 500), нечислові ID у фільтрах не падають."""
        payload = {
            'source_type': 'wiki_page',
            'source_id': self.wiki.pk,
            'target_type': 'location',
            'target_id': self.location.pk,
            'label': 'поруч',
        }
        r1 = self.client.post(self.url(), payload, format='json')
        self.assertEqual(r1.status_code, status.HTTP_201_CREATED)

        r2 = self.client.post(self.url(), payload, format='json')
        self.assertEqual(r2.status_code, status.HTTP_400_BAD_REQUEST)

        bad_rel = self.client.get(
            self.url(), {'source_type': 'wiki_page', 'source_id': 'not-a-number'}
        )
        self.assertEqual(bad_rel.status_code, status.HTTP_200_OK)
        self.assertEqual(bad_rel.data, [])

        bad_ent = self.client.get(
            f'/api/worlds/{self.world.pk}/entities/',
            {'exclude_type': 'wiki_page', 'exclude_id': 'abc'},
        )
        self.assertEqual(bad_ent.status_code, status.HTTP_200_OK)


class WikiTests(APITestCaseBase):
    def setUp(self):
        super().setUp()
        self.user = User.objects.create_user(
            username='wikiuser', email='wiki@test.com', password='Str0ng!Pass1'
        )
        self.world = self.user.worlds.create(name='Світ вікі')
        self.client.force_authenticate(self.user)

    def test_wiki_page_roundtrip_with_infobox(self):
        resp = self.client.post(f'/api/worlds/{self.world.pk}/wiki/', {
            'title': 'За́снована',
            'page_type': 'character',
            'emoji': '🧙',
            'infobox': {'race': 'Ельф', 'status': 'alive', 'faction': 'Орден Світла'},
            'tags': 'герой, рада',
            'world_date': 'Рік 3',
            'content': 'Згадка про [[Місто]]',
        }, format='json')
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(resp.data['infobox']['race'], 'Ельф')
        self.assertEqual(resp.data['emoji'], '🧙')
        self.assertEqual(resp.data['tags'], 'герой, рада')

    def test_graph_endpoint_builds_nodes_and_edges(self):
        a = self.world.wiki_pages.create(title='Дракон', page_type='character')
        b = self.world.wiki_pages.create(title='Печера', page_type='location')
        a.content = 'Дракон живе в [[Печера|підземеллі]]'
        a.save()
        self.world.relationships.create(
            source_type='wiki_page',
            source_id=b.pk,
            target_type='wiki_page',
            target_id=a.pk,
            label='ворог',
        )

        resp = self.client.get(f'/api/worlds/{self.world.pk}/wiki/graph/')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(len(resp.data['nodes']), 2)
        self.assertEqual(len(resp.data['edges']), 2)
        kinds = {e['kind'] for e in resp.data['edges']}
        self.assertEqual(kinds, {'link', 'rel'})

    def test_graph_ignores_broken_links(self):
        self.world.wiki_pages.create(title='Дракон', page_type='character')
        self.world.wiki_pages.create(
            title='Сторінка', content='Згадка про [[Невідома]]', page_type='custom'
        )
        resp = self.client.get(f'/api/worlds/{self.world.pk}/wiki/graph/')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data['edges'], [])

    def test_graph_includes_relationships_to_non_wiki_entities(self):
        page = self.world.wiki_pages.create(title='Дракон', page_type='character')
        loc = self.world.locations.create(name='Драконяча печера', x=1, y=1, z=1)
        player = self.world.players.create(nickname='Альдар')
        self.world.relationships.create(
            source_type='location',
            source_id=loc.pk,
            target_type='wiki_page',
            target_id=page.pk,
            label='домівка',
        )
        self.world.relationships.create(
            source_type='wiki_page',
            source_id=page.pk,
            target_type='player',
            target_id=player.pk,
            label='полює на',
        )

        resp = self.client.get(f'/api/worlds/{self.world.pk}/wiki/graph/')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        node_ids = {n['id'] for n in resp.data['nodes']}
        self.assertEqual(len(resp.data['nodes']), 3)
        self.assertIn(page.pk, node_ids)
        self.assertIn(f'location:{loc.pk}', node_ids)
        self.assertIn(f'player:{player.pk}', node_ids)

        sources = {(e['source'], e['target']) for e in resp.data['edges']}
        self.assertIn((page.pk, f'player:{player.pk}'), sources)
        self.assertIn((f'location:{loc.pk}', page.pk), sources)

    def test_graph_includes_relationships_between_non_wiki_entities(self):
        loc_a = self.world.locations.create(name='Печера', x=1, y=1, z=1)
        loc_b = self.world.locations.create(name='Замок', x=2, y=2, z=2)
        project = self.world.projects.create(title='Фортеця')
        todo = self.world.todos.create(title='Побудувати стіну')

        self.world.relationships.create(
            source_type='location',
            source_id=loc_a.pk,
            target_type='location',
            target_id=loc_b.pk,
            label='поруч із',
        )
        self.world.relationships.create(
            source_type='project',
            source_id=project.pk,
            target_type='todo',
            target_id=todo.pk,
            label='включає',
        )

        resp = self.client.get(f'/api/worlds/{self.world.pk}/wiki/graph/')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        node_ids = {n['id'] for n in resp.data['nodes']}
        self.assertEqual(
            node_ids,
            {f'location:{loc_a.pk}', f'location:{loc_b.pk}', f'project:{project.pk}', f'todo:{todo.pk}'},
        )
        sources = {(e['source'], e['target']) for e in resp.data['edges']}
        self.assertIn((f'location:{loc_a.pk}', f'location:{loc_b.pk}'), sources)
        self.assertIn((f'project:{project.pk}', f'todo:{todo.pk}'), sources)
