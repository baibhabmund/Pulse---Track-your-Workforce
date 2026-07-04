# Pulse — Task Tracker

A simple task tracker with two roles — **admin** and **employee** — built with
React (Vite) on the frontend, Express on the backend, and PostgreSQL for storage.

## How it works

- Anyone can register as either an **admin** or an **employee**.
- Admins create tasks (title, description, priority, deadline) and assign them
  to an employee. Assigned tasks show up immediately on that employee's dashboard.
- Employees can move their tasks between **To do → In process → Done** and add
  comments on any of their tasks.
- Admins see a stats overview (totals, per-status counts, overdue tasks) broken
  down per employee, plus a shared task board they can filter by employee.

## Project structure

```
task-tracker/
├── backend/
│   ├── db/
│   │   └── init.sql            # Postgres schema (auto-run on first container start)
│   ├── src/
│   │   ├── config/db.js        # Postgres connection pool
│   │   ├── controllers/        # authController, userController, taskController
│   │   ├── middleware/auth.js  # JWT auth + admin-only guard
│   │   ├── routes/             # authRoutes, userRoutes, taskRoutes
│   │   └── server.js           # Express app entry point
│   ├── Dockerfile
│   ├── package.json
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── api/axios.js            # Axios instance with auth token interceptor
│   │   ├── context/AuthContext.jsx # Login/register/logout state
│   │   ├── components/
│   │   │   ├── Navbar.jsx
│   │   │   ├── PrivateRoute.jsx
│   │   │   ├── TaskCard.jsx
│   │   │   ├── TaskModal.jsx       # Task detail, status change, comments
│   │   │   ├── CreateTaskForm.jsx  # Admin "assign task" form
│   │   │   └── StatsPanel.jsx      # Admin per-employee stats table
│   │   ├── pages/
│   │   │   ├── Login.jsx
│   │   │   ├── Register.jsx
│   │   │   ├── AdminDashboard.jsx
│   │   │   └── EmployeeDashboard.jsx
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── styles.css
│   ├── Dockerfile
│   ├── vite.config.js
│   ├── index.html
│   ├── package.json
│   └── .env.example
├── docker-compose.yml
└── README.md
```

## Running it with Docker (recommended)

You need Docker and Docker Compose installed. From the project root:

```bash
docker compose up --build
```

This starts three containers:

| Service   | URL                              |
|-----------|-----------------------------------|
| Frontend  | http://localhost:5173             |
| Backend   | http://localhost:5000/api         |
| Postgres  | localhost:5432                    |

The database schema in `backend/db/init.sql` is applied automatically the
first time the Postgres container starts (fresh volume). If you already have
a `pgdata` volume from a previous run and change the schema, drop the volume
first:

```bash
docker compose down -v
docker compose up --build
```

## Running it locally without Docker

**1. Postgres** — create a database and run the schema:

```bash
createdb tasktracker
psql tasktracker -f backend/db/init.sql
```

**2. Backend:**

```bash
cd backend
cp .env.example .env      # edit DATABASE_URL if needed
npm install
npm run dev
```

**3. Frontend** (in a second terminal):

```bash
cd frontend
cp .env.example .env      # points at http://localhost:5000/api by default
npm install
npm run dev
```

Open http://localhost:5173.

## Using it

1. Go to **Register**, create an **admin** account, then create one or more
   **employee** accounts (you can register several times with different
   emails/roles, or have employees self-register).
2. Log in as the admin → click **Assign task** → fill in title, description,
   priority, deadline, and pick an employee.
3. Log in as that employee → the task appears in the **To do** column. Open it
   to add a comment or move it to **In process** / **Done**.
4. Back on the admin dashboard, the stats panel and board update to reflect
   the change, and you can filter the board by employee.

## Notes on the setup

- Auth uses email/password with bcrypt hashing and JWT tokens (7-day expiry)
  stored in `localStorage` on the frontend.
- Role is chosen at registration for simplicity, as requested — there's no
  separate admin-invitation flow.
- Employees can only see and act on tasks assigned to them; admins can see and
  act on everything.
