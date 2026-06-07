# Contributing

Thanks for improving Recipe Cost Card.

## Local Setup

```bash
npm test
node --check app.js
node --check costing.js
node --check sw.js
node --check tests/smoke.test.js
```

## Guidelines

- Keep the app offline and dependency-free.
- Put calculation changes in `costing.js` and cover them with Node tests.
- Keep the first screen usable as the tool itself.
- Do not commit generated reports, browser caches, or local exports.

## Pull Requests

Include the workflow you tested, screenshots when the UI changes, and test command output.
