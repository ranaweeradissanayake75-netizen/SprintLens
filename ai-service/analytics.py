"""
analytics.py
------------
The three non-ML AI components of the system. These operate on the
application's OWN data (developers, tasks, assignments), which the public
research dataset does not contain, so they are implemented as transparent
algorithmic components rather than trained models.

Every function returns a result PLUS a human-readable explanation, so the
Explainable-AI requirement holds across all five features.
"""
from __future__ import annotations
from typing import List, Dict, Any
import math

# ----------------------------------------------------------------------
# 3. WORKLOAD ANALYSIS
# ----------------------------------------------------------------------
def analyze_workload(developers: List[Dict[str, Any]],
                     tasks: List[Dict[str, Any]],
                     sprint_days: int = 10) -> Dict[str, Any]:
    """
    developers: [{id, name, capacity_points, availability(0-1)}]
    tasks:      [{id, title, story_points, assignee_id, status}]
    Returns load per developer, a balance score, and overload alerts.
    """
    by_dev = {d["id"]: {"developer_id": d["id"], "name": d.get("name", str(d["id"])),
                        "capacity": max(1e-6, d.get("capacity_points", 20) * d.get("availability", 1.0)),
                        "assigned_points": 0.0, "task_count": 0,
                        "open_points": 0.0} for d in developers}

    for t in tasks:
        a = t.get("assignee_id")
        if a in by_dev:
            pts = float(t.get("story_points") or 0)
            by_dev[a]["assigned_points"] += pts
            by_dev[a]["task_count"] += 1
            if str(t.get("status", "")).lower() not in ("done", "closed", "resolved"):
                by_dev[a]["open_points"] += pts

    rows = []
    for d in by_dev.values():
        # Utilisation reflects work that is still open (remaining), so completing
        # a task lowers the developer's load. Points already done no longer count.
        util = d["open_points"] / d["capacity"]
        if util > 1.15:   level = "Overloaded"
        elif util > 0.85: level = "At capacity"
        elif util < 0.5:  level = "Underutilised"
        else:             level = "Balanced"
        d["utilisation"] = round(util, 3)
        d["level"] = level
        # Explanation names both figures: the open work that drives utilisation and
        # the total assigned, so the number can be traced back to the board.
        d["explanation"] = (
            f"{d['name']} has {d['open_points']:.0f} points of open work "
            f"(of {d['assigned_points']:.0f} assigned) against a capacity of "
            f"{d['capacity']:.0f} ({util*100:.0f}% utilisation) across {d['task_count']} task(s)."
        )
        rows.append(d)

    utils = [r["utilisation"] for r in rows] or [0.0]
    mean_u = sum(utils) / len(utils)
    var = sum((u - mean_u) ** 2 for u in utils) / len(utils)
    std = math.sqrt(var)
    # 0 = perfectly even, 1 = extremely uneven
    imbalance = round(min(1.0, std / mean_u if mean_u > 0 else 0.0), 3)

    alerts = [{"developer_id": r["developer_id"], "name": r["name"],
               "severity": "high" if r["utilisation"] > 1.4 else "medium",
               "message": f"{r['name']} is overloaded at {r['utilisation']*100:.0f}% of capacity."}
              for r in rows if r["level"] == "Overloaded"]

    if imbalance < 0.15:
        summary = "Work is distributed evenly across the team."
    elif imbalance < 0.35:
        summary = "Work is broadly balanced, with some variation between developers."
    else:
        summary = "Work is unevenly distributed; some developers carry much more than others."

    return {
        "developers": sorted(rows, key=lambda r: -r["utilisation"]),
        "team_mean_utilisation": round(mean_u, 3),
        "imbalance_score": imbalance,
        "alerts": alerts,
        "explanation": summary,
    }


