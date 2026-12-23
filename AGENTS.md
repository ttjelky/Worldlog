# WorldLog — Architecture Reference

Full architecture documentation for AI assistants working on this codebase.

---

## Project Overview

**WorldLog** is a collaborative Minecraft-inspired RPG world logging web app. Teams use it to document worlds: players, locations, todos, history (grouped by epochs), notes, projects, bookmarks, ideas, wiki pages, planner tasks, progress tracking, and relationships — all within themed, role-gated workspaces.

**Stack**: Django 6.1 + DRF backend, React 19 SPA frontend, MUI v6, TanStack React Query v5, Vite 8.2, SQLite (dev) / PostgreSQL (prod).

---

## Repository Structure

```
worldlog/
├── .github/workflows/ci.yml  # Backend + Frontend CI pipeline
├── backend/
│   ├── api/                  # Modular Django app
│   │   ├── models/           # world.py, content.py, social.py
│   │   ├── serializers/      # common.py, auth.py, world.py, content.py, social.py
│   │   ├── views/            # mixins.py, auth.py, world.py, content.py, social.py
│   │   ├── services/         # link_checker.py (SSRF-safe), wiki_graph.py
│   │   ├── tests/            # base.py, test_auth.py, test_worlds_permissions.py, test_content.py, test_relationships_wiki.py, test_social_notifications.py
│   │   ├── signals.py        # post_delete cleanup of orphaned Relationships & media files
│   │   ├── permissions.py    # Role-based permission classes
│   │   ├── admin.py          # Registered ModelAdmins
│   │   └── urls.py           # Router + path-based URLs
│   ├── config/               # Django settings (.env loader, prod HTTPS/CORS/Cloudinary)
│   ├── Dockerfile            # Python 3.12-slim + non-root appuser + gunicorn
│   └── requirements.txt
├── frontend/
│   └── src/
│       ├── api.js            # Axios instance, JWT management, token refresh
│       ├── auth.jsx          # AuthProvider
│       ├── authContext.js    # AuthContext, useAuth hook
│       ├── App.jsx           # Routes + PrivateRoute + AppLayout
│       ├── features/         # Page-level components (auth, worlds, world, friends, search, profile, landing)
│       │   └── world/        # WorldDetail + useWorldLayout, InfoCard, CoverImageCard, WorldEditDialog, ThemeDialog, WorldTopBar + 14 sections
│       └── shared/           # Reusable layer
│           ├── api/          # queryKeys.js (centralized React Query v5 key factory)
│           ├── hooks/        # useDebouncedValue.js, useFlipList.js
│           ├── utils/        # dates.js, plural.js, friendship.js, modalStack.js, lastWorld.js
│           ├── ui/           # AppPage, Section, SearchField, PersonCard, palettes.js, controls.module.css
│           ├── components/   # Navbar, Logo, CommandSearch, UserAvatar, NotificationsPanel, WorldCard, ThemeSelector, Scene, StatusScreen, ErrorBoundary
│           ├── notifications/# NotificationProvider, ToastNotification
│           ├── feedback/     # FeedbackProvider
│           └── undo/         # UndoProvider, UndoSnackbar
├── render.yaml               # Render.com deployment
├── docker-compose.yml        # Local Docker dev (backend + Postgres with named volume)
└── README.md
```

---

## Backend

### Tech Stack
- Django 6.1, Django REST Framework, SimpleJWT, Pillow, django-cors-headers
- SQLite (dev), PostgreSQL (prod via `DATABASE_URL`)
- Optional: Cloudinary for image storage (`CLOUDINARY_URL`, `cloudinary` + `django-cloudinary-storage`)

### Models (`backend/api/models/`)

