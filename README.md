# DevOps Incident Command Center

A MERN-stack operations workspace for creating, triaging, and resolving service incidents. The Express API stores incidents in MongoDB, while a responsive React dashboard provides live health status, metrics, queue filters, incident updates, and an activity timeline.

## Features & functionality

- Create incidents with service, team, severity, creator, and optional assignee.
- Detect duplicate active incidents for the same service and title with `409 DUPLICATE_ACTIVE_TICKET`. Resolved incidents do not block a new incident with the same key.
- Track the lifecycle `open` → `investigating` → `mitigating` → `resolved`.
- Use optimistic concurrency with a `version` on updates. Stale updates return `409 VERSION_CONFLICT`; the UI offers a reload recovery action.
- Record server-timestamped creation and update events in the incident activity timeline, including the supplied actor.
- Aggregate total counts by status and severity in MongoDB.
- Search incident text, filter by status/severity/service/assignee, and paginate results.
- Show API/database health and a retryable outage banner.
- Display incident metadata, confirm destructive deletion, and adapt the layout for mobile.

## Technologies used

| Area | Technologies |
|---|---|
| Database and API | MongoDB, Mongoose, Node.js, Express.js, Zod, Helmet |
| Frontend | React.js, Vite |
| Server tests | Supertest, `mongodb-memory-server` |
| Client tests | Vitest, React Testing Library, `@testing-library/user-event` |
| Browser tests | Playwright |

## Application architecture

```text
┌───────────────────────────────┐       ┌──────────────────────────────┐
│ React + Vite incident UI      │──────▶│ Express REST API             │
│ health / metrics / queue      │ /api  │ validation / services /      │
│ create / detail / timeline    │       │ centralized error handling   │
└───────────────┬───────────────┘       └───────────────┬──────────────┘
                │ /health                               │ Mongoose
                └───────────────────────────────────────▶│
                                                        ▼
                                          ┌────────────────────────────┐
                                          │ MongoDB                    │
                                          │ incidents + activity log   │
                                          └────────────────────────────┘

Playwright ──▶ Vite preview ──▶ Express + mongodb-memory-server
```

### Folder structure

```text
.
├── server/
│   ├── src/
│   │   ├── config/        # MongoDB and environment setup
│   │   ├── controllers/   # HTTP handlers
│   │   ├── middleware/    # Validation, DB readiness, and errors
│   │   ├── models/        # Mongoose incident schema and indexes
│   │   ├── routes/        # REST endpoints
│   │   ├── services/      # Persistence and aggregation logic
│   │   └── validators/    # Zod request schemas
│   └── test/              # Supertest integration tests
├── client/
│   └── src/
│       ├── api/           # Fetch client and ticket API
│       ├── components/    # Dashboard, filters, forms, details, timeline
│       ├── pages/         # Application page
│       └── test/          # Vitest and React Testing Library tests
├── e2e/
│   ├── playwright.config.js
│   └── tests/             # Real-browser end-to-end workflows
└── docs/
    └── screenshots/       # Captured desktop, detail, and mobile views
```

### Duplicate-active index

MongoDB enforces uniqueness across `{ service: 1, title: 1 }` only while an incident is active. The partial index uses:

```js
partialFilterExpression: {
  status: { $in: ["open", "investigating", "mitigating"] }
}
```

MongoDB partial indexes do not support `$ne` in this expression. The explicit active-status `$in` list lets resolved incidents stop occupying the unique key while preserving atomic duplicate detection.

### REST API

All ticket endpoints are under `/api/tickets`. Errors use `{ error: { code, message, details } }`.

| Method | Path | Purpose | Success |
|---|---|---|---|
| `GET` | `/health` | Report API and MongoDB readiness | `200` connected; `503` disconnected |
| `POST` | `/api/tickets` | Create an incident | `201` |
| `GET` | `/api/tickets` | List/search/filter incidents (`status`, `severity`, `service`, `assignee`, `search`, `page`, `limit`) | `200` |
| `GET` | `/api/tickets/stats` | Aggregate counts by status and severity | `200` |
| `GET` | `/api/tickets/:id` | Read one incident and timeline | `200` |
| `PATCH` | `/api/tickets/:id` | Update incident with required `version` and optional timeline `actor` | `200`; stale version `409` |
| `DELETE` | `/api/tickets/:id` | Delete an incident | `204` |

## Setup, installation & run instructions

### Prerequisites

- Node.js **>= 26**
- npm
- No local MongoDB or Docker is needed for memory-backed development and tests.

Install each workspace independently:

```bash
npm install --prefix server
npm install --prefix client
npm install --prefix e2e
```

Copy `.env.example` to the repository root `.env` for local configuration. The root `.env` is ignored by Git. The server also loads `server/.env`; when both files are present, server-local values are loaded first.

