# Colab Whiteboard

Colab Whiteboard is a collaborative whiteboard application with a React frontend and a local Node.js API. Create and share boards, draw with canvas tools, and collaborate with other users in real time.

## Requirements

- Node.js 20 or newer
- Corepack, included with Node.js, to run the pnpm version pinned by this project (`pnpm@9.15.4`)

This is a JavaScript workspace, so dependency requirements are declared in the root and app-level `package.json` files and locked in `pnpm-lock.yaml`; it does not use a `requirements.txt`.

## Getting started

From the repository root, install dependencies and start both apps:

```bash
corepack pnpm install
corepack pnpm dev
```

Open the frontend at [http://localhost:3000](http://localhost:3000). The API runs at [http://localhost:4000](http://localhost:4000), and Vite proxies `/api` requests to it.

To run either app separately:

```bash
corepack pnpm frontend:start
corepack pnpm backend:dev
```

The backend uses `PORT` if set; otherwise it listens on port `4000`. To point the frontend at a different API, set `VITE_API_URL` in the frontend environment.

## Available scripts

| Command | Description |
| --- | --- |
| `corepack pnpm dev` | Start the frontend and backend in development mode |
| `corepack pnpm frontend:start` | Start the Vite development server |
| `corepack pnpm frontend:build` | Build the frontend for production |
| `corepack pnpm backend:dev` | Start the backend with Node.js watch mode |
| `corepack pnpm backend:start` | Start the backend without watch mode |

The frontend test script is currently a placeholder; no frontend test runner is configured.

## Project structure

```text
.
├── backend/       Express API and WebSocket collaboration service
├── frontend/      React and Vite application
├── package.json   Workspace scripts and tooling
└── pnpm-lock.yaml Locked workspace dependencies
```

The backend provides health, authentication, board, sharing, and AI mock endpoints, plus a WebSocket endpoint at `/collaboration`. It stores local development data in `backend/data/` as JSON files. This file-backed mock service is intended for local development, not production use.
