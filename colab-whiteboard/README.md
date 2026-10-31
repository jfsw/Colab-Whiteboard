# Colab Whiteboard Workspace

This repository is split into two top-level apps:

- `frontend`: React client app (existing whiteboard UI)
- `backend`: Mock API service for local development

## Folder Layout

```text
.
├── backend
│   ├── package.json
│   └── src
└── frontend
    ├── package.json
    ├── public
    └── src
```

## Initial Setup

```bash
corepack pnpm install
```

Or install apps separately:

```bash
corepack pnpm --filter colab-whiteboard install
corepack pnpm --filter colab-whiteboard-backend install
```

## Run Frontend

```bash
corepack pnpm run frontend:start
```

## Run Mock Backend

```bash
corepack pnpm run backend:dev
```

The backend exposes:

- `GET /api/health`
- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/auth/me`
- `POST /api/auth/logout`
- `GET /api/boards`
- `GET /api/boards/:id`
- `POST /api/boards`
- `WS /collaboration?boardId=<id>&token=<session-token>` for live board collaboration
