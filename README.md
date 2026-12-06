<div align="center">

# TaskZen

A full-stack, real-time task manager with Google login, live countdowns, XP rewards, and overdue notifications.

![React](https://img.shields.io/badge/REACT-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![Node.js](https://img.shields.io/badge/NODE.JS-339933?style=for-the-badge&logo=nodedotjs&logoColor=white)
![MongoDB](https://img.shields.io/badge/MONGODB-4EA94B?style=for-the-badge&logo=mongodb&logoColor=white)
![Socket.IO](https://img.shields.io/badge/SOCKET.IO-010101?style=for-the-badge&logo=socketdotio&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/TAILWIND_CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)
![License](https://img.shields.io/badge/LICENSE-MIT-007EC6?style=for-the-badge&labelColor=555555)

<br />

[Live Demo](#) · [Documentation](#overview) · [Report Bug](#) · [Request Feature](#)

</div>

**Current Version:** 1.0.0
**Project Status:** Development / Production-Ready

---

## Overview

**What the project does:**
TaskZen is a real-time task management platform combining a Kanban-style dashboard, live overdue countdowns, and gamified XP rewards, with Socket.IO powering instant task and notification updates.

**Why it was built & Problem it solves:**
Most task managers are either too simple (no real-time feedback) or too heavy (enterprise PM tools). TaskZen fills the gap with lightweight, live-updating task tracking that keeps users engaged through XP rewards and instant overdue alerts.

**Target users:**
Individuals and small teams who want a real-time, gamified task manager with Google login and a clean Kanban interface.

**Key capabilities:**
- Real-time task and notification sync via Socket.IO.
- Live "Time left / Overdue by" countdowns with auto-highlighting.
- XP rewards on task completion, scaled by priority.
- Google Identity Services login alongside traditional email/password auth.

---

## Features

### Authentication & Profile
- **Authentication:** Email/password and Google Identity Services login.
- **Profile:** Avatar upload with preview, persistent across sessions.

### Tasks
- **Create with Due Date & Time:** Full date-time due date support.
- **Edit & Finish Task:** Update tasks or mark them complete via a dedicated action.
- **Live Countdown:** Real-time "Time left / Overdue by" display.
- **Auto-Highlighting:** Overdue tasks visually flagged in red.

### Notifications
- **Real-Time Delivery:** Socket.IO pushes notifications instantly.
- **Server-Side Overdue Checks:** Runs every minute to detect overdue tasks.
- **Audio Alerts:** Client-side beep sound on new notifications.

### XP System
- **Completion Rewards:** Earn XP on task completion (Low = 10, Medium = 25, High = 50).

### UI
- **Focused Dashboard:** Active task grid with search/status/priority filters, inline task creation, and live deadline countdowns.
- **Kanban Board (`/board`):** Three-column workflow (`To do`, `In progress`, `Done`) with live status counts and empty states.
- **Task Detail (`/tasks/:id`):** Live timepiece countdown banner, editable schedule/priority fields, finish action, and comment thread.
- **Analytics (`/analytics`):** Weekly productivity trends, priority breakdown, status distribution, 30-day completion heatmap, and CSV/PDF export.
- **Design System:** Light ("Drafting Paper") and Dark ("Anodized Graphite") themes via CSS variables, `Instrument Sans` & `JetBrains Mono` (`tabular-nums`), and `lucide-react` icons.
- **Responsive Navigation:** Desktop sidebar + topbar and a 4-tab mobile bottom bar.

---

## Tech Stack

### Frontend
| Technology | Purpose |
|------------|---------|
| React 18 | UI library |
| Vite 6 | Build tool & dev server |
| React Router v6 | Client-side routing |
| Tailwind CSS | Utility styling & CSS token theme |
| Lucide React | Consistent stroke iconography |
| Recharts | Productivity & status charts |
| jsPDF | Client-side analytics PDF export |
| Axios | HTTP client with JWT refresh queue |
| Socket.IO Client | Real-time task and notification sync |

### Backend
| Technology | Purpose |
|------------|---------|
| Node.js | JavaScript runtime |
| Express.js | API framework |
| Mongoose | MongoDB ODM |
| Socket.IO | Real-time bidirectional events |
| JWT (access/refresh) | Authentication |

### External APIs & Tools
| Service | Purpose |
|---------|---------|
| Google Identity Services | Google OAuth login |
| MongoDB Atlas | Cloud database |

---

## Project Architecture

The application uses a **Client-Server Architecture** with a persistent WebSocket layer for real-time updates.

```mermaid
graph TD
    Client[React/Vite Frontend] -->|REST API Requests| API[Express API]
    Client <-->|WebSocket| Socket[Socket.IO Server]

    API -->|Auth| AuthController
    API -->|Tasks| TaskController
    API -->|Notifications| NotificationController

    AuthController --> DB[(MongoDB)]
    TaskController --> DB
    NotificationController --> DB

    TaskController -->|Emits| Socket
    Cron(Overdue Checker - runs every minute) --> TaskController
    Socket -->|task:*, notification:new| Client
```

- **Client:** Renders the dashboard/Kanban UI, maintains a live WebSocket connection, and plays audio alerts on new notifications.
- **Server:** Exposes REST endpoints, runs a per-minute overdue checker, and emits real-time events to per-user Socket.IO rooms (not globally).

---

## Folder Structure

```
TaskZen/
│
├── frontend/
│   ├── index.html
│   ├── tailwind.config.cjs
│   ├── vite.config.mjs
│   ├── package.json
│   └── src/
│       ├── api/              # Axios client with token refresh interceptor
│       ├── components/
│       │   ├── layout/       # Layout, Sidebar, Topbar
│       │   ├── tasks/        # FiltersBar, KanbanBoard, TaskCard
│       │   └── ui/           # BrandMark, Button, NotificationBell, ToggleTheme, loaders
│       ├── context/          # Auth, Socket, Task, and Theme providers
│       ├── hooks/            # useAuth, useTasks
│       ├── pages/            # Dashboard, TaskBoard, TaskDetail, Analytics, Profile, Login, Register, NotFound
│       ├── styles/           # CSS design tokens and Tailwind entry
│       ├── utils/            # Date formatting helpers
│       ├── main.jsx
│       └── router.jsx
│
└── backend/
    ├── uploads/              # Uploaded user avatars
    ├── package.json
    └── src/
        ├── config/           # MongoDB connection
        ├── controllers/      # authController, taskController, notificationController
        ├── docs/             # Swagger / OpenAPI spec (/docs)
        ├── jobs/             # Overdue checker (runs every minute)
        ├── middleware/       # JWT auth, error handler, request validation
        ├── models/           # Task, User, Notification Mongoose schemas
        ├── routes/           # Express API routers
        ├── services/         # Auth, task, and notification services
        ├── sockets/          # Socket.IO connection & event handlers
        ├── tests/            # Jest unit and integration tests
        ├── utils/            # JWT, roles, and Socket.IO helpers
        └── server.js         # Main Express + Socket.IO entry point
```

---

## Folder Explanation

| Folder | Purpose |
|--------|---------|
| `frontend/src/components` | Layout shell, Kanban board, task cards, filters, and reusable UI primitives. |
| `frontend/src/context` | Global state for auth, live socket connection, tasks, and light/dark theme. |
| `frontend/src/pages` | Route views: Dashboard, Kanban Board, Analytics, Task Detail, Profile, Auth, and 404. |
| `frontend/src/styles` | Dual-theme CSS custom properties and Tailwind base/component utilities. |
| `backend/src/controllers` | HTTP handlers for auth, task, and notification endpoints. |
| `backend/src/services` | Business logic for auth, tasks, and notifications. |
| `backend/src/models` | Mongoose schemas for Task, User, and Notification collections. |
| `backend/src/routes` | Express router definitions mapping URLs to controller functions. |
| `backend/src/sockets` | Socket.IO connection handling and real-time event emitters. |
| `backend/src/jobs` | Scheduled overdue-task checker running every minute. |
| `backend/src/tests` | Unit (`authService.test.js`) and integration (`authRoutes.test.js`) tests. |
| `backend/uploads` | Stored avatar images served as static files. |

---

## File Explanation

- **`server.js`**: Backend entry point. Sets up Express, CORS (scoped to `CLIENT_URL`), MongoDB connection, Socket.IO, and route registration.
- **`sockets/`**: Authenticates Socket.IO connections using the JWT access token and joins users to per-user rooms.
- **`jobs/overdueChecker.js`**: Runs every minute server-side, flags overdue tasks, and emits `task_overdue` notifications.
- **`middleware/auth.js`**: Verifies the JWT access token on protected REST routes.
- **`main.jsx`**: Frontend entry point that mounts the React app.

---

## Prerequisites

- **Node.js**: v18.x or higher
- **MongoDB**: Local instance or cloud (Atlas)
- **Google OAuth Client ID**: For Google Identity Services login

---

## Installation Guide

**1. Clone repository**
```bash
git clone https://github.com/Sakshya10027/taskzen.git
cd taskzen
```

**2. Setup Backend**
```bash
cd backend
npm install
```

**3. Setup Frontend**
```bash
cd ../frontend
npm install
```

---

## Environment Variables

### Backend (`backend/.env`)
| Variable | Required | Description | Example |
|----------|----------|-------------|---------|
| `PORT` | No | Server port (default 5000) | `5000` |
| `CLIENT_URL` | Yes | Frontend origin(s) for CORS (comma-separated, scheme + host only, no path) | `http://localhost:5174,http://localhost:5175` |
| `MONGO_URI` | Yes | MongoDB connection string | `mongodb://localhost:27017/taskzen` |
| `JWT_ACCESS_SECRET` | Yes | Secret for signing access tokens | `replace-with-strong-secret` |
| `JWT_REFRESH_SECRET` | Yes | Secret for signing refresh tokens | `replace-with-strong-secret` |
| `JWT_ACCESS_EXPIRES_IN` | No | Access token lifetime | `15m` |
| `JWT_REFRESH_EXPIRES_IN` | No | Refresh token lifetime | `7d` |
| `GOOGLE_CLIENT_ID` | Yes | Google OAuth Client ID | `your-google-oauth-client-id` |

### Frontend (`frontend/.env`)
| Variable | Required | Description | Example |
|----------|----------|-------------|---------|
| `VITE_API_URL` | Yes | Target backend API URL | `http://localhost:5000` |
| `VITE_GOOGLE_CLIENT_ID` | Yes | Google OAuth Client ID | `your-google-oauth-client-id` |

---

## Running the Project

**Development Mode**
```bash
# Terminal 1 (backend)
cd backend
npm run dev

# Terminal 2 (frontend)
cd frontend
npm run dev
```
- Backend defaults to `http://localhost:5000`.
- Frontend dev server prints its URL (commonly `http://localhost:5173`).

**Production Mode**
- Backend: `npm start`.
- Frontend: `npm run build` (outputs to `dist/`), served via Vercel or a static host.

### Google Login Setup
1. Create a Web OAuth Client in Google Cloud Console.
2. Add the frontend origin as an Authorized JavaScript origin (Google Identity Services uses One Tap / JWT callback).
3. Use the same Client ID in both backend and frontend `.env` files.

---

## Application Workflow

**Authentication Flow**
```mermaid
sequenceDiagram
    Client->>API: POST /auth/login {email, password}
    API->>Database: Find user by email
    Database-->>API: User Document
    API->>API: Verify password, issue JWT access + refresh tokens
    API-->>Client: Access Token + Refresh Token + User Object
    Client->>Socket: Connect with auth.token
    Socket-->>Client: Joined user room
```

**Overdue Notification Flow**
1. `jobs/overdueChecker.js` runs every minute on the server.
2. It queries tasks past their due date that aren't marked done.
3. A `task_overdue` notification is created and saved to MongoDB.
4. The server emits a `notification:new` event to the relevant user's Socket.IO room.
5. The client receives the event, plays a beep sound, and updates the UI.

---

## API Documentation

### Auth
| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| POST | `/auth/register` | Register new user | No |
| POST | `/auth/login` | Login user | No |
| POST | `/auth/refresh` | Refresh access token | No |
| POST | `/auth/google` | Login with Google ID token | No |
| GET | `/auth/me` | Get current user | Yes |
| PUT | `/auth/profile/avatar` | Upload avatar (multipart `avatar`) | Yes |

### Tasks
| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| GET | `/tasks` | List tasks (query: `status`, `priority`, `q`, `dueFrom`, `dueTo`) | Yes |
| POST | `/tasks` | Create task | Yes |
| GET | `/tasks/:id` | Get task | Yes |
| PUT | `/tasks/:id` | Update task (use `status: "done"` to finish) | Yes |
| DELETE | `/tasks/:id` | Delete task | Yes |
| POST | `/tasks/:id/comments` | Add comment | Yes |

### Notifications
| Method | Endpoint | Description | Auth Required |
|--------|----------|-------------|---------------|
| GET | `/notifications` | List notifications for current user | Yes |
| POST | `/notifications/read` | Mark notifications as read | Yes |

**Base URL:** Configured via `VITE_API_URL` (e.g., `http://localhost:5000` or `http://localhost:5001`). Interactive Swagger docs are served at `/docs`.

---

## Real-Time Events

Socket.IO connects using `auth.token` (JWT access token) and joins the client to a per-user room.

| Event | Description |
|-------|-------------|
| `task:created` | Emitted when a task is created |
| `task:updated` | Emitted when a task is updated |
| `task:deleted` | Emitted when a task is deleted |
| `task:comment_added` | Emitted when a comment is added to a task |
| `notification:new` | Emitted when a new notification (e.g. overdue alert) is created |

---

## Database

**Database Type:** NoSQL (MongoDB)

**Collections:**
1. **User**: Stores credentials, avatar path, and XP total.
2. **Task**: Stores title, description, priority, due date, status, and ownership (`createdBy`/`assignedTo`).
3. **Notification**: Stores notification type, message, read state, and target user.

```mermaid
erDiagram
    USER ||--o{ TASK : creates
    USER ||--o{ NOTIFICATION : receives
    TASK ||--o{ NOTIFICATION : triggers
    USER {
        ObjectId _id
        string email
        string password
        number xp
        string avatarUrl
    }
    TASK {
        ObjectId createdBy
        ObjectId assignedTo
        string title
        string priority
        date dueDate
        string status
    }
    NOTIFICATION {
        ObjectId userId
        ObjectId taskId
        string type
        boolean read
    }
```

---

## Configuration

- **Vite (`frontend/vite.config.mjs`)**: Configures the React SWC plugin and dev server.
- **Tailwind (`frontend/tailwind.config.cjs`)**: Class-based dark mode, `Instrument Sans` / `JetBrains Mono` font families, and `ease-zen` timing token.
- **Design Tokens (`frontend/src/styles/index.css`)**: CSS variables for light and dark surfaces, hairlines, semantic colors, and typography helpers.
- **CORS (`backend/src/server.js`)**: Configured server-side using `CLIENT_URL` (supports comma-separated origins, scheme + host only, no paths).

---

## Build Instructions

**Frontend Production Build:**
```bash
cd frontend
npm run build
```
Generates optimized static files in the `dist/` directory.

---

## Deployment

**Backend Deployment (Render)**
1. Root Directory: `backend`.
2. Build Command: `npm install`.
3. Start Command: `npm start`.
4. Environment Variables: `MONGO_URI` (Atlas URI with DB name), `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `JWT_ACCESS_EXPIRES_IN`, `JWT_REFRESH_EXPIRES_IN`, `GOOGLE_CLIENT_ID`, `CLIENT_URL` (Vercel domain origin).
5. Health Check Path: `/`.
6. Avatars: attach a persistent Disk mounted at `uploads` (e.g. `/opt/render/project/src/uploads`).

**Frontend Deployment (Vercel)**
1. Root Directory: `frontend`.
2. Build Command: `npm run build`.
3. Output Directory: `dist`.
4. Environment Variables: `VITE_API_URL` (Render backend URL), `VITE_GOOGLE_CLIENT_ID`.

**Wiring**
- Set `CLIENT_URL` on Render to the Vercel origin (no path, no trailing slash).
- Set `VITE_API_URL` on Vercel to the Render backend URL.
- Add both origins to Google Cloud Console Authorized JavaScript origins.

---

## Testing

Backend tests are configured with **Jest** and **Supertest**:

```bash
cd backend
npm test
```

- Unit tests: `backend/src/tests/unit/authService.test.js`
- Integration tests: `backend/src/tests/integration/authRoutes.test.js`
- Frontend test script (`frontend/package.json`) is currently a placeholder for Vitest / Playwright.

---

## Logging

- The application uses `console.log` and `console.error` for basic standard output logging.
- The overdue checker job logs each run and any tasks flagged.

---

## Error Handling

- **Validation:** Controller-level validation on task and auth payloads.
- **Exceptions:** Try-catch blocks in async route handlers prevent server crashes on unhandled promises.
- **HTTP Errors:** Standard status codes (400 Bad Request, 401 Unauthorized, 404 Not Found, 500 Server Error) returned as JSON.
- **Token Expiry:** 401 responses on expired access tokens are handled via the `/auth/refresh` endpoint.

---

## Security

- **Authentication:** JWT access/refresh token pair, plus Google Identity Services login.
- **CORS:** Strictly scoped to `CLIENT_URL` (origin only — scheme + host, no paths).
- **Task Privacy:** API only returns tasks where the user is `createdBy` or `assignedTo`; others are hidden.
- **Socket Isolation:** Server emits task/notification events to per-user rooms, never globally.

---

## Performance Optimizations

- **Per-Minute Overdue Job:** Lightweight scheduled check instead of continuous polling.
- **Room-Scoped Sockets:** Events are emitted only to relevant user rooms, reducing unnecessary client-side traffic.
- **Focused Dashboard Queries:** Active-task-only queries keep the primary dashboard view lightweight.

---

## Troubleshooting

- **Avatar not updating**: Ensure the frontend uses `VITE_API_URL` and the backend serves `/uploads` as static files; the avatar path may need to be prefixed with the backend base URL.
- **401s on API**: Confirm tokens are set in `localStorage`; the refresh endpoint handles expiry.
- **Socket not connected**: Verify the access token is valid and the server URL matches `VITE_API_URL`.

---

## Available Scripts

| Command | Location | Purpose |
|---------|----------|---------|
| `npm run dev` | `frontend/` | Start Vite dev server |
| `npm run build` | `frontend/` | Build production frontend |
| `npm run preview` | `frontend/` | Preview production frontend build |
| `npm run dev` | `backend/` | Run backend in dev mode (nodemon) |
| `npm start` | `backend/` | Run backend in production mode |
| `npm test` | `backend/` | Run backend Jest unit & integration tests |

---

## Coding Standards

- **Formatting:** Consistent ESLint/Prettier-style formatting.
- **Naming Conventions:** camelCase for variables/functions, PascalCase for React Components and Mongoose Models.

---

## Contributing

1. Fork the Project
2. Create your Feature Branch (`git checkout -b feature/AmazingFeature`)
3. Commit your Changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the Branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

---

## Roadmap

- [ ] Expand frontend E2E / component test coverage (Vitest / Playwright).
- [ ] Add recurring/repeating tasks.
- [ ] Team workspaces with shared Kanban boards.
- [ ] Push notifications beyond in-app/socket alerts.

---

## Known Limitations

- **Frontend automated tests** are not yet configured (backend has Jest + Supertest suites).
- **Avatar storage** relies on a mounted disk in production (Render) rather than cloud object storage.

---

## License

This project is licensed under the MIT License.

---

## Author

- **Author Name:** Sakshya Patel
- **GitHub:** https://github.com/Sakshya10027
- **Portfolio:** https://animated-portfolio-tau-nine.vercel.app/

---

## Acknowledgements

- Built with [React](https://react.dev/)
- Real-time layer powered by [Socket.IO](https://socket.io/)
- Authentication via [Google Identity Services](https://developers.google.com/identity)