| Model | Fields | Notes |
|-------|--------|-------|
| `World` | owner (FK User), name, description, seed, start_date, game_version, server_address, cover_image, is_public, theme (TextChoices), created_at, updated_at | Ordering: `-created_at`. 9 Theme choices: `sulfur_caves`, `amethyst`, `trial_palace`, `dappled_forest`, `cherry_grove`, `skies`, `desert`, `warm_ocean`, `pale_garden` |
| `Player` | world (FK World), nickname, role_note, status (alive/dead/missing), avatar, created_at | Ordering: `nickname` |
| `Location` | world (FK World), name, description, x, y, z, category (TextChoices), created_at | Category: farm/mine/town/base/structure/biome/build/poi/other |
| `LocationScreenshot` | location (FK Location), image, created_at | Ordering: `['-created_at', '-id']`. Up to 8 screenshots per location (gallery) |
| `Project` | world (FK World), title, description, due_date, created_at | No `status` DB column (removed in migration `0026`) — status is derived dynamically (`draft`/`planning`/`in_progress`/`completed`) from `todos_count` / `todos_done`. Has `progress` property |
| `TodoItem` | world (FK World), project (FK Project, nullable), title, description, is_done, priority (TextChoices), due_date, order, created_at | Priority: low/medium/high/urgent. Indexed on `(world, project, order)` and `(world, due_date)` |
| `Epoch` | world (FK World), name, description, start_date, end_date, created_at | `is_active` property (`end_date is None`). `POST /:id/close/` closes current epoch and creates next |
| `HistoryEvent` | world (FK World), epoch (FK Epoch, nullable), title, description, date, event_type (TextChoices), game_day, is_important, coord_x, coord_y, coord_z, image, participants, created_at | `event_type`: battle/building/death/boss/discovery/achievement/other. Ordered by `['date', 'created_at']`. Indexed on `(world, date)` and `(world, epoch)` |
| `Note` | world (FK World), title, content, tags, is_pinned, color, created_at | Tags is comma-separated CharField |
| `Bookmark` | world (FK World), title, url, description, tags, is_pinned, created_at | URLField max_length=500. Link checker uses SSRF-safe redirect handler |
| `Idea` | world (FK World), title, content, status (open/accepted/rejected), votes, created_at | `IdeaVote` tracks per-user votes. Atomic `POST /:id/convert/` converts to `Project` and transfers `Relationship`s |
| `WikiPage` | world (FK World), title, page_type (TextChoices), emoji, infobox (JSONField), tags, world_date, world_date_order, content, created_at, updated_at | unique_together `(world, title)`. Supports `[[Title]]` and `[[Title\|Alias]]` links |
| `Relationship` | world (FK World), source_type, source_id, target_type, target_id, label, created_at | unique_together `(world, source_type, source_id, target_type, target_id)`. Indexed on source & target pairs. Orphaned rows auto-cleaned via `post_delete` signal |
| `Membership` | world (FK World), user (FK User), role (TextChoices), status (TextChoices), created_at | unique_together `(world, user)`. Role: owner/editor/viewer. Status: pending/active |
| `WorldAccessRequest` | world (FK World), requester (FK User), status (pending/accepted/rejected), created_at | unique_together `(world, requester)`. Public worlds only (404 on private) |
| `Friendship` | user_a (FK User), user_b (FK User), sender (FK User), status (TextChoices), created_at, updated_at | unique_together `(user_a, user_b)`. DB `CheckConstraint`s enforce `user_a < user_b` and no self-friendship |
| `UserProfile` | user (OneToOne User), display_name, bio, avatar, cover, created_at, updated_at | Auto-created via `get_or_create` |
| `Notification` | user (FK User), notification_type (TextChoices), from_user (FK User, nullable), access_request (FK WorldAccessRequest, nullable), message, is_read, created_at | Types: `friend_request`, `friend_accepted`, `world_access_request`, `world_access_accepted`, `world_access_rejected` |

### Key: World Ownership

- `World.owner` FK stores the world creator.
- The OWNER is **not** stored as a Membership row — it is derived from `world.owner_id`.
- `get_user_role(user, world)` returns `'owner'` if `world.owner_id == user.id`, else looks up active Membership.
- Frontend shows the owner via `world.owner_username` as a first-class row in the access roster (`WorldAccessList`).

