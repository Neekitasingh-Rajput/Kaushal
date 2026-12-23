# Kaushal (कौशल): skills, training and competency

A MERN application that turns training into **verified** capability.

## The problem

Organisations often record that someone attended training, and treat that as proof they can do
the job. When a procedure or a role changes, nobody can quickly say who is affected. Kaushal
keeps course completion, assessment, practical verification and expiry apart, and shows the
evidence behind every "competent".

## Core features

- Role-based access for administrator, trainer, employee and evaluator
- Versioned training modules with review and publishing, and prerequisite-locked learning paths
- Assessments with attempt history, remediation and written-answer review
- Competency matrix (levels 0 to 4), practical verification, quarterly evaluations
- Impact Engine: preview who a change affects before applying it
- Notifications and an audit trail
- Supporting reports: KPIs, site usage and CSV export

## User workflows

| Who | Workflow |
|---|---|
| Administrator | Add employee (path assigned automatically), publish modules, run impact analysis, approve evaluations |
| Trainer | Draft a module, submit it, mark written answers, grant another attempt |
| Employee | Read lessons, take the assessment, see gaps, certificates and feedback |
| Evaluator | Verify practical skills with evidence, rate employees each quarter |

**Stack:** MongoDB, Express 5, React 19, Node.js, Mongoose, zod, JWT, Bootstrap 5, Recharts, Vite.

## Install these once

| Tool | Version | Notes |
|---|---|---|
| Node.js | 22.12 or newer (24 LTS recommended) | https://nodejs.org |
| MongoDB Community Server | 8.0 or newer | Install it as a service so it starts by itself |
| MongoDB Compass | any | Optional, to look at the data |
| VS Code | any | |

## Run it

1. Unzip, then in VS Code choose **File > Open Folder** and pick `kaushal`.
2. Make sure MongoDB is running (see Troubleshooting). Compass should connect to
   `mongodb://127.0.0.1:27017`.
3. Open a terminal in VS Code (**Terminal > New Terminal**) and run:

```bash
npm run setup    # installs packages and creates server/.env
npm run seed     # creates the database and demo data
npm run dev      # starts the API and the web app
```

4. Open http://localhost:5173

No migration step is needed: seeding creates the `kaushal` database, collections and indexes.
**`npm run seed` erases the database first**, so do not run it on data you want to keep.

## Demo sign-ins

Password for every demo account: `Demo@12345`

| Role | Email |
|---|---|
| Administrator | admin@kaushal.local |
| Trainer | trainer@kaushal.local, trainer2@kaushal.local |
| Evaluator | evaluator@kaushal.local, evaluator2@kaushal.local, evaluator3@kaushal.local |
| Employee | aarav@kaushal.local (also diya, kabir, ananya and others) |

The sign-in page has buttons that fill these in during development.

## A ten-minute tour

1. **Admin > Employees**: add a person and see the learning path assigned automatically.
2. **Admin > Impact analysis > Updated training module**: preview the ESD Control Basics change, then apply it.
3. **Employee (aarav) > My learning**: the retraining appears. Read and take the assessment.
4. **Evaluator > Verifications**: approve a practical skill with evidence.
5. **Evaluator > Evaluations**, then **Admin > Evaluation cycles** to approve.
6. **Admin > Reports** (optional): KPI reports and site usage.

Due dates, certificates and revalidation are checked when the server starts, every 24 hours,
and from **Assignments > Run due checks**.

## Commands

| Command | Does |
|---|---|
| `npm run dev` | API on port 5000, web app on port 5173 |
| `npm test` | Backend tests (separate `kaushal_test` database) |
| `npm run lint` | Code checks |
| `npm run build` | Production build of the web app |
| `npm run seed` | Reset to demo data |

## Architecture

```
Browser (React, React Router, Bootstrap, Recharts)
   |  /api/v1, JSON, session in an httpOnly cookie
Express: routes > authenticate > authorize > validate (zod) > controllers > services
   |
MongoDB (Mongoose models, aggregation pipelines)     uploads/ for lesson files
```

| Folder | Contents |
|---|---|
| `server/routes` | Every endpoint and which roles may call it |
| `server/controllers` | Request handling and ownership checks |
| `server/services` | Business rules and analytics; `rules.js` has the pure ones |
| `server/models` | Database schema |
| `server/seed`, `server/tests` | Demo data and tests |
| `client/src` | `pages`, `components`, `layouts`, `context`, `hooks`, `services`, `styles` |

**Errors and validation:** every request body is checked with zod; one error handler returns
`{ success: false, error: { message } }` with a matching status code; pages show loading, empty
and error states. **Security:** bcrypt hashes, httpOnly SameSite cookie, server-side role
checks, login rate limit, answers never sent to learners, upload limits.

## Competency Impact Engine

`server/services/impactService.js`. For an **updated module** it finds everyone assigned, and for
a major change creates retraining and flags dependent skills for revalidation. For a **new role
requirement** it compares each holder's effective level (expired counts as 0) with the new one.
**Preview never writes**; apply repeats the analysis, then creates the work and audit entries.

## Documentation

- [Database design](docs/DATABASE.md)
- [Reports and KPI definitions](docs/ANALYTICS.md)
- [Testing and fixed bugs](docs/TESTING.md)
- [Use of AI tools](docs/AI_USAGE.md)
- Screenshots in [docs/screenshots](docs/screenshots)

## Known limitations

- No email notifications or password reset.
- No practical-checklist question type; the evaluator records evidence as text.
- No separate training-rules screen. Recurrence comes from "valid for N months" plus the daily check.
- An administrator can publish a module they wrote. Trainers cannot publish.
- Any evaluator can decide any pending verification or review written answers.
- Lists are paged in the browser and analytics are calculated on request: fine for hundreds of
  employees, not tens of thousands.
- The late-risk score is a scorecard, not a trained model. KPI targets are examples.
- Demo history and traffic are synthetic.
- Related writes do not use transactions. Uploads are not virus-scanned.
- Not hardened or configured for internet hosting. Not tested on Safari or Firefox.

## Future vision

Email reminders, observation checklists, second-person approval, bulk import, manager dashboards,
single sign-on, a trained and validated late-risk model, pre-computed analytics, server-side
paging and transactions on a replica set.

## Troubleshooting

| Problem | Fix |
|---|---|
| "Cannot connect to MongoDB" | Start it. Windows: open Services and start **MongoDB Server**. macOS: `brew services start mongodb-community@8.0`. Linux: `sudo systemctl start mongod` |
| PowerShell says scripts are disabled | Use a Command Prompt terminal in VS Code, or run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` |
| Port 5000 is in use (common on macOS) | Set `PORT=5050` in `server/.env` and change the proxy address in `client/vite.config.js` |
| Sign-in fails for demo accounts | Run `npm run seed` again |
| "Too many attempts" | Wait 15 minutes or restart the server |
