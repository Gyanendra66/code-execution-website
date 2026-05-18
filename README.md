# Code Execution Website

A small full-stack application that lets a user write Python in the browser,
execute it inside an isolated sandbox, and persist successful runs.

> Stack: **FastAPI** (Python 3.11 + SQLAlchemy 2.0 + Alembic) ·
> **PostgreSQL 16** ·
> **React 18 + Vite + TypeScript + Tailwind + Monaco** ·
> **Docker / Docker Compose**.

```
┌────────────────────────────────────────────────────────────────────────┐
│                                                                        │
│   Browser ─── React + Monaco ──▶  nginx  ──▶  FastAPI  ─┐              │
│                                                         │              │
│                                                         │ docker.sock  │
│                                                         ▼              │
│                              ┌─────────────────────────────────────┐   │
│                              │  cew-executor:latest                │   │
│                              │   • python 3.11 + pandas + scipy    │   │
│                              │   • network: none                   │   │
│                              │   • read-only FS, tmpfs /tmp        │   │
│                              │   • mem/cpu/pid caps, cap-drop ALL  │   │
│                              │   • user 65534, no-new-privileges   │   │
│                              └─────────────────────────────────────┘   │
│                                          │                             │
│                                          │ stdout / stderr             │
│                                          ▼                             │
│                                       FastAPI ──▶  Postgres            │
│                                                                        │
└────────────────────────────────────────────────────────────────────────┘
```

---

## Contents

