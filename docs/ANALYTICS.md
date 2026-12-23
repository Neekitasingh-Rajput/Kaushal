# Analytics

All figures are calculated from the database when a page opens. **The demo history and demo
traffic are synthetic** (`server/seed/history.js`), so they show how the analysis works and
say nothing about any real workforce.

## The four questions

| Kind | Question | Where |
|---|---|---|
| Descriptive | What happened? | KPIs, monthly trends, web traffic |
| Diagnostic | Where and why? | Department filter, competency heatmap, assessment difficulty, funnels |
| Predictive | What is coming? | Late-risk score, certificate expiry forecast |
| Prescriptive | What should we do? | Impact analysis recommended actions, training to close each gap |

## KPI dictionary

| KPI | Definition | Target | Period |
|---|---|---|---|
| On-time completion | completed by the due date / completed | at least 90% | selected months |
| First-attempt pass rate | passed first attempts / graded first attempts | at least 80% | selected months |
| Median days to complete | middle value of completion date minus assignment date | at most 21 | selected months |
| Overdue rate | open and past due / open | at most 10% | today |
| Mandatory completion | completed mandatory / all mandatory | at least 95% | today |
| Competency coverage | requirements met / requirements | at least 85% | today |

Targets are example values; set real ones with the business (`server/services/biService.js`).
A KPI with no data shows a dash, never a zero.

## Late-risk score

A transparent scorecard from 0 to 100: already overdue +50, due within 7 days +30, not started
+20, failed an attempt +15, late before (25% or more of completions) up to +30. It is **not a
trained model** and has not been validated against outcomes. With enough real history, a
logistic regression could be fitted on the training export and compared with this baseline.

## Web analytics

Collected first-party, one event per page change.

| Metric | Definition |
|---|---|
| Session | one browser tab (random id in session storage) |
| Page views | events |
| Bounce rate | sessions with a single page view / sessions |
| Pages per session | views / sessions |
| Average visit | first to last view, sessions with two or more views |
| Visitor journey | sessions that saw home, then also sign in, then also the app |

**Privacy:** no IP address, query string, typed text or third-party cookie. Record ids in paths
are replaced with `:id`. Signed-in views carry the user id and role. The browser's "Do Not
Track" setting is respected, and events expire after 180 days. A real deployment should also
tell users about this and check the applicable data protection law.

## Using the data elsewhere

Administrators can download `training`, `competency` and `web` as CSV.

```python
import pandas as pd

df = pd.read_csv("kaushal-training.csv", parse_dates=["assignedOn", "dueOn", "completedOn"])
print(df.groupby("department")["onTime"].mean())
```

The same files load into Power BI, Tableau or Excel.
