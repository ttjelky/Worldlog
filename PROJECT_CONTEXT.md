# WorldLog — Повний контекст проєкту для AI-асистентів

## Загальний опис

**WorldLog** — це веб-додаток для колективного ведення нотаток про Minecraft-світи (або будь-які RPG-світи). Команди гравців документують світи: гравців, локації, завдання, історію (поділену на розділи/епохи), нотатки, проєкти, ідеї, вікі-сторінки та зв'язки між елементами — все в тематичних, рольово-обмежених робочих просторах.

**Автор:** Oleksii Bezklynskyi
**Ліцензія:** MIT
**UI мова:** українська
**Репозиторій:** https://github.com/ttjelky/Worldlog

---

## Стек технологій

### Backend
- **Python 3.12** + **Django 6.1** + **Django REST Framework 3.18**
- **SimpleJWT 5.5** — JWT-аутентифікація (access 30 хв, refresh 7d, rotation + blacklist)
- **Pillow 13** — обробка зображень
- **django-cors-headers 4.9** — CORS
- **cloudinary** + **django-cloudinary-storage** (опціонально) — зберігання зображень у Cloudinary через `CLOUDINARY_URL`
- **psycopg 3.3** + **dj-database-url** — PostgreSQL для продакшену
- **gunicorn 26.1** — WSGI-сервер

### Frontend
- **React 19.2** + **React Router v7.18**
- **MUI v6.5** (Material UI) — бібліотека компонентів
- **TanStack React Query 5.10** — кешування та управління станом сервера
- **Axios 1.19** — HTTP-клієнт
- **d3-force** — силова симуляція для інтерактивного графа зв'язків (`WikiGraph.jsx`)
- **Vite 8.2** — збірка (dev proxy `/api` та `/media`)
- **Vitest 5** + **Testing Library** + **ESLint 10** — тестування та лінтинг
- **CSS Modules** — стилізація компонентів

### База даних
- **SQLite** (розробка) / **PostgreSQL 16** (продакшен)

---

## Структура репозиторію

```
Worldlog/
├── .github/workflows/ci.yml     # CI для backend (Python 3.12) та frontend (Node 22)
├── backend/
│   ├── api/                     # Модульний Django-додаток
│   │   ├── models/              # world.py, content.py, social.py
│   │   ├── serializers/         # common.py, auth.py, world.py, content.py, social.py
│   │   ├── views/               # mixins.py, auth.py, world.py, content.py, social.py
│   │   ├── services/            # wiki_graph.py
│   │   ├── tests/               # base.py, test_auth.py, test_worlds_permissions.py, test_content.py, test_relationships_wiki.py, test_social_notifications.py, test_map.py
│   │   ├── signals.py           # post_delete очищення осиротілих Relationship і медіафайлів
│   │   ├── permissions.py       # 4 класи дозволів + get_user_role
│   │   ├── urls.py              # Router + path-URL
│   │   ├── admin.py             # Реєстрація моделей в Django Admin
│   │   └── apps.py
│   ├── config/
│   │   ├── settings.py          # Завантаження .env, прод-налаштування HTTPS/CORS/Cloudinary
│   │   ├── urls.py
│   │   ├── wsgi.py
│   │   └── asgi.py
│   ├── manage.py
│   ├── Dockerfile               # Python 3.12-slim + non-root appuser + gunicorn
│   └── requirements.txt
├── frontend/
│   └── src/
│       ├── api.js               # Axios-інстанс, JWT-менеджмент, refresh
│       ├── auth.jsx             # AuthProvider (хук useAuth — в authContext.js)
│       ├── App.jsx              # Роутинг + PrivateRoute + AppLayout
│       ├── main.jsx             # Точка входу (BrowserRouter поза AuthProvider)
│       ├── theme.js             # Глобальна MUI-тема
│       ├── features/
│       │   ├── auth/            # Auth.jsx (Login + Register)
│       │   ├── dashboard/       # Dashboard + HomeWorldSection, HomeInvitesSection, HomeFriendsSection, HomeStats
│       │   ├── myworlds/        # Список світів із фільтрами/сортуванням
│       │   ├── world/           # WorldDetail + useWorldLayout, InfoCard, CoverImageCard, WorldEditDialog, ThemeDialog, WorldTopBar + 14 секцій
│       │   ├── friends/         # Друзі + запити + пошук
│       │   ├── search/          # Глобальний пошук світів і користувачів
│       │   ├── profile/         # Профіль користувача (+ #account налаштування)
│       │   └── landing/         # Лендінг-сторінка
│       └── shared/
│           ├── api/             # queryKeys.js — єдина фабрика ключів React Query v5
│           ├── hooks/           # useDebouncedValue.js, useFlipList.js
│           ├── utils/           # dates.js, plural.js, friendship.js, modalStack.js, navigation.js
│           ├── components/      # Navbar, NotificationsPanel, UserAvatar, WorldCard, ThemeSelector, ErrorBoundary
│           ├── notifications/   # NotificationProvider, ToastNotification
│           ├── feedback/        # FeedbackProvider
│           ├── undo/            # UndoProvider, UndoSnackbar, constants
│           └── styles/          # Глобальні CSS
├── render.yaml                  # Render.com деплой
├── docker-compose.yml           # Локальна Docker-розробка (named volume pgdata)
└── README.md
```

