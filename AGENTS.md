# WorldLog — Architecture Reference

Full architecture documentation for AI assistants working on this codebase.

---

## Project Overview

**WorldLog** is a collaborative Minecraft-inspired RPG world logging web app. Teams use it to document worlds: players, locations, todos, history (grouped by epochs), notes, projects, ideas, wiki pages, planner tasks, progress tracking, and relationships — all within themed, role-gated workspaces.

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
│   │   ├── services/         # wiki_graph.py
│   │   ├── tests/            # base.py, test_auth.py, test_worlds_permissions.py, test_content.py, test_relationships_wiki.py, test_social_notifications.py, test_map.py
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
│           ├── hooks/        # useDebouncedValue.js, useListMotion.js
│           ├── utils/        # dates.js, plural.js, friendship.js, modalStack.js, lastWorld.js
│           ├── ui/           # AppPage, Section, SearchField, PersonCard, palettes.js, controls.module.css
│           ├── components/   # Navbar, Logo, CommandSearch, UserAvatar, NotificationsPanel, WorldCard, ThemeSelector, StatusScreen, ErrorBoundary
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
| `World` | owner (FK User), name, description, seed, start_date, game_version, server_address, cover_image, is_public, theme (TextChoices), created_at, updated_at | Ordering: `-created_at`. 8 Theme choices: `sulfur_caves`, `amethyst`, `trial_palace`, `dappled_forest`, `cherry_grove`, `skies`, `desert`, `pale_garden` |
| `Player` | world (FK World), nickname, role_note, status (alive/dead/missing), avatar, created_at | Ordering: `nickname` |
| `Location` | world (FK World), name, description, x, y, z, dimension (overworld/nether/end), category (TextChoices), created_at | Category: farm/mine/town/base/structure/biome/build/poi/other |
| `LocationScreenshot` | location (FK Location), image, created_at | Ordering: `['-created_at', '-id']`. Up to 8 screenshots per location (gallery) |
| `MapShape` | world (FK World), kind (road/area), name, dimension, color, points (JSON `[[x, z], …]`), created_at | Roads and territories drawn on the world map |
| `MapImage` | world (FK World), dimension, image, x, z, width | Picture under the map; one per `(world, dimension)`. `x`/`z` is its north-west corner, `width` is in blocks |
| `Project` | world (FK World), title, description, due_date, created_at | No `status` DB column (removed in migration `0026`) — status is derived dynamically (`draft`/`planning`/`in_progress`/`completed`) from `todos_count` / `todos_done`. Has `progress` property |
| `TodoItem` | world (FK World), project (FK Project, nullable), title, description, is_done, priority (TextChoices), due_date, order, created_at | Priority: low/medium/high/urgent. Indexed on `(world, project, order)` and `(world, due_date)` |
| `Epoch` | world (FK World), name, description, start_date, end_date, created_at | `is_active` property (`end_date is None`). `POST /:id/close/` closes current epoch and creates next |
| `HistoryEvent` | world (FK World), epoch (FK Epoch, nullable), title, description, date, event_type (TextChoices), game_day, is_important, coord_x, coord_y, coord_z, dimension, image, participants, created_at | `event_type`: battle/building/death/boss/discovery/achievement/other. Ordered by `['date', 'created_at']`. Indexed on `(world, date)` and `(world, epoch)` |
| `Note` | world (FK World), title, content, tags, is_pinned, color, created_at | Tags is comma-separated CharField |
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
- `/map-shapes/`, `/map-images/` (roads, territories and background pictures of the world map)
- `/todos/` (+ `POST /todos/reorder/`), `/projects/`, `/history/`, `/epochs/` (+ `POST /epochs/:id/close/`)
- `/notes/`, `/ideas/` (+ `vote/`, `unvote/`, `convert/`)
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
- 13 cards (`info`, `cover`, `players`, `locations`, `todos`, `history`, `notes`, `projects`, `planner`, `ideas`, `wiki`, `progress`, `relationships`).
- 8 biome themes (`themes.js`): `sulfur_caves`, `amethyst`, `trial_palace`, `dappled_forest`, `cherry_grove`, `skies`, `desert`, `pale_garden`.
- The header (`InfoCard`) stays minimal: name, description, and one row of equal pills (world day, team, todos done, «Про світ») without icons. Other counters live on the cards. Seed, version, server, start date, owner and visibility live in the «Про світ» popover (`WorldAbout.jsx`); do not bring them back as chips.
- Owner-only controls: «Світ», «Тема», cover image edit/delete (`userRole === 'owner'`).
- Editor+ controls: content CRUD (`canEdit = userRole && userRole !== 'viewer'`).

