# SprintLens

**An Explainable AI System for Sprint Risk Prediction and Dynamic Task Prioritization
in Agile Development.**

A web app for Agile teams. It predicts whether a sprint will finish on time, prioritises tasks,
suggests which developer should get each task, analyses team workload and flags burnout risk —
and **every AI output comes with an explanation of why**.

The app has four layers that run together:

| Layer | Tech | Port |
|---|---|---|
| Database | MySQL (via XAMPP) | 3306 |
| AI service | Python · FastAPI · XGBoost · SHAP | 8000 |
| Backend API | Node.js · Express | 5000 |
| Frontend | React · Vite | 5173 |

---

## Setup — step by step from zero

### 0. Install the prerequisites

Install these first (any recent version is fine):

| Tool | Why | Check it works |
|---|---|---|
| [Node.js](https://nodejs.org) (LTS) | backend + frontend | `node -v` and `npm -v` |
| [Python 3.10+](https://www.python.org/downloads/) | AI service | `python --version` |
| [XAMPP](https://www.apachefriends.org/) | provides MySQL | open the XAMPP Control Panel |

> On Windows, when installing Python tick **"Add Python to PATH"**.

### 1. Get the project

Put the `SprintLens` folder anywhere on your machine and open a terminal **in the project root**
(the folder that contains this README).

### 2. Install all dependencies

One command installs the Node packages for the root, backend and frontend, plus the Python
packages for the AI service:

```bash
npm run install:all
```

<details>
<summary>If that fails, install each part manually</summary>

```bash
npm install
npm install --prefix backend
npm install --prefix frontend
pip install -r ai-service/requirements.txt
```
</details>

### 3. Start MySQL

Open the **XAMPP Control Panel** and click **Start** next to **MySQL**.
(You do not need Apache — only MySQL.)

### 4. Create the database

The whole database — tables **and** sample data — lives in one file:
[database/schema.sql](database/schema.sql). Import it once.

**Option A — command line:**

```bash
"C:/xampp/mysql/bin/mysql.exe" -u root < database/schema.sql
```

**Option B — phpMyAdmin:**
open <http://localhost/phpmyadmin> → **Import** tab → choose `database/schema.sql` → **Go**.

This creates the `sprint_risk_db` database, all tables, and demo accounts whose passwords already
work — so you can log in straight away. (No separate password-seeding step is needed.)

### 5. Configure the backend

Copy the example environment file:

```bash
cp backend/.env.example backend/.env
```

The defaults match a standard XAMPP install (`root` user, no password, database
`sprint_risk_db`), so you usually do not need to change anything. If your MySQL has a root
password, set `DB_PASSWORD` in `backend/.env`.

### 6. Run everything

From the project root:

```bash
npm run dev
```

This runs a preflight check, then starts all three servers in one terminal — each log line is
prefixed `ai`, `api` or `web`. Press **Ctrl+C** once to stop them all.

### 7. Open the app and log in

Go to **<http://localhost:5173>** and log in with any demo account:

| Role | Email | Password |
|---|---|---|
| Admin | admin@demo.com | password123 |
| Project Manager | pm@demo.com | password123 |
| Developer | nimal@demo.com | password123 |
| Developer | kamal@demo.com | password123 |
| Developer | sunil@demo.com | password123 |
| Developer | amara@demo.com | password123 |

That's it — the app is running. 🎉

---

## Everyday commands

| Command | What it does |
|---|---|
| `npm run dev` | preflight, then all three servers together |
| `npm run health` | one-line status of all four layers |
| `npm run stop` | free ports 5000, 5173 and 8000 (leaves MySQL alone) |
| `npm run install:all` | install node + python dependencies everywhere |
| `npm run build` | production build of the frontend |
| `npm run dev:ai` / `dev:api` / `dev:web` | run one layer on its own |

---

## The 5 AI features

| # | Feature | Type | Performance |
|---|---------|------|-------------|
| 1 | Sprint risk prediction | XGBoost + SHAP | ROC-AUC 0.95 |
| 2 | Task prioritization | XGBoost + SHAP | ROC-AUC 0.84 |
| 3 | Workload analysis | Algorithm | — |
| 4 | Developer assignment | Weighted matching | — |
| 5 | Burnout risk | Rule-based | — |

Every feature returns an explanation — that is the point of the project.

---

## Folder structure

```
SprintLens/
├── ai-service/          Python FastAPI — all 5 AI features
│   ├── main.py              API endpoints
│   ├── models.py            the 2 trained ML models + SHAP
│   ├── analytics.py         workload / assignment / burnout
│   └── artifacts/           trained model files (.joblib)
├── database/
│   └── schema.sql       the complete database (schema + sample data)
├── backend/             Node/Express REST API (auth, CRUD, AI proxy routes)
├── frontend/            React app (5 screens + developer view)
└── scripts/             preflight and health checks used by npm run dev
```

## Troubleshooting (quick)

| Symptom | Fix |
|---|---|
| Login always says "Invalid email or password" | make sure `database/schema.sql` was imported into the running MySQL |
| Backend exits with `[db] CONNECTION FAILED` | MySQL is not running, or `backend/.env` is wrong |
| `AI service is not reachable at http://localhost:8000` | the `ai` (uvicorn) layer is not running |
| `EADDRINUSE :5000` or `Port 5173 is in use` | a previous run is still going — `npm run stop`, then `npm run dev` |

Full details, the complete API reference and deeper troubleshooting are in **[SETUP.md](SETUP.md)**.