### Permissions (`backend/api/permissions.py`)

| Permission Class | Check | Used For |
|-----------------|-------|----------|
| `IsOwnerOrMember` | Owner OR active membership (any role) | Read access to worlds and content (`list`/`retrieve`) |
| `IsWorldOwner` | Owner only | Update/delete world, change member roles, remove other members |
| `IsWorldEditorOrAbove` | Owner OR editor | Create/update/delete content, invite members (`POST /memberships/`) |
| `IsWorldViewerOrAbove` | Any active membership | Read-only access (superseded by `IsOwnerOrMember`) |

> `IsWorldOwner` / `IsWorldEditorOrAbove` enforce world scope in both `has_permission` and `has_object_permission`. Members can also delete their own membership row («Покинути світ»).

### API Endpoints (`backend/api/urls.py`)

**Health:** `GET /api/health/` — public, no throttling (Render health check)

**Auth:**
- `POST /api/auth/register/` — Register (throttled `auth`)
- `POST /api/auth/token/` — Email login → JWT pair (`ThrottledTokenObtainPairView`, throttled `auth`)
- `POST /api/auth/token/refresh/` — Refresh JWT (own `token_refresh` throttle scope)
- `POST /api/auth/logout/` — Blacklist refresh token

**User:**
- `GET/PATCH /api/me/` — Current user detail / update
- `PATCH /api/me/profile/` — Update profile (`display_name`, `bio`, `username`, `avatar`, `avatar_clear`, `cover`, `cover_clear`)
- `POST /api/me/password/` · `POST /api/me/delete/` — Change password (blacklists all refresh tokens and returns a new `access`/`refresh` pair) / delete account
- `GET /api/users/search/?q=` — Search users (with friendship status)
- `GET /api/users/:username/` — Public profile (`worlds_count` counts only public worlds for other users)
- `GET /api/users/:username/worlds/` — Own worlds, or another user's public + shared private worlds
- `GET /api/users/:username/friends/` — Accepted friends of user

**Worlds & Content (nested under `/api/worlds/:world_id/`):**
- `GET/POST /api/worlds/`, `GET/PATCH/DELETE /api/worlds/:id/`, `GET /api/worlds/search/?q=`
- `/players/`, `/locations/`, `/locations/:loc/screenshots/` (multi-photo gallery up to 8)
- `/todos/` (+ `POST /todos/reorder/`), `/projects/`, `/history/`, `/epochs/` (+ `POST /epochs/:id/close/`)
- `/notes/`, `/bookmarks/` (+ `POST /bookmarks/check/`), `/ideas/` (+ `vote/`, `unvote/`, `convert/`)
- `/wiki/` (+ `GET /wiki/graph/`), `/relationships/`, `/entities/`, `/memberships/`, `/participants/search/`

**Friends, Access Requests & Notifications:**
- `GET /api/friends/`, `POST /api/friends/send/`, `POST /api/friends/:id/{accept,reject,cancel}/`, `DELETE /api/friends/:id/`
- `GET/POST /api/worlds/:world_id/access-requests/` (public worlds only, throttled `access_request`)
- `GET /api/world-access-requests/mine/`, `POST /api/world-access-requests/:id/{accept,reject}/`
- `GET /api/notifications/` (includes `world_id` and `access_request_status`), `POST /api/notifications/:id/read/`, `POST /api/notifications/read-all/`

---

## Frontend

### Tech Stack
- React 19, React Router v7, MUI 6, TanStack React Query 5, Axios, `d3-force`, Vitest (`npm test`), ESLint 10 (`npm run lint`)
- Vite 8.2 (proxies `/api` and `/media` to backend), CSS Modules

### Routing (`frontend/src/App.jsx`)

