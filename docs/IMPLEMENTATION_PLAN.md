# Implementation plan

Each stage ends in a state that can be checked.

| Stage | Work                                                             | Check                                   |
| ----- | ---------------------------------------------------------------- | --------------------------------------- |
| 1     | Requirements, architecture, decisions; project setup             | Lint, type check and build run          |
| 2a    | Date/time helpers, domain types, rules, timeline model           | Unit tests                              |
| 2b    | Mock store and handlers, API client                              | Handler tests over HTTP, without the UI |
| 3a    | Query hooks, page, date navigation, timeline, read states        | Manual check in a browser               |
| 3b    | Create/edit form, deletion, conflict recovery, feedback          | Manual check in a browser               |
| 4     | Integration and E2E tests; responsive, accessibility, prod build | Whole suite; screenshots                |
| 5     | Critical review, fixes, README, final documentation              | Whole suite again; acceptance checklist |

Priorities: P0 functional requirements and rules; P1 conflict recovery, states, tests; P2 polish.
