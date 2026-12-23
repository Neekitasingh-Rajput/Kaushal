# Kaushal: skills, training and competency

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

## Screenshots

### Landing page

![Landing page](docs/screenshots/01-landing.png)

### Administrator dashboard

![Administrator dashboard](docs/screenshots/03-admin-dashboard.png)

### Training modules

![Training modules](docs/screenshots/05-modules.png)

### Impact analysis

![Impact analysis](docs/screenshots/08-impact-analysis.png)

### Employee learning

![Employee learning](docs/screenshots/10-my-learning.png)

### Quarterly evaluation

![Quarterly evaluation](docs/screenshots/14-evaluation.png)

All screens: [docs/screenshots](docs/screenshots)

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

Kaushal is a three-tier application: a React single-page app, a REST API built with Express, and
a MongoDB database. Everything runs on one computer, with no paid or cloud services.

### System overview

```mermaid
flowchart TB
  subgraph Client["Client: React 19 and Vite, port 5173"]
    Pages["Pages and role-based layout"] --> State["Auth and toast context, useFetch hook"]
    State --> Axios["One Axios instance"]
  end
  subgraph Server["Server: Node.js and Express 5, port 5000"]
    Routes["Routes"] --> Guard["Authenticate, authorize, validate"]
    Guard --> Controllers["Controllers"]
    Controllers --> Services["Services: business rules"]
    Jobs["Daily checks"] --> Services
  end
  subgraph Data["Storage"]
    DB[("MongoDB")]
    Files["uploads folder"]
  end
  Axios -- "/api/v1, JSON, httpOnly cookie" --> Routes
  Controllers --> DB
  Services --> DB
  Controllers --> Files
```

In development, Vite forwards `/api` to port 5000, so the browser sees a single origin and the
session cookie works without extra setup.

### Layers and their responsibilities

| Layer | Location | Does | Does not |
|---|---|---|---|
| Pages and components | `client/src` | Show data, collect input, handle loading, empty and error states | Decide permissions or business rules |
| Routes | `server/routes` | Map each URL to its allowed roles, validator and controller | Contain logic |
| Middleware | `server/middleware` | Check the session and role, validate the body, format errors | Know about training |
| Controllers | `server/controllers` | Check ownership, read and write records, shape the response | Hold rules shared between features |
| Services | `server/services` | Assignment, grading, competency, impact and reporting rules | Read HTTP requests |
| Models | `server/models` | Schema, indexes and constraints | |

`services/rules.js` holds pure functions (status, grading, expiry, prerequisite cycles), so they
can be tested without a database.

### How a request travels

Example: an employee submits an assessment.

```mermaid
sequenceDiagram
  participant B as Browser
  participant M as Middleware
  participant C as Controller
  participant S as Learning service
  participant D as MongoDB
  B->>M: POST /api/v1/me/assignments/:id/attempts
  M->>M: Verify cookie, reload user, check role, validate body
  M->>C: Cleaned request
  C->>D: Load the assignment and check it belongs to this user
  C->>S: submitAttempt
  S->>S: Check prerequisites, lessons read, attempts left
  S->>S: Grade the objective answers
  S->>D: Save the attempt and the new assignment state
  S->>D: On a pass, issue a certificate and request verification if needed
  C-->>B: success and data
```

### Core workflow: from job role to verified skill

```mermaid
flowchart TD
  A["Employee gets a job role"] --> B["Learning path assigned"]
  B --> C["Read lessons"]
  C --> D{"Pass assessment?"}
  D -- "No" --> C
  D -- "Yes" --> E["Certificate"]
  E --> F["Practical verification"]
  F --> G["Verified competency level"]
  H["Quarterly evaluation"] --> G
  G --> I["Expiry or change"]
  I --> B
```

The diagram shows the main path. Modules without an assessment complete when every lesson is
read, only some require practical verification, and attempts are limited unless a trainer grants
more.

Completing a course does not by itself raise a competency level. A level changes only through an
evaluator's verification or an approved evaluation, and each change is kept in its history.