```
/                      → Landing (public)
/login                 → Login (public, redirects back to location.state?.from)
/register              → Register (public)
/app                   → WorldsPage (private, last opened world + all worlds)
/app/worlds            → redirect to /app
/app/worlds/:worldId   → WorldDetailRoute (<WorldDetail key={worldId} />, private)
/app/friends           → FriendsPage (private)
/app/search            → SearchPage (private)
/app/profile           → ProfilePage (private, own profile: friends + account; own worlds live only on /app)
/app/profile/:username → ProfilePage (private, any user)
*                      → NotFoundPage (404)
```

> Notifications are accessed via `NotificationsPanel` (slide-over drawer in `Navbar`) and live `ToastNotification` popups — there is no standalone `/app/notifications` route.

### Auth & API (`frontend/src/api.js`, `frontend/src/auth.jsx`)
- Tokens stored as `wl_access` / `wl_refresh` in `localStorage`.
- Network/5xx failures preserve tokens; only explicit auth rejection (`400`/`401` on refresh, `401`/`403` on `/me/`) triggers `worldlog:force-logout` SPA redirect to `/login`.
- `<BrowserRouter>` wraps `<AuthProvider>` in `main.jsx`.

### WorldDetail (`frontend/src/features/world/`)
Decomposed into `WorldDetail.jsx`, `useWorldLayout.js`, `WorldTopBar.jsx`, `InfoCard.jsx`, `CoverImageCard.jsx`, `WorldEditDialog.jsx`, `ThemeDialog.jsx`:
- 14 cards (`info`, `cover`, `players`, `locations`, `todos`, `history`, `notes`, `projects`, `planner`, `bookmarks`, `ideas`, `wiki`, `progress`, `relationships`).
- 9 biome themes (`themes.js`): `sulfur_caves`, `amethyst`, `trial_palace`, `dappled_forest`, `cherry_grove`, `skies`, `desert`, `warm_ocean`, `pale_garden`.
- Owner-only controls: «Світ», «Тема», cover image edit/delete (`userRole === 'owner'`).
- Editor+ controls: content CRUD (`canEdit = userRole && userRole !== 'viewer'`).

### File conventions (keep Fast Refresh working)
- A `.jsx` file exports **only components**. Constants, helpers and form defaults live next to it in `*Meta.js` / `*Form.js` (e.g. `playerMeta.js`, `noteMeta.js`, `todoMeta.js`, `locationMeta.js`, `wikiSchemas.js`).
- Contexts and their hooks live in `*Context.js`: `authContext.js`, `undoContext.js`, `feedbackContext.js`, `notificationContext.js`, `expandableCardContext.js`, `locationViewerContext.js`. Providers stay in the matching `.jsx`.
- A `XSection.jsx` holds data fetching and state; rows, editors, details, filters and dialogs are separate files in the same folder, stateful logic goes to `use*.js` hooks (e.g. `useTodoComposer.js`, `usePendingPhotos.js`, `useHistoryMutations.js`).
- ESLint runs with zero warnings and `src` is Prettier-formatted: run `npm run lint` and `npm run format` before committing.