# ----------------------------------------------------------------------
# 4. DEVELOPER ASSIGNMENT
# ----------------------------------------------------------------------
def suggest_assignments(tasks: List[Dict[str, Any]],
                        developers: List[Dict[str, Any]],
                        priority_lookup: Dict[Any, str] | None = None) -> Dict[str, Any]:
    """
    Suggests the best developer for each unassigned task using a transparent
    weighted score:  skill match (50%), spare capacity (35%), past experience
    with this task type (15%).  Higher-priority tasks are assigned first.
    """
    priority_rank = {"High": 0, "Medium": 1, "Low": 2}
    def prio(t):
        p = (priority_lookup or {}).get(t.get("id")) or t.get("priority", "Medium")
        return priority_rank.get(p, 1)

    # running load so suggestions don't all pile onto one person
    load = {d["id"]: float(d.get("assigned_points", 0)) for d in developers}
    cap  = {d["id"]: max(1e-6, d.get("capacity_points", 20) * d.get("availability", 1.0))
            for d in developers}

    suggestions = []
    for t in sorted(tasks, key=prio):
        req = {s.lower() for s in (t.get("required_skills") or [])}
        ttype = str(t.get("type", "")).lower()
        pts = float(t.get("story_points") or 0)

        scored = []
        for d in developers:
            skills = {s.lower() for s in (d.get("skills") or [])}
            skill_match = (len(req & skills) / len(req)) if req else 0.5
            spare = max(0.0, 1.0 - (load[d["id"]] + pts) / cap[d["id"]])
            exp = d.get("experience", {}) or {}
            total_exp = sum(exp.values()) or 1
            type_exp = min(1.0, (exp.get(ttype, 0) / total_exp) * 2)

            score = 0.50 * skill_match + 0.35 * spare + 0.15 * type_exp
            reasons = []
            if req:
                matched = sorted(req & skills)
                reasons.append(f"matches {len(matched)}/{len(req)} required skill(s)"
                               + (f" ({', '.join(matched)})" if matched else ""))
            reasons.append(f"{spare*100:.0f}% spare capacity after this task")
            if type_exp > 0:
                reasons.append(f"has prior experience with '{ttype}' tasks")
            scored.append({"developer_id": d["id"], "name": d.get("name", str(d["id"])),
                           "score": round(score, 3),
                           "skill_match": round(skill_match, 3),
                           "spare_capacity": round(spare, 3),
                           "type_experience": round(type_exp, 3),
                           "reasons": reasons})

        scored.sort(key=lambda s: -s["score"])
        best = scored[0] if scored else None
        if best:
            load[best["developer_id"]] += pts
            suggestions.append({
                "task_id": t.get("id"), "task_title": t.get("title"),
                "suggested_developer_id": best["developer_id"],
                "suggested_developer": best["name"],
                "match_score": best["score"],
                "explanation": f"{best['name']} is suggested because this developer " + "; ".join(best["reasons"]) + ".",
                "alternatives": scored[1:3],
            })

    return {"suggestions": suggestions,
            "method": "weighted match: skills 50%, spare capacity 35%, task-type experience 15%"}


# ----------------------------------------------------------------------
# 5. BURNOUT DETECTION
# ----------------------------------------------------------------------
def detect_burnout(developer_history: List[Dict[str, Any]]) -> Dict[str, Any]:
    """
    developer_history: [{id, name, sprints:[{sprint_id, utilisation, overtime_hours,
                          completed_points, planned_points}]}]
    Flags sustained overload rather than a single busy sprint.
    """
    results = []
    for d in developer_history:
        sprints = d.get("sprints", [])
        if not sprints:
            continue
        recent = sprints[-4:]                      # look at the last 4 sprints
        utils = [float(s.get("utilisation", 0)) for s in recent]
        overtime = [float(s.get("overtime_hours", 0)) for s in recent]

        consecutive_over = 0
        for u in reversed(utils):
            if u > 1.0: consecutive_over += 1
            else: break

        avg_util = sum(utils) / len(utils)
        avg_ot = sum(overtime) / len(overtime)
        # completion drop: are they finishing less of what they plan?
        rates = [ (float(s.get("completed_points",0)) / float(s.get("planned_points") or 1))
                  for s in recent ]
        trend = (rates[-1] - rates[0]) if len(rates) > 1 else 0.0

        score = 0.0; factors = []
        if consecutive_over >= 3:
            score += 0.40; factors.append(f"over capacity for {consecutive_over} consecutive sprints")
        elif consecutive_over == 2:
            score += 0.22; factors.append("over capacity for 2 consecutive sprints")
        if avg_util > 1.2:
            score += 0.25; factors.append(f"average utilisation {avg_util*100:.0f}%")
        elif avg_util > 1.0:
            score += 0.12; factors.append(f"average utilisation {avg_util*100:.0f}%")
        if avg_ot > 8:
            score += 0.20; factors.append(f"averaging {avg_ot:.0f} overtime hours per sprint")
        elif avg_ot > 4:
            score += 0.10; factors.append(f"averaging {avg_ot:.0f} overtime hours per sprint")
        if trend < -0.15:
            score += 0.15; factors.append("declining completion rate despite high load")

        score = round(min(1.0, score), 3)
        level = "High" if score >= 0.6 else "Medium" if score >= 0.3 else "Low"
        results.append({
            "developer_id": d.get("id"), "name": d.get("name", str(d.get("id"))),
            "burnout_risk_score": score, "risk_level": level,
            "contributing_factors": factors,
            "explanation": (f"{d.get('name')} shows {level.lower()} burnout risk"
                            + (": " + "; ".join(factors) + "." if factors
                               else " — workload has stayed within capacity.")),
            "recommendation": ("Redistribute work and reduce next sprint's commitment." if level=="High"
                               else "Monitor workload in the next sprint." if level=="Medium"
                               else "No action needed."),
        })
    results.sort(key=lambda r: -r["burnout_risk_score"])
    return {"developers": results,
            "method": "rule-based on sustained utilisation, overtime and completion trend over the last 4 sprints"}