### Design decisions

| Decision | Why |
|---|---|
| Permissions are checked on the server | Hiding a button does not stop a direct API call |
| The user is reloaded on every request | Deactivation and role changes apply immediately |
| Competency status is calculated, not stored | It cannot go out of date |
| Published module versions are never edited | Old results stay tied to the content the person saw |
| Retraining creates a new assignment | The earlier completion is not overwritten |
| Assigning the same training twice does nothing | Daily checks and repeated actions are safe to run again |
| Impact preview never writes | An administrator sees the effect before applying it |

### Folder structure

```
kaushal/
  client/src/
    pages/          one screen or group of screens per file
    layouts/        sidebar, top bar and breadcrumbs
    components/     shared UI: icons, logo, forms
    context/        signed-in user and toast messages
    hooks/          data loading and page tracking
    services/       the Axios instance
    styles/         theme
  server/
    config/         environment settings
    routes/         endpoints and roles
    middleware/     authentication, authorization, validation, errors
    validators/     zod schemas
    controllers/    request handling
    services/       business rules and reports
    models/         Mongoose schemas
    seed/  tests/   demo data and tests
  docs/             database, testing, reports and AI usage
  uploads/          lesson files
```

### Errors, validation and security

- Request bodies are checked with zod before reaching a controller.
- One error handler returns `{ success: false, error: { message } }` with a matching status code
  and hides internal details for server errors.
- Passwords are hashed with bcrypt. The session token is in an httpOnly, SameSite cookie.
- Login is rate limited, uploads are limited by type and size, and learners never receive the
  answer key.
- Secrets are read from `server/.env`, which is not committed.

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

## AI development experience: Code0

<!-- Fill in only what you actually did with the Code0 extension. -->

| Development activity | How Code0 helped | What I verified myself | Outcome |
|---|---|---|---|
| 1. Understanding the existing project structure | Helped me navigate the React client, Express routes, controllers, services and MongoDB models to understand how the app is organised | Traced a feature from its UI/API route through the server logic to its database model | Better understanding of the codebase and where changes belong |
| 2. Building or refining a React screen/component | Helped me work through component structure, form states and frontend integration | Checked the screen in the browser, including loading, empty, validation and error states | A clearer and more consistent user workflow |
| 3. Connecting a frontend workflow to a backend API | Helped inspect the API endpoint, request/response shape and client-side call | Tested the workflow end-to-end and checked the response and saved MongoDB record | Frontend and backend behaviour aligned for the workflow |
| 4. Debugging a training or competency workflow | Helped trace the relevant business logic and identify possible edge cases | Reproduced the issue, checked the affected records and retested the corrected workflow | Fixed or clarified the behaviour while preserving the intended rules |
| 5. Reviewing code and tests before completion | Helped review implementation structure and identify cases worth testing | Ran the relevant tests and manually checked role access, validation and the main user journey | Improved confidence in the implementation and documented remaining limitations |

## Use of AI tools

Claude (Anthropic) was the coding assistant. I set the project brief, the interface rules, the
name and the theme. Claude proposed the architecture and schema and produced the code, demo
data, tests and documentation.

### Where AI was used for troubleshooting

| Where | Problem | Fix or finding |
|---|---|---|
| Retraining attempts | Attempts on an old module version counted against retraining | Retraining resets the allowance |
| Notifications | Some links opened a missing page | Corrected the addresses |
| Learning paths | Saving a path replaced every due period with the first one | Each module keeps its own |
| Evaluations | A finished evaluation labelled the earlier level as "Current" | Relabelled |
| Demo data | A skill showed as assessed after it had expired | Corrected the dates |
| Local setup on Windows | `npm run seed` failed with `ECONNREFUSED 127.0.0.1:27017` | MongoDB Server was not yet installed |

More detail: [AI usage](docs/AI_USAGE.md) and [testing](docs/TESTING.md).

## Author

Neekitasingh Rajput | Built with passion and code.
Portfolio: https://neekitasingh-rajput.github.io
B.Sc. Data Science and Mathematics.