# AI Personal Assistant — Master Specification

## 1. Product Vision

Build a secure, local-first, intelligent personal
assistant desktop application for Linux.

The application combines conversational AI, persistent
memory, voice interaction, research, personal productivity,
tool-enabled agents and approval-controlled automation.

It must be a real functional application, not a UI mockup.

## 2. Target Environment

- Kali Linux x86_64
- HP EliteBook 840 G1
- Intel Core i5-4300U, 2 cores / 4 threads
- 16 GB RAM
- 12 GB swap
- Integrated Intel graphics
- Node.js 24
- npm 12
- Python 3.14
- CPU-first execution
- Low memory and disk consumption

## 3. Technology

- Electron desktop runtime
- React and TypeScript
- Node.js backend
- SQLite persistent storage
- Typed and validated IPC
- Electron secure storage
- Modular provider and tool architecture
- Linux Debian installer
- Git version control

Use stable compatible dependencies.
Avoid unnecessary heavyweight frameworks.
Do not download large local AI models automatically.

## 4. Strict Free Mode

- Strict Free Mode enabled by default.
- No paid API requests or automatic purchases.
- No automatic paid model fallback.
- Require explicit provider configuration.
- Verify free-tier eligibility where possible.
- Require user attestation when billing cannot be verified.
- Track requests, tokens, errors and local usage limits.
- Respect provider rate limits and cooldowns.
- No hidden retries or unlimited agent loops.
- Never expose credentials to the renderer or logs.
- Existing Codex subscription quota may be used for development.
- No additional paid services.

## 5. Core AI Assistant

- Modern responsive desktop dashboard.
- AI chat with streaming responses.
- Markdown and code rendering.
- Conversation history, search and organization.
- Create, rename, archive and delete conversations.
- Stop generation and manually retry.
- Model and provider selection.
- Configurable system instructions.
- Somali and English interaction.
- Offline access to saved conversations.
- Personal profile and preferences.

## 6. AI Providers

Design a common provider interface supporting:

- Google Gemini
- Groq
- OpenRouter
- Local Ollama
- Configurable OpenAI-compatible local endpoints
- LiteLLM-compatible local gateway

Implement real adapters where supported.
Provider capabilities must be explicitly identified.
Do not invent model names, quotas or availability.
No automatic provider switching without permission.

## 7. Long-Term Memory

- Persistent SQLite memory.
- User-approved personal facts and preferences.
- Project-specific context.
- Conversation summaries.
- Relevant memory retrieval.
- Memory search, editing and deletion.
- Memory provenance and timestamps.
- Explicit approval for sensitive memory.
- No silent storage of secrets.
- No uncontrolled context growth.
- Memory remains available across application restarts.

## 8. Voice Assistant

- Somali and English speech interaction.
- Push-to-talk microphone recording.
- Speech-to-text provider abstraction.
- Text-to-speech provider abstraction.
- Voice playback, pause and stop.
- Explicit microphone permission.
- Visible recording state.
- No always-on recording by default.
- Local audio processing where practical.
- Free provider options with clear limitations.
- No fabricated speech recognition or synthesis.
- Missing capabilities must be reported honestly.

## 9. Personal Productivity

- Tasks and to-do lists.
- Reminders and deadlines.
- Personal calendar.
- Project tracking.
- Gmail integration through official OAuth.
- Google Calendar integration through official OAuth.
- Email search, summaries and draft preparation.
- Explicit approval before sending email.
- Explicit approval before external calendar changes.

## 10. Research and Documents

- Public web research.
- Source links and citations.
- Research reports and saved findings.
- Scholarship and university research.
- Remote job research.
- PDF, TXT, Markdown and supported office documents.
- Document summaries and question answering.
- Document creation and export.
- Treat external content as untrusted data.
- Prevent private-network access through web retrieval.
- Respect access restrictions and provider terms.

## 11. AI Agents

Provide a bounded agent execution engine with:

- Research Agent
- Job Search Agent
- Scholarship Agent
- Email Agent
- Document Agent
- Personal Productivity Agent
- Computer Assistant

Agents must support:

- Task planning
- Tool selection
- Execution logs
- Progress reporting
- Cancellation
- Timeouts
- Step and resource limits
- Approval checkpoints
- Recovery from interrupted execution

## 12. MCP and Computer Control

- Support explicitly configured MCP tools.
- Validate tool arguments and results.
- Treat tool output as untrusted data.
- Tool allowlists and permission scopes.
- User-selected screenshot capture.
- Consent-controlled screen analysis.
- Optional controlled mouse and keyboard actions.
- Preview proposed actions before execution.
- Emergency stop control.
- No unrestricted shell execution.
- No automatic credential entry.
- No bypassing security controls.
- No hidden background surveillance.

## 13. Automation

- Scheduled tasks.
- Daily and weekly reports.
- Job and scholarship monitoring.
- Email monitoring.
- Reminder notifications.
- Persistent task execution history.
- Pause, resume, edit and cancel schedules.
- Prevent overlapping executions.
- Safe restart recovery.
- Explicit authorization for external actions.

Local automation operates only while the computer
and required application services are running.

Always-on cloud execution is an optional future
extension, not a requirement for the initial release.

## 14. Security and Privacy

- Context isolation enabled.
- Renderer sandbox enabled.
- Node integration disabled in renderer.
- Restrictive Content Security Policy.
- Validated IPC sender and payloads.
- Parameterized SQLite queries.
- Transactional database migrations.
- Secure credential storage with fail-closed behavior.
- No plaintext credential fallback.
- No telemetry by default.
- No arbitrary command execution.
- Prevent prompt injection from triggering actions.
- Require consent for sensitive external data transfers.
- Separate read-only and write permissions.
- Local backup and staged restore.
- Exclude credentials from portable backups.
- Clear privacy and data deletion controls.

## 15. Performance

- Optimized for older dual-core CPUs.
- Lazy-load expensive modules.
- Bound concurrency and memory consumption.
- Paginate large conversation histories.
- Avoid automatic background model loading.
- Support cancellation of expensive operations.
- Monitor disk and memory usage.
- Preserve existing user data during upgrades.

## 16. Final Deliverables

- Working desktop application.
- Source code and architecture documentation.
- Automated unit and integration tests.
- Electron desktop smoke tests.
- Linux amd64 Debian installer.
- Installation and upgrade instructions.
- Backup and restore verification.
- Private GitHub repository.
- Release notes and dependency license review.
- Manual acceptance checklist.

Implementation completion is not equivalent to
final release acceptance.
