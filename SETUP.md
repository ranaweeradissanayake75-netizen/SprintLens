# SprintLens — Setup & Run Guide

SprintLens has four layers: **MySQL**, the **Python AI service** (8000), the **Node backend**
(5000) and the **React frontend** (5173). One command starts all of them.


## Quick start

Install everything once:

```bash
npm run install:all
```

That installs the root tooling, `backend/`, `frontend/`, and the Python packages in
`ai-service/requirements.txt`.

Load the database once:

```bash
"C:/xampp/mysql/bin/mysql.exe" -u root < database/schema.sql
```

`schema.sql` is self-contained: it creates the `sprint_risk_db` database, all tables, and sample
data whose demo accounts already have real bcrypt password hashes, so **every seeded account can
log in with `password123` right after the import** — no extra step needed.

> If you ever reset a seed account's hash by hand, `npm run seed:passwords` restores them all to
> `password123`.

Then, from the project root:

```bash
npm run dev
```

That is the whole thing. It runs a preflight check and then starts all three servers in one
terminal, with each line prefixed `ai`, `api` or `web`. Press Ctrl+C once to stop them all.

Open **http://localhost:5173** and log in.

| Role | Email | Password |
|---|---|---|
| Admin | admin@demo.com | password123 |
| Project Manager | pm@demo.com | password123 |
| Developer | nimal@demo.com | password123 |
| Developer | kamal@demo.com | password123 |
| Developer | sunil@demo.com | password123 |
| Developer | amara@demo.com | password123 |

### What the preflight does

`npm run dev` runs `scripts/preflight.js` first, which reports on the things that otherwise fail
confusingly once three servers are logging at once:

```
SprintLens preflight

  ok    backend dependencies installed
  ok    frontend dependencies installed
  ok    Python AI dependencies available
  ok    MySQL reachable on localhost:3306
```

MySQL is part of XAMPP, not of this project, so npm cannot own its lifecycle. If it is not
running, the preflight **starts XAMPP's MySQL for you** and waits up to 60 seconds for it (a first
start after an unclean shutdown runs InnoDB recovery, which is slow). It is left running after you
stop the dev servers, because other projects share that server — stop it from the XAMPP panel.

Nothing in the preflight is fatal. It reports and continues, so a partly available environment
still starts whatever it can.

### Every script

| Command | What it does |
|---|---|
| `npm run dev` | preflight, then all three servers together |
| `npm run health` | one-line status of all four layers |
| `npm run stop` | free ports 5000, 5173 and 8000 (leaves MySQL alone) |
| `npm run install:all` | install node and python dependencies everywhere |
| `npm run seed:passwords` | set the seeded accounts' passwords to `password123` |
| `npm run build` | production build of the frontend |
| `npm run dev:ai` / `dev:api` / `dev:web` | run one layer on its own |

### Running a layer on its own

Sometimes you want one server in its own terminal — to read its logs, or to restart just it:

```bash
npm run dev:ai     # uvicorn on 8000
npm run dev:api    # express on 5000
npm run dev:web    # vite on 5173
```

### Configuration

`backend/.env` (copy of `.env.example`):

| Variable | Default | Meaning |
|---|---|---|
| `PORT` | 5000 | backend port |
| `DB_HOST` / `DB_PORT` / `DB_USER` / `DB_PASSWORD` / `DB_NAME` | localhost / 3306 / root / *(empty)* / sprint_risk_db | MySQL connection |
| `JWT_SECRET` | dev value | **change this before submission** |
| `AI_SERVICE_URL` | http://localhost:8000 | the Python service |
| `CLIENT_ORIGIN` | http://localhost:5173 | allowed CORS origin |

The frontend's API base URL is `VITE_API_URL` in `frontend/.env`.

---


## Screens