- [Quick start](#quick-start)
- [Architecture](#architecture)
- [Security & threat model](#security--threat-model)
- [API reference](#api-reference)
- [Configuration](#configuration)
- [Development without Docker](#development-without-docker)
- [Testing](#testing)
- [Trade-offs](#trade-offs)
- [Future work](#future-work)
- [License](#license)

---

## Quick start

You need: **Docker 24+** and **Docker Compose v2** on a Linux/macOS host
(Windows works via WSL2). About 1.5 GB of free disk for images.

```bash
git clone <this-repo>
cd code-execution-website
cp .env.example .env       # optional — defaults work
docker compose up --build
```

After ~2 minutes the first time (image builds + numpy/pandas/scipy install):

| URL                              | What it serves                                 |
| -------------------------------- | ---------------------------------------------- |
| http://localhost:3000            | The web UI                                     |
| http://localhost:8000/api/docs   | OpenAPI / Swagger docs for the backend         |
| http://localhost:8000/api/health | JSON health (db + executor image readiness)    |

Useful Make targets — see `make help`:

```bash
make up        # start the full stack in the background
make logs      # tail logs from all services
make test      # run backend pytest + frontend vitest
make wipe      # stop and delete all volumes (purges submissions + image)
```

---

## Architecture

### Repository layout

```
.
├── backend/                 FastAPI + SQLAlchemy + Alembic
│   ├── app/
│   │   ├── core/            settings, logging, errors, rate limit
│   │   ├── db/              async engine + session
│   │   ├── models/          ORM (Submission)
│   │   ├── schemas/         Pydantic DTOs
│   │   ├── services/
│   │   │   ├── executor.py  ◀── the security-critical sandbox
│   │   │   └── submissions.py
│   │   └── api/routes/      execute, submit, submissions, health
│   ├── alembic/             single migration: create submissions table
│   ├── tests/               pytest, no real Docker needed (stub executor)
│   └── Dockerfile
├── docker/executor/         the sandbox image (python:3.11-slim + pandas/scipy)
├── frontend/                React 18 + Vite + TS + Tailwind + Monaco
│   ├── src/
│   │   ├── api/             axios client
│   │   ├── hooks/           TanStack Query
│   │   ├── components/
│   │   │   ├── canvas/      ParticleField, Lissajous, GridBackdrop (canvas/SVG)
│   │   │   └── …
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── nginx.conf           SPA + /api → backend proxy
│   └── Dockerfile           multi-stage: node build → nginx serve
└── docker-compose.yml       db · executor-image · backend · frontend
```

### Request flow — `/api/submit`

```
POST /api/submit
   ├─ Pydantic validates body  (forbid extra fields, ≤ 64 KB)
   ├─ slowapi rate limit       (default 30 req/min/IP)
   ├─ executor.run(source_code) ────────┐
   │     • writes /workspace/<uuid>/code.py    (named volume)
   │     • docker create + start fresh sandbox container
   │     • container.wait(timeout=10s)         (kill on timeout)
   │     • read stdout/stderr, truncate to 100 KB / stream
   │     • remove container, delete tmp dir
   │
   ├─ if status != "success"  → 422 with embedded ExecutionResult (NO insert)
   └─ else                    → INSERT submissions, return 201 SubmissionRead
```

### Frontend layout

A 3-pane layout: editor (top-left), output console (bottom-left), and a
submission history sidebar (right). On top of all that there's:

- A subtle **canvas particle field** rendered with verlet-integrated physics
  (mutual long-range attraction, short-range repulsion, gentle gravity toward
  the screen centre, and soft pointer repulsion). It pauses when the tab
  is hidden and respects `prefers-reduced-motion`.
- A **Lissajous oscillator** in the header — two coupled harmonic
  oscillators with a slowly drifting phase, so the figure morphs over time.
- A faint **engineering-paper grid** with corner register marks.

These are intentional, hand-crafted decorations rather than off-the-shelf
"AI-looking" gradients. The colour palette is desaturated throughout
(slates + one sage accent + earth-tone status colours).

---

## Security & threat model

User-submitted code is *fully untrusted*. The model assumes an
attacker is trying to exfiltrate data, escape the sandbox, or DOS the
host. The defences below are layered.

### What we enforce per execution

| Defence              | How                                                                        |
| -------------------- | -------------------------------------------------------------------------- |
| **No network**       | `--network none` — the kernel namespace has no interfaces beyond loopback. |
| **No filesystem persistence** | `--read-only` root FS + `tmpfs /tmp` (`nosuid,nodev`).            |
| **CPU cap**          | `--cpus 0.5` (configurable). Pegged loops can't starve the host.           |
| **Memory cap**       | `--memory 256m --memory-swap 256m` (no swap leak).                         |
| **Process cap**      | `--pids-limit 64` — fork-bombs cannot exhaust PIDs.                        |
| **Capability strip** | `--cap-drop ALL --security-opt no-new-privileges`.                         |
| **Non-root user**    | `--user 65534:65534` (nobody/nogroup).                                     |
| **Wall-clock timeout** | host process calls `container.wait(timeout=10)` and SIGKILLs on expiry.  |
| **Output cap**       | stdout & stderr each truncated to 100 KB before being returned.            |
| **Input cap**        | request body cap of 64 KB (Pydantic + `client_max_body_size 1m` at nginx). |
| **Rate limit**       | 30 req/min/IP on `/execute` and `/submit` (slowapi).                       |
| **Pydantic strict**  | `extra="forbid"` — only the documented fields are accepted.                |

The flag `python -I -B -u` is passed at invocation: isolated mode (ignore
`PYTHONPATH`/env), no `.pyc` writes, unbuffered I/O. The image itself runs
as **uid 65534 with `HOME=/tmp`**, so libraries that try to write cache dirs
(matplotlib, numba) end up on the ephemeral tmpfs instead of failing.

### The big trade-off: mounting `/var/run/docker.sock`

The backend talks to the host Docker daemon over a bind-mounted socket so it
can spawn fresh containers per request. **This grants the backend container
host-root-equivalent power**: anyone who compromises the backend can pivot
to the host. We accept this trade-off for the take-home demo because the
alternatives all cost significantly more setup:

| Alternative                              | Trade-off                                                                |
| ---------------------------------------- | ------------------------------------------------------------------------ |
| **Rootless Docker** in the backend image | Removes the host-root pivot. Adds complexity to the image and CI.        |
| **Sysbox / gVisor / Firecracker**        | Hardens the executor itself. Requires kernel features & runtime install. |
| **Dedicated executor host(s) + queue**   | Isolates the blast radius. Adds operational moving parts (Redis, RQ).    |
| **WASM (e.g. Pyodide)**                  | Removes Docker entirely. Limited package compatibility (no scipy ext).   |

In production I'd combine **rootless Docker** + **gVisor** as the runtime
for executor containers and never mount the host socket. For a take-home
the socket-mount keeps everything reproducible in one `compose up`.

### What we deliberately don't do

- No auth/users — submissions are global. Trivial to layer on (Auth0/Clerk
  or a session cookie + a `submitter_id` column).
- No persistent per-user editor state — autosave is `localStorage` only.
- No CSP — for a single-origin compose deployment the same-origin policy is
  sufficient; production should add a tight CSP at nginx.

---

## API reference

OpenAPI lives at `/api/docs`. Summary:

### `POST /api/execute`

Runs the code in the sandbox and returns the result. Never persists.

**Request**

```json
{ "source_code": "print('hello')" }
```

**Response** `200 OK`

```json
{
  "status": "success",
  "stdout": "hello\n",
  "stderr": "",
  "exit_code": 0,
  "execution_time_ms": 412,
  "stdout_truncated": false,
  "stderr_truncated": false
}
```

`status` is one of `"success" | "failed" | "timeout" | "error"`. `error`
means a sandbox-infrastructure problem (`/api/health` will explain).

### `POST /api/submit`

Runs the code. **Only if `status == "success"`**, persists and returns the
submission.

- `201` → `SubmissionRead` (full record incl. id and timestamps).
- `422` → `{ "message": …, "execution": ExecutionResult }`. Nothing is
  persisted.

### `GET /api/submissions?limit=20&offset=0`

```json
{
  "items": [
    {
      "id": "1c…",
      "status": "success",
      "exit_code": 0,
      "execution_time_ms": 412,
      "created_at": "2026-05-19T08:31:02Z",
      "source_preview": "print('hello')"
    }
  ],
  "total": 1,
  "limit": 20,
  "offset": 0
}
```

`limit` is clamped to `[1, 100]`.

### `GET /api/submissions/{uuid}`

Returns the full `SubmissionRead` including source, stdout, stderr.
`404` with `{"error": {"code": "not_found", …}}` for unknown IDs.

### `GET /api/health`

```json
{
  "status": "ok",
  "db": { "status": "ok" },
  "executor": { "status": "ok", "image": "cew-executor:latest" }
}
```

---

## Configuration

Everything is environment-driven via `pydantic-settings`. The
`.env.example` lists the knobs; the ones you're most likely to touch:

| Variable                  | Default | Meaning                                       |
| ------------------------- | ------- | --------------------------------------------- |
| `EXECUTION_TIMEOUT_SECONDS` | `10`  | Wall-clock cap per execution.                 |
| `EXECUTION_MEMORY_MB`     | `256`   | Per-container memory cap.                     |
| `EXECUTION_CPUS`          | `0.5`   | Per-container CPU share.                      |
| `EXECUTION_PIDS_LIMIT`    | `64`    | Per-container PID cap.                        |
| `MAX_CODE_BYTES`          | `65536` | Hard cap on accepted source length.           |
| `MAX_OUTPUT_BYTES`        | `102400`| Per-stream truncation cap.                    |
| `RATE_LIMIT_PER_MINUTE`   | `30`    | Per-IP limit on `/execute` and `/submit`.     |
| `CORS_ORIGINS`            | …       | Comma-separated allow list.                   |
| `LOG_JSON`                | `false` | If true, structured JSON logs.                |

---

## Development without Docker

You can run the frontend and backend directly for tighter feedback loops.
The sandbox still needs Docker — that's not optional.

```bash
# 1. Backend — Postgres can come from docker compose:
docker compose up -d db
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
DATABASE_URL=postgresql+asyncpg://cew:cew@localhost:5432/cew \
  alembic upgrade head
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

# 2. Frontend
cd frontend
npm install
npm run dev      # http://localhost:5173 — proxies /api to 8000

# 3. Build the sandbox image once so the backend can find it:
docker build -t cew-executor:latest ./docker/executor
```

---

## Testing

Backend (no Docker required — uses a stub executor and in-memory SQLite):

```bash
cd backend
pip install -r requirements.txt
pytest -ra
```

Or run inside the backend image:

```bash
docker compose run --rm --no-deps -e ENVIRONMENT=test backend pytest -ra
```

Frontend:

```bash
cd frontend
npm install
npm test               # vitest
npm run lint
npm run typecheck
```

The `make test` target runs both. CI (`.github/workflows/ci.yml`) does the
same on every push.

### End-to-end smoke

After `docker compose up --build`:

```bash
# Hello world
curl -sX POST localhost:8000/api/execute \
  -H 'Content-Type: application/json' \
  -d '{"source_code":"print(1+1)"}' | jq

# Network is blocked
curl -sX POST localhost:8000/api/execute \
  -H 'Content-Type: application/json' \
  -d '{"source_code":"import socket; socket.gethostbyname(\"google.com\")"}' | jq

# Infinite loop → timeout
curl -sX POST localhost:8000/api/execute \
  -H 'Content-Type: application/json' \
  -d '{"source_code":"while True: pass"}' | jq

# pandas + scipy work
curl -sX POST localhost:8000/api/execute \
  -H 'Content-Type: application/json' \
  -d '{"source_code":"import pandas as pd; from scipy.stats import describe; print(describe(pd.Series([1,2,3,4,5])))"}' | jq

# Submit and list
curl -sX POST localhost:8000/api/submit -H 'Content-Type: application/json' \
  -d '{"source_code":"print(\"ok\")"}' | jq
curl -s localhost:8000/api/submissions | jq
```

---

## Trade-offs

- **Docker socket mount** — see threat model above. Acceptable for a
  take-home; not for prod without rootless or gVisor.
- **Synchronous execution + 10 s timeout** — simpler than a queue and fine
  for interactive use. Long jobs would want Redis + RQ + websocket
  streaming.
- **Per-execution container** (~300–800 ms cold-start) over a warm pool —
  trades latency for isolation. For higher throughput, a warm-pool of
  paused executors restarted via `container.restart()` would help.
- **Postgres enum** for `status` rather than a free-text column — costs a
  migration if we ever add new states, buys type safety.
- **No auth** — explicitly out of scope. The submissions table has no
  `user_id`; adding one is the right place to start.

---

## Future work

- **WebSocket streaming** of stdout/stderr while code runs (subscribe to
  `container.logs(stream=True)`).
- **Execution queue** for long-running jobs.
- **gVisor / Firecracker runtime** for the executor.
- **Auth & multi-tenancy** (Auth0/Clerk + per-user submissions).
- **Multi-language sandboxes** — Node, Go, etc., each with their own image.
- **Observability**: Prometheus + Grafana, including a heatmap of
  execution times.
- **Replay / fork** a previous submission into the editor.

---

## License

MIT. See `LICENSE`.
