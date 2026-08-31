"""End-to-end test of all five features through the FastAPI app."""
import json
from fastapi.testclient import TestClient
import main

c = TestClient(main.app)
def show(title, r):
    print("\n" + "="*70); print(title); print("="*70)
    assert r.status_code == 200, (r.status_code, r.text[:400])
    print(json.dumps(r.json(), indent=2)[:1400])

# health
show("HEALTH", c.get("/health"))

# 1. sprint risk — an over-committed sprint with scope creep
show("1. SPRINT RISK", c.post("/predict/sprint-risk", json={
    "planday": 14, "no_issue_starttime": 12, "vel_starttime": 40,
    "no_issue_added": 5, "vel_added": 13, "no_issue_removed": 0, "vel_removed": 0,
    "no_issuetodo": 8, "vel_todo": 26, "no_issueinprogress": 3, "vel_inprogress": 9,
    "no_issuedone": 4, "vel_done": 11, "no_admin": 2, "no_teammember": 5}))

# 2a. single task priority
show("2a. TASK PRIORITY (single)", c.post("/predict/task-priority", json={
    "id": 1, "title": "Payment gateway integration", "type": "Bug",
    "no_comment": 14, "no_issuelink": 3, "no_blocking": 2, "no_blockedby": 0,
    "no_priority_change": 2, "no_des_change": 1, "gunning_fog": "hard"}))

# 2b. rank several tasks
show("2b. PRIORITIZE (ranked)", c.post("/predict/prioritize", json=[
    {"id":1,"title":"Payment gateway integration","type":"Bug","no_comment":14,
     "no_blocking":3,"no_priority_change":2,"gunning_fog":"hard"},
    {"id":2,"title":"User login page","type":"Story","no_comment":3,"gunning_fog":"easy"},
    {"id":3,"title":"Fix typo in footer","type":"Improvement","no_comment":0,"gunning_fog":"easy"},
]))

DEVS = [
 {"id":"d1","name":"Nimal","capacity_points":20,"availability":1.0,"assigned_points":0,
  "skills":["python","api"],"experience":{"bug":6,"story":3}},
 {"id":"d2","name":"Kamal","capacity_points":20,"availability":0.6,"assigned_points":0,
  "skills":["react","css"],"experience":{"story":8}},
 {"id":"d3","name":"Sunil","capacity_points":25,"availability":1.0,"assigned_points":0,
  "skills":["python","react","sql"],"experience":{"task":4,"bug":2}},
]

# 3. workload analysis
show("3. WORKLOAD ANALYSIS", c.post("/analyze/workload", json={
 "developers":[{**d,"assigned_points":0} for d in DEVS],
 "tasks":[
   {"id":1,"story_points":13,"assignee_id":"d1","status":"todo"},
   {"id":2,"story_points":8,"assignee_id":"d1","status":"in progress"},
   {"id":3,"story_points":5,"assignee_id":"d2","status":"todo"},
   {"id":4,"story_points":3,"assignee_id":"d3","status":"done"},
 ], "sprint_days":10}))

# 4. developer assignment
show("4. DEVELOPER ASSIGNMENT", c.post("/suggest/assignments", json={
 "tasks":[
   {"id":10,"title":"Build REST endpoint","type":"task","story_points":8,
    "required_skills":["python","api"],"priority":"High"},
   {"id":11,"title":"Dashboard UI","type":"story","story_points":5,
    "required_skills":["react","css"],"priority":"Medium"},
 ],
 "developers":DEVS}))

# 5. burnout detection
show("5. BURNOUT DETECTION", c.post("/detect/burnout", json={"developers":[
 {"id":"d1","name":"Nimal","sprints":[
   {"sprint_id":1,"utilisation":1.15,"overtime_hours":9,"completed_points":22,"planned_points":26},
   {"sprint_id":2,"utilisation":1.25,"overtime_hours":11,"completed_points":21,"planned_points":28},
   {"sprint_id":3,"utilisation":1.30,"overtime_hours":12,"completed_points":19,"planned_points":30},
   {"sprint_id":4,"utilisation":1.35,"overtime_hours":14,"completed_points":18,"planned_points":32}]},
 {"id":"d2","name":"Kamal","sprints":[
   {"sprint_id":1,"utilisation":0.8,"overtime_hours":0,"completed_points":16,"planned_points":18},
   {"sprint_id":2,"utilisation":0.75,"overtime_hours":1,"completed_points":15,"planned_points":16},
   {"sprint_id":3,"utilisation":0.85,"overtime_hours":0,"completed_points":17,"planned_points":18},
   {"sprint_id":4,"utilisation":0.9,"overtime_hours":2,"completed_points":18,"planned_points":19}]},
]}))

print("\n\nALL 5 FEATURES PASSED")
