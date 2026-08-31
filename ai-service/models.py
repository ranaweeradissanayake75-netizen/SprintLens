"""
models.py
---------
Loads the two trained ML models (sprint risk, task priority) and returns
predictions together with SHAP-based explanations.
"""
from __future__ import annotations
import json, os
from typing import List, Dict, Any
import numpy as np
import pandas as pd
import joblib
import shap

BASE = os.path.dirname(os.path.abspath(__file__))

def _load(name):
    return joblib.load(os.path.join(BASE, "artifacts", name))

def _meta(name):
    with open(os.path.join(BASE, "artifacts", name)) as f:
        return json.load(f)

# ---- loaded once at import ----
risk_model      = _load("risk_model.joblib")
risk_features   = _meta("risk_metadata.json")["features"]
risk_explainer  = shap.TreeExplainer(risk_model)

prio_model      = _load("priority_model.joblib")
_pm             = _meta("priority_metadata.json")
prio_features   = _pm["features"]
prio_classes    = _pm["classes"]           # ["Low","Medium","High"]
prio_explainer  = shap.TreeExplainer(prio_model)

# friendly names so explanations read in plain language
FRIENDLY = {
 "planday":"sprint length (days)","no_issue_starttime":"issues at sprint start",
 "vel_starttime":"velocity committed at start","no_issue_added":"issues added mid-sprint",
 "vel_added":"work added mid-sprint","no_issue_removed":"issues removed",
 "vel_removed":"work removed","no_issuetodo":"issues still to do","vel_todo":"work still to do",
 "no_issueinprogress":"issues in progress","vel_inprogress":"work in progress",
 "no_issuedone":"issues completed","vel_done":"work completed",
 "no_admin":"admins on the board","no_teammember":"team members",
 "no_comment":"comments on the task","no_issuelink":"linked issues",
 "no_blocking":"tasks this blocks","no_blockedby":"tasks blocking this",
 "no_priority_change":"priority changes","no_des_change":"description changes",
 "no_fixversion_change":"fix-version changes","no_affectversion":"affected versions",
 "no_fixversion":"fix versions","gunning_fog":"description complexity",
}
def _nice(f):
    if f.startswith("type_"): return f"task type '{f[5:]}'"
    return FRIENDLY.get(f, f.replace("_", " "))


# ---------------- 1. SPRINT RISK ----------------
def predict_sprint_risk(sprint: Dict[str, Any], top_k: int = 5) -> Dict[str, Any]:
    X = pd.DataFrame([{f: sprint.get(f, 0) for f in risk_features}])[risk_features].fillna(0)
    proba = float(risk_model.predict_proba(X)[:, 1][0])
    level = "High" if proba >= 0.7 else "Medium" if proba >= 0.4 else "Low"

    sv = risk_explainer.shap_values(X)
    sv = np.asarray(sv)[0] if not isinstance(sv, list) else np.asarray(sv[1])[0]
    contrib = pd.Series(sv, index=risk_features)
    top = contrib.reindex(contrib.abs().sort_values(ascending=False).index)[:top_k]

    factors = [{
        "feature": f, "label": _nice(f), "value": float(X.iloc[0][f]),
        "impact": round(float(v), 4),
        "direction": "increases risk" if v > 0 else "reduces risk",
    } for f, v in top.items()]

    up = [f["label"] for f in factors if f["impact"] > 0][:3]
    text = (f"This sprint is predicted {'AT RISK' if proba>=0.5 else 'ON TRACK'} "
            f"({proba*100:.0f}% risk). ")
    text += ("The main factors increasing risk are " + ", ".join(up) + "."
             if up else "No strong risk factors were found.")

    return {"risk_probability": round(proba, 3), "prediction": "at-risk" if proba >= 0.5 else "on-track",
            "risk_level": level, "top_factors": factors, "explanation": text}


# ---------------- 2. TASK PRIORITY ----------------
def predict_task_priority(task: Dict[str, Any], top_k: int = 4) -> Dict[str, Any]:
    row = {f: 0 for f in prio_features}
    for k, v in task.items():
        if k in row: row[k] = v
    # map categorical inputs
    if "gunning_fog" in row and isinstance(task.get("gunning_fog"), str):
        row["gunning_fog"] = {"easy": 0, "medium": 1, "hard": 2}.get(task["gunning_fog"].lower(), 1)
    tt = task.get("type")
    if tt and f"type_{tt}" in row: row[f"type_{tt}"] = 1

    X = pd.DataFrame([row])[prio_features].fillna(0)
    proba = prio_model.predict_proba(X)[0]
    cls = int(np.argmax(proba))
    label = prio_classes[cls]

    sv = prio_explainer.shap_values(X)
    arr = np.asarray(sv[cls])[0] if isinstance(sv, list) else np.asarray(sv)[0, :, cls]
    contrib = pd.Series(arr, index=prio_features)
    top = contrib.reindex(contrib.abs().sort_values(ascending=False).index)[:top_k]

    factors = [{
        "feature": f, "label": _nice(f), "value": float(X.iloc[0][f]),
        "impact": round(float(v), 4),
        "direction": f"supports {label} priority" if v > 0 else f"argues against {label} priority",
    } for f, v in top.items()]

    up = [f["label"] for f in factors if f["impact"] > 0][:3]
    text = f"Predicted priority: {label} ({proba[cls]*100:.0f}% confidence). "
    text += ("Mainly because of " + ", ".join(up) + "." if up else "")

    return {"priority": label, "priority_score": cls,
            "confidence": round(float(proba[cls]), 3),
            "class_probabilities": {prio_classes[i]: round(float(p), 3) for i, p in enumerate(proba)},
            "top_factors": factors, "explanation": text}


def prioritize_tasks(tasks: List[Dict[str, Any]]) -> Dict[str, Any]:
    """Rank a list of tasks by predicted priority (and confidence within a class)."""
    out = []
    for t in tasks:
        r = predict_task_priority(t)
        r["task_id"] = t.get("id"); r["title"] = t.get("title")
        out.append(r)
    out.sort(key=lambda r: (-r["priority_score"], -r["confidence"]))
    for i, r in enumerate(out, 1): r["rank"] = i
    return {"ranked_tasks": out}
