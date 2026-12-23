# Database design

MongoDB database `kaushal`, **18 collections**. Schemas are in `server/models/`.
Documents have `_id`, `createdAt` and `updatedAt` (web events have no `updatedAt`).

No migration files are needed: Mongoose creates collections and indexes, and `npm run seed`
fills them with demo data.

## Entity relationship diagram

GitHub draws this diagram automatically.

```mermaid
erDiagram
  DEPARTMENT ||--o{ JOBROLE : has
  DEPARTMENT ||--o{ USER : employs
  JOBROLE ||--o{ USER : "held by"
  JOBROLE }o--o{ COMPETENCY : "requires at a level"
  LEARNINGPATH }o--o{ JOBROLE : "applies to"
  LEARNINGPATH }o--o{ MODULE : orders
  MODULE ||--o{ MODULEVERSION : "has versions"
  MODULEVERSION }o--o| COMPETENCY : develops
  MODULEVERSION }o--o{ MODULE : "needs first"
  USER ||--o{ ASSIGNMENT : receives
  MODULEVERSION ||--o{ ASSIGNMENT : "assigned as"
  ASSIGNMENT ||--o{ ATTEMPT : records
  USER ||--o{ COMPETENCYRECORD : holds
  COMPETENCY ||--o{ COMPETENCYRECORD : "measured by"
  USER ||--o{ COMPETENCYEVENT : "has history"
  USER ||--o{ VERIFICATION : requests
  EVALUATIONCYCLE ||--o{ EVALUATION : contains
  USER ||--o{ EVALUATION : "reviewed in"
  USER ||--o{ CERTIFICATE : earns
  USER ||--o{ NOTIFICATION : gets
  USER ||--o{ AUDITLOG : performs
  USER |o--o{ WEBEVENT : generates

  USER {
    string employeeId UK
    string email UK
    string passwordHash
    string role "admin trainer employee evaluator"
    ObjectId departmentId FK
    ObjectId jobRoleId FK
    ObjectId managerId FK
    string status
  }
  JOBROLE {
    string code UK
    ObjectId departmentId FK
    array requirements "competencyId and level"
  }
  MODULE {
    string code UK
    ObjectId ownerId FK
    ObjectId publishedVersionId FK
    ObjectId draftVersionId FK
  }
  MODULEVERSION {
    ObjectId moduleId FK
    int major
    int minor
    string state "draft review published superseded"
    array lessons "embedded"
    array questions "embedded"
    int passScore
    int validityMonths
  }
  ASSIGNMENT {
    ObjectId userId FK
    ObjectId moduleId FK
    ObjectId versionId FK
    string state
    date dueDate
    date completedAt
    string cycleKey
  }
  ATTEMPT {
    ObjectId assignmentId FK
    int number
    array questions "snapshot"
    array answers
    int score
    string result
  }
  COMPETENCYRECORD {
    ObjectId userId FK
    ObjectId competencyId FK
    int level "0 to 4"
    date validUntil
    string evidence
  }
  WEBEVENT {
    string sessionId
    ObjectId userId FK
    string role
    string page
    string device
    date createdAt "kept 180 days"
  }
```

## Collections

| Collection | One document is | Unique on | Other indexes |
|---|---|---|---|
| users | a person with a sign-in | employeeId; email | |
| departments | a department | code | |
| jobroles | a job role and its required competency levels | code | |
| modules | the stable identity of a training module | code | |
| moduleversions | one version of its content and rules | moduleId + major + minor | |
| learningpaths | ordered modules for job roles | | |
| assignments | one module given to one person | userId + moduleId + cycleKey | |
| attempts | one assessment attempt | assignmentId + number | |
| competencies | a skill in the catalogue | code | |
| competencyrecords | a person's current verified level | userId + competencyId | |
| competencyevents | one change of level (append-only) | | |
| verifications | a practical sign-off request | | |
| evaluationcycles | a review period | | |
| evaluations | one person's review in a cycle | cycleId + userId | |
| certificates | proof of completion | certificateNo | |
| notifications | one in-app alert | userId + dedupeKey | |
| auditlogs | who did what, with before and after | | createdAt |
| webevents | one page view | | createdAt (expires); sessionId + createdAt |

## Embed or reference?

| Data | Choice | Reason |
|---|---|---|
| Lessons and questions | Embedded in a module version | Always read with the version and frozen with it |
| Role requirements | Embedded in the job role | Small list, always read together |
| Evaluation items | Embedded in the evaluation | No life of their own |
| Attempts | Separate collection | Grows without limit and is analysed on its own |
| Module versus version | Two collections | The identity is stable while content changes |

## Design decisions

- **Status is calculated, not stored** ("Competent", "Expired" and so on), so it cannot go stale.
  See `server/services/rules.js`.
- **Published versions are never edited**, so history stays true.
- **Attempts keep a copy of the questions**, so editing a module cannot rewrite an old result.
- **Retraining is a new assignment** with a new `cycleKey`; the earlier completion remains.
- **Web events delete themselves** after 180 days through a TTL index.

## Analytical model

For reporting, the operational data is reshaped into two fact tables (also the CSV exports):

| Fact table | Grain | Dimensions | Measures |
|---|---|---|---|
| Training | one assignment | employee, department, job role, module, date | attempts, days to complete, on time, overdue |
| Competency | one employee and one required competency | employee, department, competency | required level, verified level, gap, met |

This is a star-schema style view built on request; no separate data warehouse is stored.
