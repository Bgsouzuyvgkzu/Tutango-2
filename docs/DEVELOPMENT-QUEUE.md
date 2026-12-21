# Tutango development queue

## Current priority

The teaching-quality program in `TUTOR-EXCELLENCE-PLAN-20261130.md` is the active implementation order. Work through its phases while respecting the wider delivery plan in `PHASES.md`. The goal is a trustworthy, exceptionally capable personal tutor with broad judgment and a consistent character.

| Priority | Increment | Acceptance |
| --- | --- | --- |
| 1 | Establish clean baseline and reproducible evaluation | Fresh install, type checks, tests and production build; run representative synthetic learner trajectories; record live-provider availability and actual evidence |
| 2 | Tutor initiative and safe session continuation | Explicit floor/turn ownership, cancellation, question and student-task barriers, real browser handoffs; coach takes useful initiative |
| 3 | Durable personalization that changes teaching | Relevant observations, preferences and corrections reach the foreground tutor; paired histories produce appropriately different decisions |
| 4 | Checked live student evidence | Attempts are tied to task, rubric and support; ambiguous work stays unknown; corrections and provenance persist |
| 5 | Reviewed curriculum slice | Expert-reviewable source, task and prerequisite packs; English/Hindi and varied subject-specific reasoning |
| 6 | Natural speech and board delivery | Measured responsiveness and stable synchronization, interruption and recovery while model freedom is preserved |
| 7 | Outcome evaluation and broader product phases | Human review and consented learning pilots; continue the remaining agreed phases with their existing exit criteria |

## Progress log

- 2026-12-21: Stabilized the encrypted lesson-plan persistence regression and the clean CI baseline on task branch `codex/task-ci-plan-persistence` (verified source commit `2d059b94e9dd94a53858cf50a078a14cecad7718`). The focused test now seeds the exact encrypted vault fixture in an isolated browser context, verifies passphrase reload, recovery-key restore and deletion without depending on unrelated exit/import controls; the separate study flow continues to cover those UI controls. Cloud merge controls use stable accessible role locators. The authored explanation replay now exercises the reviewed delivery path and confirms a novice-facing revision removes unexplained circuit vocabulary while familiar vocabulary and supplied source text remain usable. GitHub Actions runs [50863071839](https://github.com/Bgsouzuyvgkzu/Tutango-2/actions/runs/50863071839) and [50863061956](https://github.com/Bgsouzuyvgkzu/Tutango-2/actions/runs/50863061956) both passed: `npm ci`, `npm run check` (types, unit tests and production builds), 17/17 browser tests, 2/2 cloud tests and 9/9 authored explanation probes. This is synthetic software evidence, not learner-outcome evidence. No live provider was exercised. Next priority-1 work: run and preserve representative multi-subject/language synthetic trajectories, record live-provider availability separately, then proceed to tutor initiative only after the baseline evidence is complete.
- 2026-12-21: Autonomous development instructions and initial queue established. Baseline still requires verification. Existing late-November work remains the starting point; review the current source and actual test results before classifying any item as complete.
