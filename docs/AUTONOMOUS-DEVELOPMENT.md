# Autonomous development

## Purpose

Advance the existing Tutango architecture in small, verified increments even during extended founder absence. The enduring product vision and teaching principles live in the repository so a fresh agent can resume without conversation history. Begin with `AGENTS.md`; consult the implementation ledger and phase plan for the full scope.

## Development cycle

1. Inspect the current integration branch, the queue, test evidence and open changes before picking work. Resolve any active integration failure first. Avoid duplicate work and preserve user changes.
2. Select one high-value unblocked increment from the current phase. Give tutor quality and teaching freedom first-class acceptance criteria. Define a concrete result and how it will be verified.
3. Implement in an isolated branch. Use the existing architecture and test harnesses, add a focused regression check when needed, and exercise real application entry points.
4. Run the checks in `AGENTS.md`. Review the diff against the product requirements, the original issue, failure paths, accessibility and the tutor's freedom. For UI changes, inspect the actual rendered app. For teaching changes, evaluate whole learner trajectories across relevant subjects, languages, and knowledge levels.
5. Create a reviewable change with actual evidence. A second agent may independently examine the diff, run tests and request targeted corrections. Preserve useful teaching variation; prefer specific correctness and delivery findings over stylistic preferences. Keep failed changes outside the integration branch. After checks and review pass, integrate only into the development branch and update the queue.
6. If quotas or service access block work, record the blocker and leave a resumable next step. Continue other independent tasks within the current phase. Never buy capacity or enable production services automatically.

## Quality assessment

- Software: strict types, unit and API tests, production build, browser interactions, cancellation/recovery, safe data lifecycle, responsive and accessible UI.
- Teaching: factual correctness, insight, meaningful personalization, coherent natural language, useful visual reasoning, effective pacing and independent application. Inspect whole interactions and assess contextual judgment; do not enforce a prescribed method or count phrases. Preserve the tutor's freedom within learner protection and correctness boundaries.
- Evidence: keep authored fixtures, recorded live-provider runs, qualitative AI review, expert review and actual student learning results distinguishable. Never claim learning efficacy from fixtures or model-graded samples. Human learning pilots and independent review remain release milestones.

## Recurring operation

The builder should advance one meaningful checkpoint each scheduled run and record its evidence. A reviewer should independently inspect recent changes and prioritize concrete regressions. The founder report summarizes completed increments, actual verification, blockers, and decisions genuinely requiring the founder. Track subscription allowance by the provider's own limits and defer to a later scheduled run if exhausted.

Use a private GitHub repository and the `codex/autonomous-development` integration branch, with separate task branches. Work can be scheduled locally through Codex when the computer is available. For laptop-independent execution connect the same private repo in Google Antigravity Web Remote Agents, select the integration branch and set a recurring automation using the builder prompt below. Codex Cloud can independently review a proposed change once its repository environment is configured.

### Builder automation prompt

Read AGENTS.md and docs/AUTONOMOUS-DEVELOPMENT.md, then docs/DEVELOPMENT-QUEUE.md. Continue Tutango autonomously from its most recent verified development checkpoint. Pick one highest-value unblocked increment, reproduce the need, implement it on an isolated task branch, run applicable automated and browser checks, review the result against the actual product and teaching criteria, document results and next work, and prepare the change for review/integration. Preserve the tutor's character and freedom to teach every learner exceptionally. Make evidence-based corrections. If a live model, quota, or account dependency is blocked, log it and progress independent work. Preserve all founder work. Use no new paid services, real student data, production deployment or secret material. Report precisely what was accomplished and what remains.

### Independent reviewer prompt

Inspect the latest Tutango proposed change against the integration branch, AGENTS.md and its declared acceptance criteria. Run relevant checks independently and inspect the user-visible behavior. Identify reproducible correctness, reliability, privacy, accessibility, teaching quality or model-freedom regressions. Preserve diverse sound teaching choices. Report severity, evidence, and concrete fixes. Verify corrections and mark the change ready only when the actual acceptance evidence passes.