---

## Моделі (`backend/api/models/`)

### World (`world.py`)
| Поле | Тип | Опис |
|------|-----|------|
| `owner` | FK → User | Власник світу |
| `name` | CharField(200) | Назва |
| `description` | TextField | Опис |
| `seed` | CharField(200) | Сід світу |
| `start_date` | DateField | Дата початку |
| `game_version` | CharField(50) | Версія гри |
| `server_address` | CharField(200) | Адреса сервера |
| `cover_image` | ImageField | Обкладинка |
| `is_public` | BooleanField | Публічний чи приватний |
| `theme` | TextChoices (9 тем) | `sulfur_caves`, `amethyst`, `trial_palace`, `dappled_forest`, `cherry_grove`, `skies`, `desert`, `warm_ocean`, `pale_garden` |
| `created_at` / `updated_at` | DateTimeField | Авто-часові мітки |

### Контентні моделі (`content.py`)
- **Player**: `world`, `nickname`, `role_note`, `status` (`alive`/`dead`/`missing`), `avatar`
- **Location**: `world`, `name`, `description`, `x`, `y`, `z`, `category` (9 категорій), `dimension` (`overworld`/`nether`/`end`)
- **LocationScreenshot**: `location`, `image`, `created_at` (`ordering = ['-created_at', '-id']`). До **8 скріншотів** на локацію (міні-галерея).
- **MapShape**: `world`, `kind` (`road`/`area`), `name`, `dimension`, `color`, `points` (JSON `[[x, z], …]`) — дороги й землі на мапі світу.
- **MapImage**: `world`, `dimension`, `image`, `x`, `z`, `width` — картинка під мапою, одна на вимір.
- **Project**: `world`, `title`, `description`, `due_date`, `created_at`. Поле `status` видалено в міграції `0026` — статус обчислюється динамічно (`draft`/`planning`/`in_progress`/`completed`) за `todos_count` / `todos_done`.
- **TodoItem**: `world`, `project` (nullable), `title`, `description`, `is_done`, `priority` (`low`/`medium`/`high`/`urgent`), `due_date`, `order`. Індекси: `(world, project, order)`, `(world, due_date)`.
- **Epoch**: `world`, `name`, `description`, `start_date`, `end_date` (`is_active` = `end_date is None`).
- **HistoryEvent**: `world`, `epoch` (nullable), `title`, `description`, `date`, `event_type` (`battle`/`building`/`death`/`boss`/`discovery`/`achievement`/`other`), `game_day`, `is_important`, `coord_x`/`coord_y`/`coord_z`, `dimension`, `image`, `participants`. Індекси: `(world, date)`, `(world, epoch)`.
- **Note**: `world`, `title`, `content`, `tags`, `is_pinned`, `color`.
- **Idea** + **IdeaVote**: `world`, `title`, `content`, `status` (`open`/`accepted`/`rejected`), `votes`. Атомарна конвертація `POST /ideas/:id/convert/` створює `Project` і переносить усі `Relationship`.
- **WikiPage**: `world`, `title` (unique per world), `page_type` (9 типів), `emoji`, `infobox` (JSONField), `tags`, `world_date`, `world_date_order`, `content` (підтримує `[[Назва]]` та `[[Назва|Аліас]]`).
- **Relationship**: `world`, `source_type`, `source_id`, `target_type`, `target_id`, `label`. Осиротілі зв'язки та медіафайли видаляються автоматично через `post_delete` сигнали (`backend/api/signals.py`).

