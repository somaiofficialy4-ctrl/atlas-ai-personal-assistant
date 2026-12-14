# AI Personal Assistant — Roadmap

## Batch 01 — Core AI Assistant

- Desktop application foundation
- Dashboard and navigation
- SQLite database and migrations
- AI provider abstraction and real adapters
- AI chat and conversation management
- Streaming, cancellation and error recovery
- Personal profile and preferences
- Long-term memory
- Somali and English voice architecture
- Functional voice capabilities where supported
- Secure credentials and Strict Free Mode
- Usage tracking and System Health
- Automated tests and desktop smoke test

## Batch 02 — Agents, Tools and Automation

- Gmail and Google Calendar
- Tasks, reminders and deadlines
- Web research and source citations
- Document intelligence
- Specialized AI agents
- MCP integration
- Consent-controlled computer assistance
- Scheduling and automation
- Daily and weekly reports
- Agent execution limits and approvals
- Integration and security tests

## Batch 03 — Integration and Final Release

- Full integration
- Performance optimization
- Security and privacy audit
- Backup and restore
- Crash and restart recovery
- Complete regression testing
- Manual end-to-end acceptance
- Debian packaging
- Installation and upgrade safety
- Documentation and license review
- Private GitHub repository
- Final release verification

## Development Workflow

Codex implements one complete batch per assignment.
Internal milestones are allowed and encouraged.

After each batch:
1. Inspect actual implementation and Git changes.
2. Run typecheck, lint, tests, build and smoke checks.
3. Review security, data integrity and missing features.
4. Fix identified problems before starting the next batch.
5. Record a verified Git checkpoint.

Do not mark mocked or untested external functionality
as fully verified.
