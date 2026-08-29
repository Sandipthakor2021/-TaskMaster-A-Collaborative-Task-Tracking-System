# TaskFlow API

Backend for **TaskFlow** — a collaborative task tracking and management platform. Built with Express, MongoDB (Mongoose), and Socket.io for real-time updates, with JWT authentication, team-based access control, file attachments, and optional AI-assisted task description generation.

## Features

- **Authentication** — JWT-based auth via HTTP-only cookie or Bearer token, bcrypt password hashing, per-password-change token invalidation
- **Teams** — create teams, invite members by email, role-based membership (owner / admin / member)
- **Tasks** — full CRUD, status & priority tracking, assignment, due dates, text search, filtering & pagination
- **Comments & attachments** — threaded comments on tasks with file uploads (via Multer)
- **Real-time notifications** — Socket.io pushes events (task assigned, comment added, team invite, etc.) to a user's private room across all open sessions
- **AI task descriptions** — optional integration with the Anthropic API to auto-generate task descriptions from a short prompt
- **Security** — Helmet, CORS lockdown, NoSQL-injection sanitization, tiered rate limiting (global + stricter on auth), request validation with Zod
- **Testing** — Jest + Supertest

## Tech stack

| Layer | Technology |
|---|---|
| Runtime | Node.js ≥ 18 |
| Framework | Express 4 |
| Database | MongoDB + Mongoose |
| Real-time | Socket.io |
| Auth | JWT (`jsonwebtoken`) + `bcryptjs` |
| Validation | Zod |
| File uploads | Multer |
| AI (optional) | Anthropic API |
| Testing | Jest, Supertest |

## Project structure

```
taskflow-backend/
├── src/
│   ├── app.js                # Express app setup (middleware, routes)
│   ├── server.js             # HTTP server bootstrap + Socket.io + graceful shutdown
│   ├── config/
│   │   ├── index.js          # Centralized env config
│   │   └── db.js             # MongoDB connection
│   ├── controllers/          # Route handlers (auth, users, teams, tasks, comments, notifications, ai)
│   ├── middleware/
│   │   ├── auth.js           # protect / optionalAuth JWT middleware
│   │   ├── errorHandler.js   # Central error formatting (404 + error handler)
│   │   ├── upload.js         # Multer disk storage + file-type/size limits
│   │   └── validate.js       # Zod request validation middleware
│   ├── models/                 # Mongoose schemas: User, Team, Task, Comment, Notification
│   ├── routes/                  # Express routers, one per resource
│   ├── sockets/
│   │   └── socketHandler.js  # Socket.io auth handshake + per-user rooms
│   ├── utils/
│   │   ├── ApiError.js / ApiResponse.js / asyncHandler.js
│   │   ├── generateToken.js
│   │   ├── notify.js         # Creates + emits notifications in real time
│   │   └── seed.js           # Database seed script
│   └── validators/             # Zod schemas per resource
├── tests/                      # Jest test suites
├── uploads/                     # Uploaded file storage (gitignored)
├── Dockerfile
├── docker-compose.yml
└── .env.example
```

## Getting started

### Prerequisites

- Node.js ≥ 18
- MongoDB (local instance or a connection string, e.g. MongoDB Atlas)
- (Optional) Docker & Docker Compose, if you'd rather not install MongoDB locally

### 1. Clone & install

```bash
git clone <repo-url>
cd taskflow-backend
npm install
```

### 2. Configure environment variables

Copy the example file and fill in your own values:

```bash
cp .env.example .env
```

| Variable | Description | Default |
|---|---|---|
| `NODE_ENV` | `development` \| `production` \| `test` | `development` |
| `PORT` | Port the API listens on | `5000` |
| `CLIENT_URL` | Allowed CORS origin (your frontend URL) | `http://localhost:3000` |
| `MONGO_URI` | MongoDB connection string | `mongodb://127.0.0.1:27017/taskflow` |
| `JWT_SECRET` | Secret used to sign JWTs — **must** be a long random string in production | — |
| `JWT_EXPIRES_IN` | JWT lifetime | `7d` |
| `JWT_COOKIE_EXPIRES_DAYS` | Auth cookie lifetime, in days | `7` |
| `RATE_LIMIT_WINDOW_MS` | Global rate-limit window (ms) | `900000` (15 min) |
| `RATE_LIMIT_MAX` | Max requests per window per IP | `300` |
| `MAX_FILE_SIZE_MB` | Max upload size per file | `10` |
| `AI_PROVIDER` | AI provider for description generation | `anthropic` |
| `ANTHROPIC_API_KEY` | Anthropic API key — leave blank to disable the AI feature | — |
| `ANTHROPIC_MODEL` | Anthropic model to use | `claude-sonnet-4-6` |

> ⚠️ **Never commit `.env`.** It's already in `.gitignore`. Generate a strong `JWT_SECRET` with, e.g., `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.

### 3. Run MongoDB

Either run MongoDB locally, point `MONGO_URI` at an Atlas cluster, or use Docker Compose (see below).

### 4. Start the server

```bash
npm run dev     # nodemon, auto-restarts on change
# or
npm start        # production start
```

