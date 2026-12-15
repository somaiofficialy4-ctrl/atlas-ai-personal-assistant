# Batch 02 — Agents, Tools and Automation

## Objective

Implement Sections 9–13 of MASTER_SPEC.md.
Preserve all Batch 01 functionality and security guarantees.

Baseline commit: 0833812
Baseline verification: 24 passing tests.

Read AGENTS.md, MASTER_SPEC.md, ROADMAP.md,
BATCH-01.md, BATCH-01-PROGRESS.md and
BATCH-01-RUNBOOK.md before implementation.

## Milestone 1 — Foundation and Productivity

- Add transactional, versioned SQLite migrations.
- Preserve existing conversations, settings and memories.
- Implement tasks, projects, priorities and deadlines.
- Implement local reminders and completion history.
- Add dashboard summaries and productivity screens.
- Support search, editing and confirmed deletion.
- Add migration, persistence and rollback tests.

## Milestone 2 — Gmail and Google Calendar

- Implement configurable Google OAuth integration.
- Use least-privilege scopes and secure credential storage.
- Support Gmail reading, searching and summarization.
- Support email drafting and editing.
- Require explicit approval before sending emails.
- Support calendar reading and event management.
- Require approval before external calendar changes.
- Provide connection status and disconnect controls.
- Handle expired tokens and revoked permissions safely.
- Test with mocked OAuth and API responses.
- Never request or use real credentials during tests.

## Milestone 3 — Research and Document Intelligence

- Implement public web research with source citations.
- Provide source URLs, retrieval timestamps and excerpts.
- Distinguish retrieved facts from AI-generated analysis.
- Support scholarship, university and job research.
- Treat external content as untrusted data.
- Block private network access and unsafe redirects.
- Enforce network timeouts and response-size limits.
- Support user-selected PDF, TXT, Markdown and Office files.
- Implement document summaries and question answering.
- Implement document creation and export.
- Require approval before sending document content to AI.
- Do not fabricate research sources or document contents.
- Use lightweight dependencies compatible with this laptop.

## Milestone 4 — Specialized AI Agents

Implement seven specialized agents:

1. Research Agent
2. Job Search Agent
3. Scholarship Agent
4. Email Agent
5. Document Agent
6. Productivity Agent
7. Computer Assistance Agent

Each agent must support:

- Explicit goals and execution plans.
- Registered, validated tools.
- Progress reporting and execution history.
- Cancellation and timeout handling.
- Maximum steps and resource limits.
- Approval checkpoints for sensitive actions.
- Safe failure and restart recovery.
- Strict Free Mode enforcement.
- No uncontrolled recursive agent execution.
- No automatic paid-provider fallback.

## Milestone 5 — MCP and Computer Assistance

- Implement configurable MCP server connections.
- Require explicit server registration and approval.
- Validate tool schemas and enforce allowlists.
- Display requested tool actions and permissions.
- Implement user-approved screenshot assistance.
- Provide optional bounded mouse and keyboard assistance
  where safely supported by the local environment.
- Preview actions and require explicit consent.
- Implement an emergency stop.
- Never provide unrestricted shell execution.
- Never automate credential entry or security bypass.
- Never perform hidden surveillance.
- Clearly report unsupported desktop capabilities.

## Milestone 6 — Automation and Reports

- Implement persistent local automation schedules.
- Support daily and weekly reports.
- Support scholarship and job monitoring.
- Support email monitoring and deadline reminders.
- Provide automation history and execution status.
- Support pause, resume, edit and cancellation.
- Prevent overlapping executions.
- Recover safely after application restart.
- Require fresh approval for sensitive external actions.
- Explain that local schedules depend on the application
  and required services being available.
- Never imply that offline automations run in the cloud.

## Milestone 7 — Security and Verification

- Preserve Electron sandbox and IPC validation.
- Preserve secure credential storage and Strict Free Mode.
- Prevent prompt injection from external tool content.
- Enforce approval boundaries in the main process.
- Bind approvals to exact actions and parameters.
- Prevent stale approval replay.
- Add integration and regression tests for every milestone.
- Test cancellation, failure and interrupted execution.
- Test database migrations and rollback.
- Verify existing Batch 01 functionality.
- Address remaining Batch 01 retry crash recovery,
  voice-state races and graceful shutdown weaknesses
  where reproducible and relevant to Batch 02.

Run:

npm run typecheck
npm run lint
npm test
npm run build
npm run smoke
git diff --check

## Resource Constraints

Target machine:

- Intel Core i5-4300U
- 2 physical cores, 4 threads
- 16 GB RAM
- 12 GB swap
- Kali Linux XFCE

Avoid unnecessary background services, large models,
parallel workers and expensive dependencies.

## Mandatory Rules

- Strict Free Mode: zero additional financial cost.
- No paid API requests.
- No real external API calls during automated tests.
- No large AI model downloads.
- No sudo or global installations.
- No unrelated system modifications.
- No hardcoded credentials.
- No destructive actions without explicit approval.
- Do not weaken existing security controls.
- Do not fake unsupported functionality.
- Do not commit or push.
- Do not begin Batch 03.
- Stop and report genuine blockers.

## Deliverables

- Complete Batch 02 implementation.
- Automated tests and desktop smoke coverage.
- docs/BATCH-02-PROGRESS.md
- docs/BATCH-02-RUNBOOK.md
- Database migration documentation.
- Integration configuration instructions.
- Security and permission documentation.
- Final verification results.
- Honest list of limitations and pending live tests.

Implement functional integrations, not placeholder screens.
Distinguish implemented, mocked, live-verified and
unsupported capabilities in the final report.