| Route | Screen | Wireframe |
|---|---|---|
| `/login` | Login | `wf_login.png` |
| `/dashboard` | Project Manager dashboard — KPIs, risk chart, at-risk list | `wf_dashboard.png` |
| `/sprints/:id` | Sprint risk detail — gauge + SHAP explanation + tasks | `wf_risk.png` |
| `/sprints/:id/priorities` | Task prioritization with assignment suggestions | `wf_priority.png` |
| `/workload` | Workload analysis + overload alerts | `wf_workload.png` |
| `/reports` | Burnout risk per developer | — |
| `/team` | Teams, developers, capacity and skills | added — not on a wireframe |
| `/my-work` | Developer view (developers land here automatically) | — |

## Entering your own data

The order matters, because each thing depends on the one before it:

1. **Team** (`/team`) — create a team, then add developers to it. Each developer needs
   **skills**, **capacity** and **availability**. Skills are matched against a task's required
   skills by the assignment feature, and **capacity × availability** ("effective capacity") is the
   denominator for every utilisation figure on the Workload screen as well as 35% of the
   assignment score. Note that the Burnout report does *not* read these fields — it reads the
   historical `utilisation` already recorded per sprint in `developer_sprint_stat`.
2. **Project** (`/projects`) — pick the team you just made. A project with no team cannot run the
   workload, burnout or assignment features.
3. **Sprint** (`/sprints`) — belongs to a project. Start and end dates give the model its
   `planday` feature, so set them.
4. **Task** (`/tasks`) — belongs to a project, optionally to a sprint (leave the sprint empty to
   put it in the backlog). Story points feed every `vel_*` feature; required skills feed the
   assignment matching.
5. **Assign** — either pick a developer in the task table directly, or leave the task unassigned
   and accept the AI's suggestion on `/sprints/:id/priorities`, which records the reason in the
   `assignment` table.

Every list screen (Projects, Sprints, Tasks, Team) has **Edit** and **Delete** on each row. Edit
reopens the same form pre-filled; Delete asks for confirmation first. Deleting a project also
deletes its sprints and tasks; deleting a sprint leaves its tasks in the backlog.

On the Team screen, a member's **skills, capacity and availability** can be changed straight in
the table — the value saves when the field loses focus. **Edit** opens the full form for name,
email and password; leaving the password blank keeps the existing one.

## Who can do what

| Action | Admin | Project Manager | Developer |
|---|:---:|:---:|:---:|
| Read projects, sprints, tasks, teams | ✅ | ✅ | ✅ |
| Create / edit / delete projects, sprints, tasks | ✅ | ✅ | — |
| Run any AI feature | ✅ | ✅ | own tasks only |
| Approve an assignment suggestion | ✅ | ✅ | — |
| Create a Developer account | ✅ | ✅ | — |
| Create an Admin or Project Manager account | ✅ | — | — |
| Edit a Developer's skills / capacity / availability | ✅ | ✅ | own profile |
| Change anyone's role or status | ✅ | — | — |
| Reset another person's password | ✅ | — | — |
| Edit an Admin's or another manager's account | ✅ | — | — |
| Change a task's status | ✅ | ✅ | own tasks only |
| Change any other task field | ✅ | ✅ | — |

A Project Manager can edit a Developer's capacity, availability and skills because those are
planning data the manager owns — they are the denominator behind every utilisation figure on the
Workload and Burnout screens. Credentials and roles stay with the Admin.

All of these rules are enforced in the backend, not by hiding buttons: `backend/src/routes/index.js`
picks the middleware, and `userController.js` / `taskController.js` apply the finer per-record
checks.

## Backend API