The API will be available at `http://localhost:<PORT>` (default `5000`). Health check:

```bash
curl http://localhost:5000/health
```

### 5. (Optional) Seed the database

```bash
npm run seed
```

### 6. Run tests

```bash
npm test
```

## Running with Docker

```bash
docker compose up --build
```

This starts a MongoDB container and the API container together. The API is exposed on `localhost:5000`, and uploaded files are persisted to `./uploads` on the host via a bind mount. Update the `environment` block in `docker-compose.yml` (especially `JWT_SECRET`) before using this outside local development.

## API overview

All routes are prefixed with `/api`. Endpoints marked 🔒 require a valid JWT (Bearer token or `token` cookie).

### Auth — `/api/auth`
| Method | Endpoint | Description |
|---|---|---|
| POST | `/register` | Create a new account |
| POST | `/login` | Log in, returns JWT + sets auth cookie |
| POST | `/logout` | 🔒 Clear auth cookie |
| GET | `/me` | 🔒 Get the current authenticated user |

### Users — `/api/users` 🔒 (all routes)
| Method | Endpoint | Description |
|---|---|---|
| GET | `/` | Search users (e.g. to invite/assign) |
| GET | `/profile` | Get current user's profile |
| PUT | `/profile` | Update profile (name, bio, avatar) |
| PUT | `/change-password` | Change password |

### Teams — `/api/teams` 🔒 (all routes)
| Method | Endpoint | Description |
|---|---|---|
| POST | `/` | Create a team |
| GET | `/` | List teams the user belongs to |
| GET | `/:id` | Get a team |
| PUT | `/:id` | Update a team |
| DELETE | `/:id` | Delete a team |
| GET | `/:id/members` | List team members |
| POST | `/:id/invite` | Invite a member by email |
| POST | `/:id/join` | Accept a team invite |
| DELETE | `/:id/members/:userId` | Remove a member |

### Tasks — `/api/tasks` 🔒 (all routes)
| Method | Endpoint | Description |
|---|---|---|
| POST | `/` | Create a task |
| GET | `/` | List tasks — supports `status`, `priority`, `team`, `assignee`, `search`, `sortBy`, `page`, `limit`, `dueBefore`, `dueAfter` query params |
| GET | `/:id` | Get a task |
| PUT | `/:id` | Update a task |
| DELETE | `/:id` | Delete a task |
| PATCH | `/:id/status` | Update task status |
| PATCH | `/:id/assign` | Assign/reassign a task |
| POST | `/:id/attachments` | Upload up to 5 files to a task |
| DELETE | `/:id/attachments/:attachmentId` | Remove an attachment |
| POST | `/:id/comments` | Add a comment (with optional attachments) |
| GET | `/:id/comments` | List comments on a task |

### Comments — `/api/comments` 🔒 (all routes)
| Method | Endpoint | Description |
|---|---|---|
| PUT | `/:commentId` | Edit a comment |
| DELETE | `/:commentId` | Delete a comment |

### Notifications — `/api/notifications` 🔒 (all routes)
| Method | Endpoint | Description |
|---|---|---|
| GET | `/` | List notifications |
| PATCH | `/:id/read` | Mark one notification as read |
| PATCH | `/read-all` | Mark all notifications as read |

### AI — `/api/ai` 🔒 (all routes)
| Method | Endpoint | Description |
|---|---|---|
| POST | `/generate-description` | Generate a task description from a short prompt. Returns `503` if `ANTHROPIC_API_KEY` isn't configured. |

### Misc
| Method | Endpoint | Description |
|---|---|---|
| GET | `/health` | Health check |
| GET | `/uploads/:filename` | Static file access for uploaded attachments |

## Real-time events (Socket.io)

Clients connect and authenticate with their JWT:

```js
import { io } from "socket.io-client";

const socket = io("http://localhost:5000", {
  auth: { token: "<your JWT>" },
});

socket.on("notification", (payload) => {
  // { _id, type, message, task, team, read, createdAt }
});
```

Each authenticated socket joins a private room (`user:<id>`), so notifications are pushed to every open session for that user (see `src/utils/notify.js` and `src/sockets/socketHandler.js`).

## Error responses

All errors return a consistent JSON shape:

```json
{
  "success": false,
  "message": "Human-readable error message",
  "details": [ /* optional validation error details */ ]
}
```

In non-production environments, a `stack` field is also included to aid debugging.

## Security notes

- Passwords are hashed with bcrypt (cost factor 12) and never returned in API responses.
- JWTs are invalidated automatically if the password was changed after the token was issued.
- `express-mongo-sanitize` strips `$`/`.` operators from user input to prevent NoSQL injection.
- Auth endpoints (`/api/auth/login`, `/api/auth/register`) have a stricter rate limit than the rest of the API to slow brute-force attempts.
- File uploads block a set of executable/script extensions and enforce a per-file size limit.
- `.env` is git-ignored — rotate `JWT_SECRET` and your database credentials immediately if they're ever exposed (e.g. committed, screenshotted, or logged).

## License

This project is developed for educational and research purposes.