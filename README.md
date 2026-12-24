<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="screenshots/logo-white.png" />
  <img src="frontend/public/worldlog-logo.png" width="200" alt="" />
</picture>

# WorldLog

**The chronicle of your Minecraft world.**

A shared journal for a game world: places with coordinates, tasks and projects, a timeline split into eras, an interactive map, a linked wiki and a relationship graph. Your team remembers what happened, where and when.

[![CI](https://github.com/ttjelky/Worldlog/actions/workflows/ci.yml/badge.svg)](https://github.com/ttjelky/Worldlog/actions/workflows/ci.yml)
![Django](https://img.shields.io/badge/Django-6-092E20?style=flat&logo=django&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?style=flat&logo=react&logoColor=black)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=flat&logo=vite&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?style=flat&logo=postgresql&logoColor=white)
![License](https://img.shields.io/badge/license-MIT-black?style=flat)

[Case study](https://ttjelky.github.io/portfolio/en/work/worldlog/) · [Features](#features) · [Getting started](#getting-started) · [Architecture](AGENTS.md)

<img src="screenshots/landing.jpg" width="100%" alt="WorldLog landing page with a biome picker" />

</div>

## Why

Big servers live for months, and a world's history gets lost in chats and screenshots. Where was that portal? Who blew up the warehouse? WorldLog keeps the answers in one place, and the whole team writes them down together. It runs in the browser, needs no mods or plugins, and has a Ukrainian interface.

## Features

<img src="screenshots/world.jpg" width="100%" alt="World page: header with cover, locations and tasks" />

**One page for the whole world.** Cards you can rearrange, resize and hide. A new task, note or event is typed straight into the list, and everything saves by itself.

- **Locations** with X/Y/Z coordinates, categories and photo galleries. Paste the F3+C text from the game and the coordinates fill in.
- **Tasks and projects** with priorities, deadlines and progress, plus a planner calendar.
- **History**: events with a date, in-game day, place and participants, grouped into eras.
- **Characters**: players and NPCs with roles, factions and status.
- **Notes and ideas**, with voting; an accepted idea turns into a project.

| World map | Relationship graph |
|:-:|:-:|
| <img src="screenshots/map.jpg" alt="World map with roads, territories and biome-like zones" /> | <img src="screenshots/graph.jpg" alt="Interactive graph of linked wiki pages, places, people and events" /> |
| Every dimension, roads and territories, a ruler with travel times, Nether portal links and your own background picture | How wiki pages, places, people and events are connected, drawn with d3-force |

<img src="screenshots/wiki.jpg" width="100%" alt="Wiki shown as a parchment book with a table of contents" />

**A wiki that looks like a book.** Pages for characters, factions, wars and items, with infoboxes and `[[links]]` between them.

| Your worlds | On the phone |
|:-:|:-:|
| <img src="screenshots/worlds.jpg" alt="Last opened world with upcoming tasks, other worlds below" /> | <img src="screenshots/phone.jpg" alt="World page, cards and wiki on a phone" /> |

**Made for a team**

- Owner, editor and viewer roles, invitations and access requests
- Public and private worlds, friends, profiles and notifications
- Quick search with <kbd>Ctrl</kbd> + <kbd>K</kbd> and undo for deletions

**Eight biome themes.** Cherry Grove, Amethyst, Pale Garden, Sulfur Caves and four more recolour the whole world page. Text contrast is checked by tests in every theme.

## Tech stack

| Layer | Technology |
|---|---|
| Backend | Python 3.12, Django 6, Django REST Framework, SimpleJWT, Pillow |
| Frontend | React 19, React Router 7, MUI 6, TanStack Query 5, Axios, d3-force, Vite 8, CSS Modules |
| Database | PostgreSQL in production, SQLite locally |
| Images | Cloudinary (optional) |
| Quality | 300 automated tests, ESLint, Prettier, GitHub Actions |
| Deploy | Render (API + Postgres), Vercel (frontend), Docker |

**Worth a look in the code**

- [`shared/designRules`](frontend/src/shared/designRules) turns the design system into tests: a hardcoded theme colour, a button border or a wrong font fails CI with the file and line.
- [`WorldMap/mapModel.js`](frontend/src/features/world/components/WorldMap/mapModel.js) keeps the map geometry pure and tested, apart from gestures and rendering.
- [`api/permissions.py`](backend/api/permissions.py) checks the world and the role on every request.

## Getting started

Requirements: Python 3.12+, Node.js 20+.

### Backend

```bash
cd backend
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
python manage.py migrate
python manage.py runserver       # API: http://localhost:8000/api/
```

### Frontend

```bash
cd frontend
npm install
npm run dev                      # http://localhost:5173 — Vite proxies /api to :8000
```

### Docker (backend + Postgres)

```bash
docker compose up --build
```

### Tests

```bash
cd backend && python manage.py test
cd frontend && npm test
```

## Deployment

- **Backend + PostgreSQL** — [Render](https://render.com) with `render.yaml` or the Dockerfile in `backend/`. Required variables: `DJANGO_SECRET_KEY`, `DATABASE_URL`, `DJANGO_ALLOWED_HOSTS`, `CORS_ALLOWED_ORIGINS` (your frontend URL).
- **Frontend** — [Vercel](https://vercel.com) from `frontend/` (`npm run build`). Set `VITE_API_URL` to your API URL.
- **Images** — free hosting file systems are ephemeral, so set `CLOUDINARY_URL` (or the separate Cloudinary variables).

Examples: `backend/.env.example` and `frontend/.env.example`.

## API overview

Auth: `Authorization: Bearer <access>`.

| Method | Path | Description |
| --- | --- | --- |
| POST | `/api/auth/register/` | Register |
| POST | `/api/auth/token/` · `/api/auth/token/refresh/` | Get / refresh a JWT |
| GET/POST | `/api/worlds/` | List / create worlds |
| GET/PATCH/DELETE | `/api/worlds/:id/` | World details |
| GET | `/api/worlds/search/` | Search public worlds |
| CRUD | `/api/worlds/:id/{players,locations,todos,history,epochs,notes,projects,ideas,wiki,relationships,map-shapes,map-images}/` | World sections |
| POST | `/api/worlds/:id/locations/:loc/screenshots/` | Upload a location screenshot |
| CRUD | `/api/worlds/:id/memberships/` · `/api/worlds/:id/access-requests/` | Members and access requests |
| GET/POST | `/api/friends/` and `/api/friends/send/` | Friends |
| GET | `/api/notifications/` | Notifications |

## Project structure

```
worldlog/
├── .github/workflows/ci.yml
├── backend/
│   ├── api/          # models/, serializers/, views/, services/, tests/, signals.py, permissions.py
│   └── config/       # Django settings
├── frontend/
│   └── src/
│       ├── features/ # landing, auth, worlds, world (cards, map, wiki), friends, search, profile, notfound
│       └── shared/   # api/, hooks/, utils/, components/, notifications/, feedback/, undo/, styles/
├── docker-compose.yml
├── render.yaml
└── LICENSE
```

## Team

**DiJital**

- **[Oleksii Bezklynskyi](https://github.com/ttjelky)** — idea, ~90% of the code, design, logo and visual identity
- **Serhii Deineha** ([@dergo0-0](https://github.com/dergo0-0))

Questions and ideas are welcome in [GitHub Issues](https://github.com/ttjelky/Worldlog/issues).

## License

The code is released under the MIT license, see [LICENSE](LICENSE).

WorldLog is an unofficial fan project, not affiliated with Mojang or Microsoft. The cover illustrations in `frontend/public/world-covers` and `frontend/public/location-covers` belong to their respective owners and are not covered by the MIT license.
