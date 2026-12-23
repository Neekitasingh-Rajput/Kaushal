# Testing

## Automated

`npm test` runs 26 tests against MongoDB (database `kaushal_test`, wiped each run): business
rules, analytics calculations, and API workflows including permissions.
`npm run lint` checks code style. `.github/workflows/ci.yml` runs both and the build on GitHub.

## Checked during development

- The tests above on MongoDB 8.0.40 (Linux).
- 30 actions clicked through in Chromium, from adding an employee to applying an impact analysis.
- The landing page at 12 screen sizes from 320x568 to 1920x1080: no scrolling, nothing cut off.
- All signed-in screens at 360 px width: no sideways page scroll.

The browser checks were one-off scripts and are not part of this repository.
Not tested: Windows, macOS, Safari, Firefox, and the CI workflow (it runs on your first push).

## Bugs found by testing and fixed

| Bug | Fix |
|---|---|
| Attempts on an old module version counted against the retraining | Retraining resets the allowance |
| Some notification links led to a missing page | Corrected the addresses |
| Saving a learning path replaced every due period with the first one | Each module keeps its own |
| A finished evaluation labelled the earlier level as "Current" | Relabelled |
| Demo data showed a skill assessed after it had expired | Corrected the dates |

## Manual check list

1. Sign in as each role; confirm the menu differs.
2. As an employee, try an address such as `/app/audit`; you are sent to the dashboard.
3. Open a locked module; the reason is shown.
4. Preview an impact analysis, then apply it, and check the audit log.
5. Stop MongoDB and reload; an error message with "Try again" appears.