### Shared Layer (`frontend/src/shared/`)
- `api/queryKeys.js` — centralized React Query v5 key factory (enforced alongside ESLint rule forbidding array args to `invalidateQueries`/`cancelQueries`).
- `hooks/useDebouncedValue.js`, `hooks/useFlipList.js` — reusable debounce and FLIP list animation hooks.
- `utils/dates.js`, `utils/plural.js`, `utils/friendship.js`, `utils/modalStack.js`, `utils/recoverChunks.js` (one-time reload when a lazy page chunk fails to load), `utils/lastWorld.js` (last opened world per user in `localStorage`, written by `WorldDetail`, read by `WorldsPage`).
- `ui/` — page shell for everything except world/landing/auth pages: `<AppPage vars hero>` (cover heroes use `PageHero`) with `paletteVars('ocean' | 'moss' | 'map')` or `themeVars(theme)`; components read only `--page-*` variables. Buttons come from `controls.module.css` (`primary`, `quiet`, `icon`). People are shown with `PersonCard`; a user without an avatar gets the first letter on a colour from `UserAvatar/avatarColor.js` (no stock photos).
- `components/Scene/` — the drawn block landscape (SVG, 1 cell = 1 block; heights in `terrain.js`). `time`: `morning | sunset | night | blast | edge`, `built`: which buildings stand. It is the identity of all pages outside the app: landing (day 1 empty land → day 285 village), login (night village), register (empty morning), error screens. Skies are flat colour bands, sun and moon are squares; do not add photo heroes there.
- `components/StatusScreen/` — full-screen states: `ErrorBoundary` (crater), 404 (edge of the world), server unavailable in `PrivateRoute`.
- `hooks/useFriendActions.js`, `hooks/useWorldAccess.js` — friendship and world access request mutations shared by friends, search and profile pages.
- `components/Navbar/NavTools.jsx` — search (Ctrl+K), notifications and profile menu; shared by `Navbar` and `WorldTopBar`. `CommandSearch` lists the open world's sections (`?section=<cardId>`) and «Новий світ» (`/app?new=1`). UX rule: any place or action within 3 clicks.
- `notifications/NotificationProvider.jsx` — polls `/notifications/` every `15s` (`refetchInterval: 15000`), single source of truth shared with `NotificationsPanel`.
- `feedback/FeedbackProvider.jsx` + `undo/UndoProvider.jsx` — `FeedbackProvider` wraps `UndoProvider` in `AppLayout`; undo snackbar (bottom-center) and feedback snackbar (bottom-right) do not collide.

---

## Design Philosophy

**Modern UI with subtle Minecraft character** — clean, contemporary layouts (Material 3 Expressive geometry: generous rounded surfaces `24px–32px`, pill controls, clean typography, uncluttered spacing, ultrawide-aware containers) paired with unmistakable Minecraft identity conveyed through **color palettes, fonts, and restrained UI motifs** rather than heavy skeuomorphic textures:
- **Color & Biome Identity**: World pages use 9 curated biome color palettes (`themes.js`), while dedicated thematic surfaces (such as the full-bleed Wiki section at the bottom of `WorldDetail`) can use their own fixed Minecraft-inspired solid palette (e.g., Book & Quill parchment `#FFFAEE` + warm sepia ink `#7B583D`) independent of the world theme.
- **Typography**: `Inter` is the main interface font. `'Minecraft Ten'` is a rare accent: world titles, profile names, the main headline of a page. `'Minecraft 1.1'` is for card and section headings only (plus thematic surfaces like Wiki). Keep `line-height` at 1.45 for multi-line `'Minecraft Ten'`, otherwise Й/Ї collide with the line above.
- **Avoid heavy pixel-art chrome**: Prefer solid surfaces, rounded corners, dotted dividers, and subtle pixel icons over literal raster game frames, wood/stone backgrounds, or skeuomorphic borders that add visual noise or clash with modern layouts.

---

## Key Conventions

1. **No OWNER membership row**: Owner is derived from `world.owner_id`.
2. **Permission gating**: `userRole === 'owner'` for world settings/cover/theme/role edits; `canEdit = userRole && userRole !== 'viewer'` for content CRUD.
3. **React Query v5 syntax**: Always use `queryKeys.*` from `shared/api/queryKeys.js` and object form `{ queryKey: ... }` for `invalidateQueries` / `cancelQueries`.
4. **Ukrainian UI**: All user-facing labels, validation errors, and feedback messages are in Ukrainian.
5. **Local dates**: Always use `shared/utils/dates.js` (`todayLocal`, `toLocalISODate`, `isOverdueDate`, `formatLocalDate`) instead of UTC `toISOString().slice(0, 10)`.
6. **Undo & Feedback**: Deletions go through `UndoProvider` with explicit 3-form Ukrainian `nouns`.