| Method | Route | Role | Purpose |
|---|---|---|---|
| POST | `/api/auth/register` | public | create an account |
| POST | `/api/auth/login` | public | log in, returns JWT |
| GET | `/api/auth/me` | any | current user |
| GET/POST/PUT/DELETE | `/api/users` | read: any, write: Admin | user CRUD |
| GET/POST/PUT/DELETE | `/api/teams` | read: any, write: Manager | team CRUD + members |
| GET/POST/PUT/DELETE | `/api/projects` | read: any, write: Manager | project CRUD |
| GET/POST/PUT/DELETE | `/api/sprints` | read: any, write: Manager | sprint CRUD |
| GET/POST/PUT/DELETE | `/api/tasks` | read: any, write: Manager | task CRUD |
| GET | `/api/tasks/my` | any | the logged-in developer's tasks |
| **GET** | **`/api/sprints/:id/risk`** | any | **AI 1** — sprint risk + SHAP factors, saved to `risk_prediction` + `explanation` |
| GET | `/api/sprints/:id/risk/history` | any | previous predictions for a sprint |
| **GET** | **`/api/sprints/:id/priorities`** | any | **AI 2** — ranked tasks, saved back onto `task` |
| GET | `/api/tasks/:id/priority` | any | one task's priority + explanation |
| **GET** | **`/api/sprints/:id/assignments`** | Manager | **AI 4** — suggested developer per task |
| POST | `/api/assignments/approve` | Manager | save an approved suggestion to `assignment`, set `task.assignee_id` |
| **GET** | **`/api/teams/:id/workload`** | any | **AI 3** — load per developer, saved to `workload_report` |
| **GET** | **`/api/teams/:id/burnout`** | any | **AI 5** — burnout risk from `developer_sprint_stat` |
| GET | `/api/me/workload` | any | the logged-in developer's own load |
| GET | `/api/dashboard` | any | KPIs + risk for every active sprint (`?refresh=true` to force re-run) |
| GET | `/api/health` | public | status of API, database and AI service |

## Sprint feature mapping (database → model)

The risk model expects 15 numbers. `backend/src/services/sprintFeatures.js` derives them from the
sprint's tasks. `no_*` are task counts, `vel_*` are the matching story-point sums.

| Feature | Derived from |
|---|---|
| `planday` | days between `sprint.start_date` and `sprint.end_date` (defaults to 10) |
| `no_issue_starttime` / `vel_starttime` | tasks created on or before the sprint start |
| `no_issue_added` / `vel_added` | tasks created after the sprint start |
| `no_issue_removed` / `vel_removed` | tasks in the project with `sprint_id IS NULL` created before the sprint start |
| `no_issuetodo` / `vel_todo` | tasks with status `todo` **or** `blocked` |
| `no_issueinprogress` / `vel_inprogress` | tasks with status `in_progress` |
| `no_issuedone` / `vel_done` | tasks with status `done` |
| `no_admin` | Admin/ProjectManager members of the team, plus the project manager |
| `no_teammember` | rows in `team_member` for the project's team |

**One documented fallback:** if *every* task in a sprint has a `created_at` later than the sprint
start — which happens when historical sprints are loaded into the database after the fact, as the
seed data is — the timestamps carry no information about when scope was agreed. Treating all of it
as mid-sprint additions would wrongly inflate the risk, so in that case all tasks are counted as
the original commitment and `no_issue_added` is 0.

## Troubleshooting

| Symptom | Cause |
|---|---|
| Backend exits with `[db] CONNECTION FAILED` | MySQL is not running or `backend/.env` is wrong |
| `AI service is not reachable at http://localhost:8000` | the uvicorn terminal is not running |
| Login always says "Invalid email or password" | `database/schema.sql` was not imported into the running MySQL |
| Frontend says "Cannot reach the backend" | backend is not running on port 5000 |
| Dashboard shows a sprint in the "could not be scored" bar | that sprint has no tasks or no team |
| `Error: listen EADDRINUSE ... :5000` | a previous run is still going - `npm run stop`, then `npm run dev` again |
| `Port 5173 is in use` and Vite refuses to start | same cause; Vite is set to `strictPort` so it fails instead of moving to 5174, which would break CORS |
| `npm run dev` says a layer is missing | run `npm run health` to see which one, then `npm run dev:ai` / `dev:api` / `dev:web` on its own to read its error |
| MySQL will not start, log says `log sequence number ... is in the future` | InnoDB redo logs no longer match `ibdata1`. Back up `C:/xampp/mysql/data`, then delete `ib_logfile0` and `ib_logfile1` and start again. This happened on the development machine in August 2026 and this is what cleared it. |
