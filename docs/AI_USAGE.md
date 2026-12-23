# Use of AI tools

## What was used

Claude (Anthropic) was used as the coding assistant.

## Who did what

**Directed by the author:** the project brief (problem, roles, workflows and test scenarios),
the decision to build an MVP first, the interface rules (SVG icons only, breadcrumbs, landing
page, one screen without scrolling), the name Kaushal, the brighter theme, and the request for
business intelligence and web analytics.

**Produced by the AI:** architecture and schema proposals, the code, the demo data, the tests
and this documentation.

## How the output was checked

Automated tests, linting, a production build and scripted browser checks; see
[TESTING.md](TESTING.md), including the bugs those checks caught. These checks were run by the
AI. Passing tests written by the same assistant is not independent review.

## Author's own review

_To be completed by the author before submission. Record only what you actually did._

- Parts of the code I read and can explain:
- What I ran and observed on my own machine:
- What I changed myself, and why:
- A suggestion from the AI that I rejected or corrected:

## A reading order for understanding the code

1. `server/routes/index.js`: what exists and who may call it.
2. `server/services/rules.js`: the business rules as small functions.
3. `server/services/assignmentService.js` and `learningService.js`: the learning workflow.
4. `server/services/impactService.js`: the impact analysis.
5. `server/services/biService.js` and `webAnalyticsService.js`: the analytics.
6. `client/src/App.jsx`, then one page such as `pages/Learning.jsx`.
