"""
main.py
-------
REST API for the AI/ML layer of SprintLens.
Your backend (or React app) calls these endpoints; every response includes
an explanation.

Run:  uvicorn main:app --reload --port 8000
Docs: http://localhost:8000/docs
"""
from typing import List, Dict, Any, Optional
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

import models as M
import analytics as A

app = FastAPI(title="SprintLens AI Service", version="1.0.0",
              description="Sprint risk prediction, task prioritization, developer "
                          "assignment, workload analysis and burnout detection — "
                          "each with an explanation.")

app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_credentials=True,
                   allow_methods=["*"], allow_headers=["*"])

# ---------------- schemas ----------------
class SprintIn(BaseModel):
    planday: float = 10
    no_issue_starttime: float = 0
    vel_starttime: float = 0
    no_issue_added: float = 0
    vel_added: float = 0
    no_issue_removed: float = 0
    vel_removed: float = 0
    no_issuetodo: float = 0
    vel_todo: float = 0
    no_issueinprogress: float = 0
    vel_inprogress: float = 0
    no_issuedone: float = 0
    vel_done: float = 0
    no_admin: float = 1
    no_teammember: float = 5

class TaskIn(BaseModel):
    id: Optional[Any] = None
    title: Optional[str] = None
    type: Optional[str] = "Task"
    story_points: Optional[float] = 0
    assignee_id: Optional[Any] = None
    status: Optional[str] = "todo"
    required_skills: Optional[List[str]] = None
    no_comment: Optional[float] = 0
    no_issuelink: Optional[float] = 0
    no_blocking: Optional[float] = 0
    no_blockedby: Optional[float] = 0
    no_priority_change: Optional[float] = 0
    no_des_change: Optional[float] = 0
    no_fixversion_change: Optional[float] = 0
    no_affectversion: Optional[float] = 0
    no_fixversion: Optional[float] = 0
    gunning_fog: Optional[Any] = "medium"

class DeveloperIn(BaseModel):
    id: Any
    name: Optional[str] = None
    capacity_points: float = 20
    availability: float = 1.0
    assigned_points: float = 0
    skills: Optional[List[str]] = None
    experience: Optional[Dict[str, float]] = None

class WorkloadIn(BaseModel):
    developers: List[DeveloperIn]
    tasks: List[TaskIn]
    sprint_days: int = 10

class AssignIn(BaseModel):
    tasks: List[TaskIn]
    developers: List[DeveloperIn]

class SprintHistory(BaseModel):
    sprint_id: Optional[Any] = None
    utilisation: float = 0
    overtime_hours: float = 0
    completed_points: float = 0
    planned_points: float = 1

class DevHistory(BaseModel):
    id: Any
    name: Optional[str] = None
    sprints: List[SprintHistory] = Field(default_factory=list)

class BurnoutIn(BaseModel):
    developers: List[DevHistory]

# ---------------- endpoints ----------------
@app.get("/health")
def health():
    return {"status": "ok",
            "features": ["sprint_risk", "task_prioritization",
                         "developer_assignment", "workload_analysis", "burnout_detection"]}

@app.post("/predict/sprint-risk")
def sprint_risk(sprint: SprintIn):
    """FEATURE 1 — predict whether a sprint will miss its commitment, with SHAP explanation."""
    return M.predict_sprint_risk(sprint.model_dump())

@app.post("/predict/task-priority")
def task_priority(task: TaskIn):
    """FEATURE 2a — predict the priority of a single task, with SHAP explanation."""
    return M.predict_task_priority(task.model_dump())

@app.post("/predict/prioritize")
def prioritize(tasks: List[TaskIn]):
    """FEATURE 2b — rank a list of tasks by predicted priority."""
    return M.prioritize_tasks([t.model_dump() for t in tasks])

@app.post("/analyze/workload")
def workload(payload: WorkloadIn):
    """FEATURE 3 — load per developer, imbalance score and overload alerts."""
    return A.analyze_workload([d.model_dump() for d in payload.developers],
                              [t.model_dump() for t in payload.tasks],
                              payload.sprint_days)

@app.post("/suggest/assignments")
def assignments(payload: AssignIn):
    """FEATURE 4 — suggest the best developer for each task, with reasons."""
    return A.suggest_assignments([t.model_dump() for t in payload.tasks],
                                 [d.model_dump() for d in payload.developers])

@app.post("/detect/burnout")
def burnout(payload: BurnoutIn):
    """FEATURE 5 — flag developers at risk of burnout from sustained overload."""
    return A.detect_burnout([d.model_dump() for d in payload.developers])
