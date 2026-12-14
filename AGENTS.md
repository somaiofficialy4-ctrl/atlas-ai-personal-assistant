# Instructions for Coding Agents

Read MASTER_SPEC.md, ROADMAP.md and the authorized
batch specification before modifying the project.

## Scope

- Implement only the currently authorized batch.
- Complete all feasible requirements in that batch.
- Do not stop after scaffolding or UI mockups.
- Do not begin the next batch without authorization.
- Use internal milestones to manage large assignments.
- Preserve completed work if interrupted.

## Development Rules

- Strict TypeScript.
- Modular and maintainable architecture.
- Real functionality rather than placeholders.
- Use compatible pinned dependencies and lockfiles.
- No paid API calls.
- No real provider generation during automated tests.
- Use deterministic mocks for external services.
- No sudo, global installations or system modifications.
- Do not access unrelated projects or personal files.
- Never read or expose unrelated environment secrets.
- Never commit credentials, databases or user data.
- Do not disable security controls to make tests pass.
- Do not use destructive Git commands.
- Do not push to GitHub.
- Do not create a final commit without user approval.

## Verification

Provide these commands:

- npm run typecheck
- npm run lint
- npm test
- npm run build
- npm run smoke

Run all applicable checks before reporting completion.
Do not hide failures or silently skip required tests.
Do not fabricate results.

## Final Report

Report:

- Implemented features
- Changed files
- Architecture decisions
- Test commands and actual results
- Security controls
- Known limitations
- Missing or blocked functionality
- Manual verification requirements
- Remaining work

Update docs/BATCH-01-PROGRESS.md during implementation
so another session can resume without losing progress.
