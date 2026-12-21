# Batch 03 — Integration and Final Release

Baseline: d1af451
Final authorized implementation batch.

Read MASTER_SPEC.md, ROADMAP.md, AGENTS.md,
both previous batch specifications, progress files,
runbooks and actual implementation before changes.

Preserve all completed functionality and existing data.

## M1 — Requirements and Full Integration

- Create a requirement-by-requirement coverage matrix
  against MASTER_SPEC.md.
- Identify implemented, partial, missing and unverified features.
- Complete feasible missing mandatory requirements.
- Integrate chat, memory, voice, productivity, Google,
  research, documents, agents, MCP and automation.
- Ensure consistent navigation, loading states, cancellation,
  validation, error handling and user feedback.
- Preserve Strict Free Mode throughout.
- No placeholders or fabricated capabilities.

## M2 — Complete Outstanding Capabilities

Research:
- Add persistent research reports and saved findings.
- Preserve source URLs, timestamps, excerpts and provenance.
- Add search, editing, deletion and export of saved findings.
- Support multiple approved public sources.
- Improve scholarship and remote-job research workflows.
- Implement configurable search discovery only through a
  documented, legitimate, verified free route.
- Retain manual URL research as a reliable fallback.
- Never fabricate search results or citations.
- Respect access restrictions and provider terms.

Voice:
- Complete English and Somali provider architecture.
- Investigate available legitimate free STT and TTS routes.
- Implement feasible supported adapters.
- Detect language and dependency availability honestly.
- Preserve explicit microphone permission.
- Support playback, pause, stop and cancellation.
- No automatic model downloads or paid requests.
- Report unavailable Somali capabilities explicitly.

Google:
- Improve verified account identity display.
- Preserve least-privilege OAuth scopes and secure storage.
- Support explicit remote revocation where safely feasible.
- Improve account switching and permission visibility.
- Never silently broaden permissions.
- Improve Gmail and calendar usability.

Computer assistance:
- Improve user-selected screenshot review.
- Support consent-controlled screen analysis through
  verified compatible free capabilities where feasible.
- Optional mouse and keyboard actions only if safely bounded,
  previewed and individually approved.
- No unrestricted shell, arbitrary command execution,
  automatic credential entry or background surveillance.
- Emergency stop and cancellation must remain effective.
- If safe implementation is unavailable, leave optional
  control disabled and document the limitation.

Agents and automation:
- Integrate improved research and document capabilities.
- Preserve bounded execution and approval checkpoints.
- Improve report history, schedule status and recovery.
- No automatic external writes or recursive agent loops.

## M3 — Security and Privacy Audit

Review actual source code and fix identified issues.

- Electron sandbox, context isolation, CSP and navigation.
- IPC sender validation and strict payload schemas.
- Native approvals, cancellation and stale approval rejection.
- Credential storage, redaction and fail-closed behavior.
- Provider routing, pricing restrictions and usage limits.
- OAuth scopes, token lifecycle and account isolation.
- SSRF, DNS pinning, redirects and reserved network ranges.
- Untrusted documents, parser limits and file access.
- MCP schemas, permissions and untrusted tool results.
- Prompt injection and external data transfer boundaries.
- Database integrity, migration and transaction safety.
- Privacy controls and user-confirmed data deletion.
- No telemetry by default.
- Document remaining security limitations honestly.

## M4 — Backup, Restore and Recovery

Implement real local backup and staged restore.

- User-selected backup destination.
- Consistent database snapshot.
- Versioned manifest and integrity checks.
- Exclude API keys, OAuth credentials and other secrets
  from portable backups.
- Do not include active sessions or temporary recordings.
- Validate schema version and backup contents.
- Reject malformed, oversized or incompatible backups.
- Prevent path traversal and symlink abuse.
- Preview restore before explicit native confirmation.
- Preserve original data until successful validation.
- Atomic replacement or reliable rollback.
- Safe handling of interrupted backup and restore.
- No automatic replay of external actions.
- Tests for round-trip restore, corruption, rollback,
  credential exclusion and interrupted execution.

## M5 — Performance and Reliability

Target HP EliteBook 840 G1:
Intel i5-4300U, 2 cores / 4 threads, 16 GB RAM,
integrated graphics and Kali Linux amd64.

- CPU-first execution.
- Bound memory, disk, network and concurrency.
- Lazy-load expensive components where beneficial.
- Paginate large data sets.
- Avoid unnecessary polling and repeated database queries.
- Prevent listener, timer and subprocess leaks.
- Preserve cancellation and graceful shutdown.
- Test restart and crash recovery.
- Measure actual resource usage using synthetic workloads.
- Report measurements without inventing benchmark results.
- No automatic heavyweight downloads.

## M6 — Regression and Acceptance

Preserve all 50 existing automated tests.
Add meaningful regression tests for new features and fixes.

Cover:
- Fresh database and upgrades from earlier schemas.
- Existing user data preservation.
- Backup and restore.
- Provider policy and usage limits.
- Native approval cancellation.
- Google OAuth and account isolation using mocks.
- Research, documents, agents and automation.
- Voice and capture lifecycle.
- Security boundaries and malformed input.
- Restart and shutdown.
- Desktop navigation and integrated workflows.

Run:
- npm run typecheck
- npm run lint
- npm test
- npm run build
- npm run smoke
- git diff --check

No real provider generation during automated tests.
No real email sends or calendar mutations.
No paid API requests.
Do not disable Electron security to pass smoke tests.

Prepare a separate manual acceptance checklist for live
providers, Google OAuth, microphone, Somali voice,
notifications, research, MCP and screenshot assistance.

## M7 — Linux Debian Installer

Create reproducible amd64 Debian packaging.

- Use existing pinned Electron runtime.
- Include application bundles and required Python helpers.
- Include launcher and desktop entry.
- Declare required system dependencies.
- Preserve Chromium sandbox security.
- Do not use --no-sandbox.
- Exclude development caches, user data and credentials.
- Include required dependency license notices.
- Generate SHA256 checksum.
- Validate archive contents, ownership and permissions.
- Simulate installation where possible.
- Document installation, upgrade and uninstall commands.
- Preserve existing application data during upgrades.
- Do not install system packages or use sudo.

## M8 — Documentation and Release Preparation

- Update README and architecture documentation.
- Create docs/BATCH-03-PROGRESS.md.
- Create docs/BATCH-03-RUNBOOK.md.
- Create final requirement coverage matrix.
- Create manual acceptance checklist.
- Document backup, restore, installation and upgrade.
- Document privacy, security and Strict Free Mode.
- Review dependency licenses and redistribution obligations.
- Prepare release notes and private GitHub instructions.
- Perform preliminary secret and sensitive-file checks.
- Clearly separate implemented, mocked, live verified,
  optional unsupported and blocked functionality.

## Mandatory Restrictions

Follow AGENTS.md throughout.

- No additional paid services.
- No real external generation during tests.
- No credentials in source, logs or fixtures.
- No sudo, global installs or system modifications.
- No unrelated project or personal-file access.
- No destructive Git commands.
- No commit or GitHub push.
- No Batch 04.
- No fabricated results or silent test skips.
- Do not weaken existing security controls.

Complete all feasible implementation milestones in this
single assignment. Maintain progress checkpoints in
documentation so interrupted work can resume.

Report actual test results, changed files, architecture
decisions, resource measurements, installer path,
known limitations and outstanding manual acceptance.

Implementation completion is not final release acceptance.
User-controlled installation, live acceptance, final commit
and private GitHub upload require separate approval.