### Соціальні моделі (`social.py`)
- **Membership**: `world`, `user`, `role` (`owner`/`editor`/`viewer`), `status` (`pending`/`active`). Власник **не зберігається** як Membership — визначається за `world.owner_id`.
- **WorldAccessRequest**: `world`, `requester`, `status` (`pending`/`accepted`/`rejected`). Дозволено лише для публічних світів (на приватні повертається 404).
- **Friendship**: `user_a`, `user_b`, `sender`, `status` (`pending`/`accepted`/`blocked`). `CheckConstraint` на рівні БД гарантують `user_a_id < user_b_id` та заборону дружби із самим собою.
- **UserProfile**: `user` (OneToOne), `display_name`, `bio`, `avatar`, `cover`.
- **Notification**: `user`, `notification_type` (`friend_request`/`friend_accepted`/`world_access_request`/`world_access_accepted`/`world_access_rejected`), `from_user`, `access_request`, `message`, `is_read`. Серіалізатор також повертає `world_id` та `access_request_status`.

---

## Frontend

### Роутинг (`App.jsx`)
| Шлях | Компонент | Примітки |
|------|-----------|---------|
| `/` | Landing | Публічний |
| `/login` | Login | Публічний (повертає на `location.state?.from`) |
| `/register` | Register | Публічний |
| `/app` | AppLayout → Dashboard | Приватний |
| `/app/worlds` | AppLayout → MyWorlds | Приватний |
| `/app/worlds/:worldId` | AppLayout → WorldDetailRoute (`key={worldId}`) | Приватний |
| `/app/friends` | AppLayout → FriendsPage | Приватний |
| `/app/search` | AppLayout → SearchPage | Приватний |
| `/app/profile` | AppLayout → ProfilePage | Власний профіль (`#account` — налаштування) |
| `/app/profile/:username` | AppLayout → ProfilePage | Чужий профіль |
| `*` | NotFoundPage | 404 |

> Окремої сторінки `/app/notifications` немає — сповіщення відкриваються у висувній панелі `NotificationsPanel` з `Navbar` та приходять як live-тости `ToastNotification` (`NotificationProvider` опитує `/notifications/` кожні **15 секунд**).

### WorldDetail (`frontend/src/features/world/`)
Декомпозований на `WorldDetail.jsx`, `useWorldLayout.js`, `WorldTopBar.jsx`, `InfoCard.jsx`, `CoverImageCard.jsx`, `WorldEditDialog.jsx`, `ThemeDialog.jsx`.
13 карток: `info` (включає список доступу `WorldAccessList`), `cover`, `players`, `locations`, `todos`, `history`, `notes`, `projects`, `planner`, `ideas`, `wiki`, `progress`, `relationships` (`WikiGraph`).
9 тем у `themes.js`: `sulfur_caves`, `amethyst`, `trial_palace`, `dappled_forest`, `cherry_grove`, `skies`, `desert`, `warm_ocean`, `pale_garden`.

---

## Ключові конвенції

1. **Власник світу не має Membership-рядка** (`world.owner_id`). Кнопки «Світ», «Тема» та редагування обкладинки доступні лише `userRole === 'owner'`.
2. **Гейтинг контенту:** `canEdit = userRole && userRole !== 'viewer'` + серверний `RelatedViewSetMixin`.
3. **React Query v5:** Усі ключі живуть у `shared/api/queryKeys.js`; ESLint забороняє передавати масиви напряму в `invalidateQueries` / `cancelQueries`.
4. **Локальні дати:** Використовуйте `shared/utils/dates.js` замість UTC `toISOString()`.
5. **Оверлеї та Escape:** Спільний стек `shared/utils/modalStack.js` керує блокуванням скролу й закриттям верхньої модалки по `Escape`.
6. **UI мова:** Увесь інтерфейс і повідомлення про помилки — українською мовою.
