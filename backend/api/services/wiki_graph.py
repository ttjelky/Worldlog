import re

from ..models import Relationship, WikiPage
from ..serializers.common import RELATION_MODEL_MAP

# Емодзі-заповнювачі для вузлів графа, коли у зовнішніх елементів немає власного.
EXTERNAL_EMOJI = {
    'player': '🧑',
    'location': '📍',
    'project': '🏗️',
    'todo': '✅',
    'event': '📅',
    'note': '📝',
    'bookmark': '🔖',
    'idea': '💡',
}

WIKI_LINK_RE = re.compile(r'\[\[(?:wiki:)?([^\]|]+)(?:\|[^\]]+)?\]\]')


def build_wiki_graph(world_id):
    """Будує граф зв'язків світу за O(1) запитів на тип сутності (без вузлів-привидів)."""
    pages = list(WikiPage.objects.filter(world_id=world_id))
    page_ids = {p.id for p in pages}
    title_to_id = {p.title.strip().lower(): p.id for p in pages}

    nodes = [
        {'id': p.id, 'type': p.page_type, 'title': p.title, 'emoji': p.emoji or ''}
        for p in pages
    ]
    external_ids = set()

    rels = list(Relationship.objects.filter(world_id=world_id))

    external_by_type = {}
    for rel in rels:
        for etype, eid in (
            (rel.source_type, rel.source_id),
            (rel.target_type, rel.target_id),
        ):
            if etype != 'wiki_page':
                external_by_type.setdefault(etype, set()).add(eid)

    external_titles = {}
    for etype, ids in external_by_type.items():
        model = RELATION_MODEL_MAP.get(etype)
        if model is None:
            continue
        for obj in model.objects.filter(world_id=world_id, pk__in=ids):
            external_titles[(etype, obj.pk)] = str(obj)

    def node_ref(etype, entity_id):
        if etype == 'wiki_page':
            return entity_id if entity_id in page_ids else None
        title = external_titles.get((etype, entity_id))
        if not title:
            return None
        key = f'{etype}:{entity_id}'
        if key not in external_ids:
            external_ids.add(key)
            nodes.append(
                {
                    'id': key,
                    'type': etype,
                    'title': title,
                    'emoji': EXTERNAL_EMOJI.get(etype, '📄'),
                }
            )
        return key

    edges = []
    seen = set()
    edge_labels = {}

    def add_edge(source, target, kind, label=''):
        key = (source, target)
        if key in seen:
            existing_label = edge_labels.get(key)
            if label and not existing_label:
                edge_labels[key] = label
                existing = next(
                    (e for e in edges if e['source'] == key[0] and e['target'] == key[1]),
                    None,
                )
                if existing is not None:
                    existing['label'] = label
            return
        seen.add(key)
        edge_labels[key] = label
        edges.append({'source': source, 'target': target, 'kind': kind, 'label': label})

    for p in pages:
        for raw in WIKI_LINK_RE.findall(p.content):
            target_id = title_to_id.get(raw.strip().lower())
            if target_id is None or target_id == p.id:
                continue
            add_edge(p.id, target_id, 'link')

    for rel in rels:
        src = node_ref(rel.source_type, rel.source_id)
        tgt = node_ref(rel.target_type, rel.target_id)
        if src is None or tgt is None or src == tgt:
            continue
        add_edge(src, tgt, 'rel', rel.label)

    return {'nodes': nodes, 'edges': edges}