### Cards, windows and forms (`features/world/components/shared/`)
Every section opens, adds and edits the same way. Reuse these parts instead of writing new dialogs:
- `ExpandableCard` — card on the board plus its window. `size="section"` is the large window of a whole section (one click, no fullscreen step), `size="item"` fits its content. `ItemWindow` is a window without a board card. A window always closes with ×, Esc or a click outside; `useUnsavedGuard(dirty)` makes it ask before losing text, `guard(action)` protects any other navigation.
- `WindowHead` — wraps the section header, and filters. On the board it renders nothing extra; in the window it floats over the content without a background strip and publishes its height as `--head-h`, which the list uses as top padding. Do not add header or footer bars with a background: `ItemFooter` / form buttons also float (opaque `--card-float`, no shadows, the same tone as the window's ×).
- `useItemPanel()` + `ItemsView` — what is open now (`{ empty }` and `renderEditor` are only for locations, the one section with a creation form). A click on any row opens the item, todos included: only the checkbox completes a todo. On the board an item opens in `ItemWindow`; in the section window `SplitView` shows the list on the left and the item on the right (one at a time on phones). `groups` adds subheadings to the list (history chapters).
- `InlineAdd` — how new items are added to todos, history, notes, projects, ideas and players: there is no «+» in the header of these cards. It is always the first row of the list (the `composer` prop of `ItemsView`), looks like the other rows and scrolls with them. Enter or a click outside adds, Esc cancels, «Докладніше» creates the item and opens it (`onOpen={panel.openCreated}`) with the cursor in its text, so a new item is written in place like any other; there is no separate form for it. Put the created item in the list cache with `cacheCreated`. Keep at most two quick fields in it (`InlineChoice`, `InlineDate` from `InlinePicker.jsx`), everything else belongs to `FieldsPanel` of the open item. Use `SectionAddButton` («+») only where a title is not enough: locations need coordinates and wiki pages are articles.
- `InlineEdit.jsx` — an open item is edited in place: `InlineTitle` and `InlineText` look like plain text and save by themselves (`useAutosave`: after a pause, on blur and when the item closes; an empty title is never saved). Pass `onSave={canEdit && …}`: without it they are plain text. Sections save with `useInlineSave`. `InlineText markdown` (notes) shows formatted text until it is clicked. Do not add a «Редагувати» button: the other fields open in `FieldsPanel` above the footer buttons (`fields` / `fieldsLabel` of `ItemFooter`), the item itself never moves or turns into a form. The panel is the section's `*Fields.jsx` (`NoteFields`, `TodoFields`, …; `LocationEditor` with `onPatch` for locations) and saves only what changed (`useFieldAutosave`). Rows have no pencil either: a click already opens the editable item. Wiki pages keep their own editor.
- `EditorForm` — the form for what cannot be created from a title: new locations, history chapters, the team and new worlds. It has the title first, «Створити», other fields hidden behind «+ Поле» chips until needed, four at a time, so put frequent fields first (`fields: [{ id, label, filled, clear, open, render }]`). Every field can be removed again with × next to its label: `clear` empties the value and may return a function that restores it when the field is added back (`useFormState(initial).clear(patch)` does both). `open` shows an empty field from the start. Helpers: `TitleInput`, `RichField`, `ChoiceChips`. Editors keep their own form state and call `onSave(payload)`. A finished todo stays in place for a moment before it moves to «Виконані» (`useSettling`).
- `SearchInput` — the only search field inside a world (magnifier, hint «Знайти …»); other pages use `shared/ui/SearchField`.
- `FilterBar` + `FilterSelect` — search plus one «Фільтри» button (`active` = how many filters narrow the list); a single filter stays inline. Shown only in the section window.
- Keep cards quiet: a board row shows a title and at most one line of details; in an open item the type, status and date go in the `ui.kicker` line above the title, chips are only for things you can press, rare actions live in «⋯», empty blocks are not drawn. Finished todos (also inside a project) are folded under «Виконані (N)» (`ui.fold`).
- The team (`TeamWindow`) and the new world form (`WorldForm`) use the same windows and `EditorForm`. Changing a status or a role is a «⋯» action, not a row of chips. In `Налаштування світу` cards are toggled with a plain list of switches, covers are shown without captions.
- `RelationshipList` — a linked object is a row with a type icon, its name and one line «Тип · підпис»; the whole row opens it, deletion goes through undo. A location link anywhere opens the normal location window; `LocationViewer` is only the fallback for a board where the Locations card is hidden.
- Filter defaults are «Усі …» («Усі статуси»), short enough not to squeeze the search field.
- `openItem(type, id)` / `useOpenItem(types, onOpen)` (`shared/openItem.js`) — open an item that lives in another card: linked objects and project deadlines in the calendar use it. A card on the board listens; `false` means the card is hidden.
- `TodoDetails`, `TodoComposer` and `useTodoActions` are shared by the todo card and the project window, so a todo looks and works the same in both.
- `BoardRow`, `ListRow`, `RowActions` (icons on hover, «⋯» on touch), `ItemFooter` (the other-fields button, «Додати зв'язок» via `onLink`, at most one frequent action, the rest in «⋯»).
- Theme colours: every theme in `themes.js` has three levels, `pageBg` → `cardBg` → `tileBg`, plus `ink`, `cardMuted`, `cardSubtle`; `themes.test.js` checks that the levels stay apart and captions stay readable. `useBiomeVars` puts them on `body` as `--biome-*` (windows and menus are portals), `.card` maps them to `--card-*`. Never hardcode white or `#1d1a22` for a card surface or text, and do not dim text with `opacity`.
- Dialogs: `useBiomeVars` also puts `--dialog-*` and `data-theme` on `body`, so any MUI dialog with `sharedStyles.dialogPaper` follows the world theme. Dialogs opened from the wiki add `wikiDialog.module.css` (parchment, sepia ink, accent font). Never use `window.confirm`: ask in a dialog (`WikiDiscardDialog`) or in the window itself (`useUnsavedGuard`).
- In `ItemFooter` the «⋯» stands right next to the other buttons, so it is not mistaken for the section menu in the window header. `WorldEditDialog` is the one window with a separate bottom action row, because floating buttons covered its theme and cover tiles.
- Shared styles live in `window.module.css` (imported as `ui`) and `section.module.css`; use `--card-*` variables so all 8 themes stay readable (text contrast at least 4.5).

### File conventions (keep Fast Refresh working)
- The world map lives in `features/world/components/WorldMap/` and opens from the Locations window (`section.open({ map: { focusId } })`). Pure maths is in `mapModel.js` (tested), gestures in `useMapGestures.js` (elements are found by `data-hit`), layers and colours in `mapMeta.js`.
- A `.jsx` file exports **only components**. Constants, helpers and form defaults live next to it in `*Meta.js` / `*Form.js` (e.g. `playerMeta.js`, `noteMeta.js`, `todoMeta.js`, `locationMeta.js`, `wikiSchemas.js`).
- Contexts and their hooks live in `*Context.js`: `authContext.js`, `undoContext.js`, `feedbackContext.js`, `notificationContext.js`, `expandableCardContext.js`, `locationViewerContext.js`. Providers stay in the matching `.jsx`.
- A `XSection.jsx` holds data fetching and state; rows, editors, details, filters and dialogs are separate files in the same folder, stateful logic goes to `use*.js` hooks (e.g. `useTodoCardHeight.js`, `usePendingPhotos.js`, `useHistoryMutations.js`).
- ESLint runs with zero warnings and `src` is Prettier-formatted: run `npm run lint` and `npm run format` before committing.

### Shared Layer (`frontend/src/shared/`)
- `api/queryKeys.js` — centralized React Query v5 key factory (enforced alongside ESLint rule forbidding array args to `invalidateQueries`/`cancelQueries`).
- `hooks/useExit.js` — keeps a closing overlay on screen for a moment so it can fade out (`mounted`, `closing`); used by `CommandSearch` and `NotificationsPanel`. `utils/motion.js` `scrollBehavior()` — use it instead of `behavior: 'smooth'`.
- `hooks/useDebouncedValue.js`, `hooks/useListMotion.js` — reusable debounce and list animation hooks. `useListMotion(rootRef)` brings freshly loaded rows in one after another, fades items in and out and slides the rest to their places: give the root `position: relative` and every item a stable `data-motion-id`. `ItemsView` and `SplitView` already use it.
- `ui/PasswordField.jsx` — every password input (login, sign-up, account dialogs), with the show/hide button.
- `utils/dates.js`, `utils/plural.js`, `utils/friendship.js`, `utils/modalStack.js`, `utils/recoverChunks.js` (one-time reload when a lazy page chunk fails to load), `utils/lastWorld.js` (last opened world per user in `localStorage`, written by `WorldDetail`, read by `WorldsPage`).
- `ui/` — page shell for everything except world/landing/auth pages: `<AppPage vars hero>` (cover heroes use `PageHero`) with `paletteVars('ocean' | 'moss' | 'map')` or `themeVars(theme)`; components read only `--page-*` variables. Buttons come from `controls.module.css` (`primary`, `quiet`, `icon`). People are shown with `PersonCard`; a user without an avatar gets the first letter on a colour from `UserAvatar/avatarColor.js` (no stock photos).
- Search and profiles have a cover like every other page (`PageHero`, `DEFAULT_COVER` until a player adds their own). Empty texts invite to add something only when `canEdit`.
- Error screens (`components/StatusScreen`) look like login and sign-up: text on the biome colour, a cover on the right (on top on phones). `look`: `crash` (`ErrorBoundary`), `lost` (404), `offline` (server unavailable in `PrivateRoute`).
- Landing (`features/landing`) looks like a world page: cover fading into the biome colour, page → card → tile levels, clickable demo cards and the parchment wiki. `BiomePicker` recolours the whole page (`landingThemes.js` pairs every biome with a cover). Login and sign-up (`AuthShell`) are a full-screen world header with the form on a card.
- `hooks/useFriendActions.js`, `hooks/useWorldAccess.js` — friendship and world access request mutations shared by friends, search and profile pages.
- `components/Navbar/NavTools.jsx` — search (Ctrl+K), notifications and profile menu; shared by `Navbar` and `WorldTopBar`. `CommandSearch` lists the open world's sections (`?section=<cardId>`) and «Новий світ» (`/app?new=1`). UX rule: any place or action within 3 clicks.
- `notifications/NotificationProvider.jsx` — polls `/notifications/` every `15s` (`refetchInterval: 15000`), single source of truth shared with `NotificationsPanel`.
- `feedback/FeedbackProvider.jsx` + `undo/UndoProvider.jsx` — `FeedbackProvider` wraps `UndoProvider` in `AppLayout`; undo snackbar (bottom-center) and feedback snackbar (bottom-right) do not collide.

---

## Design Philosophy

**Modern UI with subtle Minecraft character** — clean, contemporary layouts (Material 3 Expressive geometry: generous rounded surfaces `24px–32px`, pill controls, clean typography, uncluttered spacing, ultrawide-aware containers) paired with unmistakable Minecraft identity conveyed through **color palettes, fonts, and restrained UI motifs** rather than heavy skeuomorphic textures:
- **Color & Biome Identity**: World pages use 8 curated biome color palettes (`themes.js`), while dedicated thematic surfaces (such as the full-bleed Wiki section at the bottom of `WorldDetail`) can use their own fixed Minecraft-inspired solid palette (e.g., Book & Quill parchment `#FFFAEE` + warm sepia ink `#7B583D`) independent of the world theme.
- **Typography**: `Inter` is the main interface font. `'Minecraft Ten'` (`--font-display`) is used **only** for the world title in the `WorldDetail` header and for wiki headings (book cover, contents, page title, headings in page text). Nowhere else. `'Minecraft 1.1'` (`--font-accent`) is the accent: page headlines, profile names, world names on tiles, section, card and dialog headings, hero counters, and the wiki book text and controls. Never use it for buttons, fields, small labels or body text outside the wiki. Always reference the tokens, not the font names.
- **Logo**: the WORLD LOG wordmark (`public/worldlog-logo.png`), always through `shared/components/Logo`, which paints it in the current text colour. The favicon is its letter W. Do not redraw it.
- **Icons**: pixel icons (`shared/components/PixelIcon/icons.jsx`) are used **only** as the badge in a world card heading (`SectionHeading`). Everything else (buttons, menus, tabs, empty states of the shell) uses regular `@mui/icons-material` icons, Outlined where that variant exists. No text glyphs (`✕`, `✎`, `+`, `×`) instead of icons.
- **Dialogs**: every small dialog (confirmations, short forms) is `shared/ui/AppDialog`. Do not style `Dialog` by hand. `danger` makes the main button red for deletion. Inside a world the colors come from `--dialog-*` on `body`; other pages pass `accent`.
- **Contrast**: text at least 4.5:1, icons 3:1, in all 8 themes. The accent and red as *text or icon color* are `--accent-ink` / `--danger-ink` (lighter in dark themes); `--accent` is only for fills. Controls are at least 44px tall on phones; a third footer button there keeps only its icon (`ui.compact`).
- **Buttons**: no borders or outlines (only the `:focus-visible` ring). A button is a pill, an icon button is a circle, and both always have a backing: the accent for the main action, a tonal tint for the rest, so two neighbouring buttons never differ in style. Icons grouped on one shared backing (`NavTools`, `RowActions`, graph controls) stay transparent inside it. Over a cover image all buttons use the dark glass `rgba(14, 18, 26, 0.5)`. Buttons have no shadows, floating ones included. «Скасувати» uses the same tonal accent tint in dialogs, windows and settings. Hover changes only the background, never the position. Anything that appears after a press (filters, form fields, extra options) opens smoothly with `Collapse`, and does so at once under `prefers-reduced-motion`.
- **Cards**: content blocks lie on a surface (`--page-surface`, `--card-bg`), rows inside them on a tile (`--card-tile`).
- **Scrolling**: board cards and all windows (`role="dialog"`, rule in `global.css`) scroll without a visible scrollbar; card lists fade out under the header and at the bottom edge instead.
- **Few items**: a grid with little data must not leave empty columns. Tiles stretch over the row (`auto-fit`, `<WorldGrid fill>`), short sections stand side by side. Search results keep `auto-fill`, so tiles do not change size while typing.
- **Automatic check**: `shared/designRules/` turns the rules above into tests, so `npm test` (and CI on pull requests) fails with the file and line of a violation. It covers fonts, button borders and shadows, search fields without a magnifier, hover movement, hardcoded theme colours, pixel and filled icons, text glyphs and browser dialogs. Fix the code first; a deliberate exception needs a comment with a reason, `design-ok: <why>`, inside the CSS rule or on the line above in JSX. When a rule changes, update `designRules.js`, its example in `designRules.test.js` and this section together.
- **Avoid heavy pixel-art chrome**: Prefer solid surfaces, rounded corners, and dotted dividers over literal raster game frames, wood/stone backgrounds, or skeuomorphic borders that add visual noise or clash with modern layouts.

---

## Key Conventions

1. **No OWNER membership row**: Owner is derived from `world.owner_id`.
2. **Permission gating**: `userRole === 'owner'` for world settings/cover/theme/role edits; `canEdit = userRole && userRole !== 'viewer'` for content CRUD.
3. **React Query v5 syntax**: Always use `queryKeys.*` from `shared/api/queryKeys.js` and object form `{ queryKey: ... }` for `invalidateQueries` / `cancelQueries`.
4. **Ukrainian UI**: All user-facing labels, validation errors, and feedback messages are in Ukrainian and address the user as «ти» (also in API errors and notifications). People are shown by `display_name`, with the username only as a fallback (`owner_display_name || owner_username`, `public_name(user)` on the backend); avoid verbs in the past tense about a person, their gender is unknown.
5. **Local dates**: Always use `shared/utils/dates.js` (`todayLocal`, `toLocalISODate`, `isOverdueDate`, `formatLocalDate`) instead of UTC `toISOString().slice(0, 10)`.
6. **Undo & Feedback**: Deletions go through `UndoProvider` with explicit 3-form Ukrainian `nouns`.
