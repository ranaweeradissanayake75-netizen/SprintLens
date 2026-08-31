# AI Service — SprintLens

The complete AI/ML layer for the project. All **five features** work and every
response includes an explanation.

## Run it

```bash
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

Open **http://localhost:8000/docs** for interactive API docs (test every endpoint there).

## The five features

| # | Feature | Endpoint | How it works |
|---|---------|----------|--------------|
| 1 | Sprint risk prediction | `POST /predict/sprint-risk` | XGBoost model + SHAP |
| 2 | Task prioritization | `POST /predict/task-priority`, `POST /predict/prioritize` | XGBoost model + SHAP |
| 3 | Workload analysis | `POST /analyze/workload` | Utilisation + imbalance algorithm |
| 4 | Developer assignment | `POST /suggest/assignments` | Weighted matching (skills 50%, capacity 35%, experience 15%) |
| 5 | Burnout detection | `POST /detect/burnout` | Sustained-overload rules over last 4 sprints |

`GET /health` returns service status.

## Files

- `main.py` — FastAPI app and all endpoints
- `models.py` — loads the two trained ML models, produces SHAP explanations
- `analytics.py` — workload, assignment and burnout logic
- `artifacts/` — the trained models (`risk_model.joblib`, `priority_model.joblib`) and metadata
- `test_all.py` — end-to-end test of all five features (`python test_all.py`)

## Connecting your web app

Your backend calls these endpoints over HTTP and passes the JSON straight to the
frontend. Example:

```javascript
const res = await fetch("http://localhost:8000/predict/sprint-risk", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(sprintFeatures)
});
const data = await res.json();
// data.risk_probability, data.risk_level, data.top_factors, data.explanation
```

CORS is already enabled for all origins (tighten this before deployment).

## Model performance

| Model | Data | Result |
|-------|------|--------|
| Sprint risk | 3,817 real sprints | Accuracy 0.89, F1 0.90, ROC-AUC 0.95 |
| Task priority | 55,280 real tasks | Accuracy 0.70, macro-F1 0.63, ROC-AUC 0.84 |

Both trained on the Choetkiertikul et al. (2017) IEEE TSE dataset (Apache, JBoss,
JIRA, MongoDB, Spring).

Features 3–5 are algorithmic rather than trained models, because the public
dataset contains no developer/assignee information. They compute directly from
your own application's data (developers, capacities, assignments), which means
they work immediately with real users and their logic is fully transparent —
an advantage for the explainability goal of the project.