```dotenv
PORT=3001
MONGODB_URI=mongodb://127.0.0.1:27017/incident-command-center
CORS_ORIGIN=http://localhost:5173,http://127.0.0.1:5173,http://localhost:4173,http://127.0.0.1:4173
VITE_API_URL=/api
```

`VITE_API_URL=/api` uses the Vite development/preview proxy. For a separately hosted frontend, set `VITE_API_URL` to the absolute API base URL (for example `https://api.example.com/api`) and add the frontend's exact origin to `CORS_ORIGIN`.

### Zero-DB-setup mode

Start the API with an ephemeral MongoDB instance in one terminal:

```bash
npm run dev:memory --prefix server
```

Start the Vite development app in another terminal:

```bash
npm run dev --prefix client
```

Open the local Vite URL printed in the client terminal (normally `http://localhost:5173`). The client proxies `/api` and `/health` to `http://127.0.0.1:3001`.

### External MongoDB / Atlas mode

Set `MONGODB_URI` in root `.env` to your MongoDB connection string and start the regular API:

```dotenv
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>/<database>
```

Keep the credential-bearing `.env` local; never place real credentials in `.env.example` or commit them. Start the server and client:

```bash
npm run start --prefix server
npm run dev --prefix client
```

For production, build the client with `npm run build --prefix client` and configure the hosting/reverse proxy to route `/api` and `/health` to the Express API, or provide an absolute `VITE_API_URL` and allow the deployed frontend origin in `CORS_ORIGIN`.

### Run all test suites and audits

```bash
npm run lint --prefix server
npm test --prefix server
npm audit --prefix server

npm run lint --prefix client
npm test --prefix client
npm run build --prefix client
npm audit --prefix client

npm test --prefix e2e
```

Playwright starts the memory-backed server and Vite preview itself; build the client before running E2E. Chromium must be installed once with:

```bash
npm exec --prefix e2e -- playwright install chromium
```

The E2E run writes the current browser captures to `docs/screenshots/`.

## Screenshots

### Desktop dashboard

![Incident Command Center dashboard at desktop size](docs/screenshots/dashboard-desktop.png)

### Ticket detail and activity timeline

![Incident details with metadata and activity timeline](docs/screenshots/ticket-detail-timeline.png)

### Mobile dashboard

![Incident Command Center dashboard at mobile size](docs/screenshots/dashboard-mobile.png)

## AI development experience (Code0 / CodeZero `frigga.code0`)

Code0 is the VS Code development agent used during implementation. It helped structure work, inspect code, and run tests; each result below also records the checks independently performed against this repository.

1. **Checkpoint 1 Architecture & Schema Design (`Code-Zero`)** — Designed the MongoDB schema, REST error envelope, and edge-case matrix. The active uniqueness rule was checked against MongoDB partial-index constraints: `$in` is used because `$ne` is unsupported in `partialFilterExpression`.
2. **Security & Dependency Audit (`Security Reviewer`)** — Reviewed `server/` and compared production and development dependency audits. The vulnerable versions of Mongoose, Zod, and `mongodb-memory-server` were upgraded and re-audited; Helmet was added. The review also documented the single-team API's unauthenticated access tradeoff rather than representing CORS as authorization.
3. **Runtime Disconnect & Validation Edge-Case Debugging (`Bug Hunter`)** — Reproduced the delayed Mongoose buffering `500`, missing Mongoose validation mapping, mutable `createdBy`, and cwd-dependent dotenv lookup. The resulting DB readiness guard, health status, immutable creator field, and regression tests were verified in the server suite.
4. **React Dashboard, Client Tests & E2E Subpath/Proxy Fixes (`Code-Zero`)** — Built the modular React dashboard, Vitest/RTL tests, and Playwright workflows. Verification caught and fixed health URL derivation for cross-origin API configuration, responsive filter/table constraints, the `tinypool` audit issue via a Vitest upgrade, and expected HTTP 409 browser resource messages.
5. **Final Pre-Merge PR Review (`PR Reviewer`)** — Reviewed the full branch and identified the preview CORS/example mismatch, missing PATCH/DELETE 404 and update-collision integration coverage, and non-deterministic Playwright server reuse. Those fixes were applied and rechecked with the full suite.

## Known limitations

- This is a single-team incident workspace. The API has no user login, RBAC, or JWT authorization; `createdBy` and timeline `actor` are supplied as request data, not authenticated identities. Deploy only behind an appropriate trusted boundary until authentication and authorization are implemented.
- `dev:memory` data is ephemeral and disappears when its process stops. Configure an external `MONGODB_URI` for data that must persist.
- Playwright E2E runs against `mongodb-memory-server`; it validates the application and MongoDB integration path but does not replace deployment testing against a production MongoDB/Atlas environment.
