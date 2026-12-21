# Master specification coverage

Implemented means present in source with local checks or source review. Mocked means external integration used a synthetic transport or tool. Pending identifies live acceptance. Partial and disabled rows describe the remaining limits. See [acceptance](MANUAL-ACCEPTANCE.md) and [results](BATCH-03-PROGRESS.md).

## 1. Product Vision

| ID | Requirement | Status | Evidence or boundary |
|---|---|---|---|
| 1 | Local-first Linux desktop | Partial | Local Linux desktop with bounded tools. Live acceptance pending |

## 2. Target Environment

| ID | Requirement | Status | Evidence or boundary |
|---|---|---|---|
| 2.1 | Kali Linux x86_64 | Pending | Host model, graphics, swap and physical laptop acceptance unverified |
| 2.2 | HP EliteBook 840 G1 | Pending | Host model, graphics, swap and physical laptop acceptance unverified |
| 2.3 | Intel Core i5-4300U, 2 cores / 4 threads | Pending | Host model, graphics, swap and physical laptop acceptance unverified |
| 2.4 | 16 GB RAM | Pending | Host model, graphics, swap and physical laptop acceptance unverified |
| 2.5 | 12 GB swap | Pending | Host model, graphics, swap and physical laptop acceptance unverified |
| 2.6 | Integrated Intel graphics | Pending | Host model, graphics, swap and physical laptop acceptance unverified |
| 2.7 | Node.js 24 | Implemented | Node 24.22.2, npm 12.2.2, Python 3.14.10 and scripts/measure.mts |
| 2.8 | npm 12 | Implemented | Node 24.22.2, npm 12.2.2, Python 3.14.10 and scripts/measure.mts |
| 2.9 | Python 3.14 | Implemented | Node 24.22.2, npm 12.2.2, Python 3.14.10 and scripts/measure.mts |
| 2.10 | CPU-first execution | Implemented | Node 24.22.2, npm 12.2.2, Python 3.14.10 and scripts/measure.mts |
| 2.11 | Low memory and disk consumption | Partial | Bounded workloads measured on build host only |

## 3. Technology

| ID | Requirement | Status | Evidence or boundary |
|---|---|---|---|
| 3.1 | Electron desktop runtime | Implemented | main.ts, ui.tsx, store.ts, contracts.ts and scripts/package.py |
| 3.2 | React and TypeScript | Implemented | main.ts, ui.tsx, store.ts, contracts.ts and scripts/package.py |
| 3.3 | Node.js backend | Implemented | main.ts, ui.tsx, store.ts, contracts.ts and scripts/package.py |
| 3.4 | SQLite persistent storage | Implemented | main.ts, ui.tsx, store.ts, contracts.ts and scripts/package.py |
| 3.5 | Typed and validated IPC | Implemented | main.ts, ui.tsx, store.ts, contracts.ts and scripts/package.py |
| 3.6 | Electron secure storage | Pending | Secure backend check implemented. Real keyring pending |
| 3.7 | Modular provider and tool architecture | Implemented | main.ts, ui.tsx, store.ts, contracts.ts and scripts/package.py |
| 3.8 | Linux Debian installer | Implemented | main.ts, ui.tsx, store.ts, contracts.ts and scripts/package.py |
| 3.9 | Git version control | Implemented | main.ts, ui.tsx, store.ts, contracts.ts and scripts/package.py |

## 4. Strict Free Mode

| ID | Requirement | Status | Evidence or boundary |
|---|---|---|---|
| 4.1 | Strict Free Mode enabled by default. | Implemented | providers.ts policy, service.ts usage and core.test.ts |
| 4.2 | No paid API requests or automatic purchases. | Implemented | providers.ts policy, service.ts usage and core.test.ts |
| 4.3 | No automatic paid model fallback. | Implemented | providers.ts policy, service.ts usage and core.test.ts |
| 4.4 | Require explicit provider configuration. | Implemented | providers.ts policy, service.ts usage and core.test.ts |
| 4.5 | Verify free-tier eligibility where possible. | Partial | Allowlist and attestation. No access to account billing |
| 4.6 | Require user attestation when billing cannot be verified. | Implemented | providers.ts policy, service.ts usage and core.test.ts |
| 4.7 | Track requests, tokens, errors and local usage limits. | Partial | Token counts depend on upstream usage fields |
| 4.8 | Respect provider rate limits and cooldowns. | Implemented | providers.ts policy, service.ts usage and core.test.ts |
| 4.9 | No hidden retries or unlimited agent loops. | Implemented | providers.ts policy, service.ts usage and core.test.ts |
| 4.10 | Never expose credentials to the renderer or logs. | Partial | Vault isolation and pattern defenses. Arbitrary user text cannot be classified perfectly |
| 4.11 | Existing Codex subscription quota may be used for development. | Optional | Development allowance only |
| 4.12 | No additional paid services. | Implemented | providers.ts policy, service.ts usage and core.test.ts |

## 5. Core AI Assistant

| ID | Requirement | Status | Evidence or boundary |
|---|---|---|---|
| 5.1 | Modern responsive desktop dashboard. | Implemented | ui.tsx, Settings.tsx, service.ts, core.test.ts and desktop.ts |
| 5.2 | AI chat with streaming responses. | Mocked | Real generation and bilingual quality pending |
| 5.3 | Markdown and code rendering. | Implemented | ui.tsx, Settings.tsx, service.ts, core.test.ts and desktop.ts |
| 5.4 | Conversation history, search and organization. | Implemented | ui.tsx, Settings.tsx, service.ts, core.test.ts and desktop.ts |
| 5.5 | Create, rename, archive and delete conversations. | Implemented | ui.tsx, Settings.tsx, service.ts, core.test.ts and desktop.ts |
| 5.6 | Stop generation and manually retry. | Implemented | ui.tsx, Settings.tsx, service.ts, core.test.ts and desktop.ts |
| 5.7 | Model and provider selection. | Implemented | ui.tsx, Settings.tsx, service.ts, core.test.ts and desktop.ts |
| 5.8 | Configurable system instructions. | Implemented | ui.tsx, Settings.tsx, service.ts, core.test.ts and desktop.ts |
| 5.9 | Somali and English interaction. | Mocked | Real generation and bilingual quality pending |
| 5.10 | Offline access to saved conversations. | Implemented | ui.tsx, Settings.tsx, service.ts, core.test.ts and desktop.ts |
| 5.11 | Personal profile and preferences. | Implemented | ui.tsx, Settings.tsx, service.ts, core.test.ts and desktop.ts |

## 6. AI Providers

| ID | Requirement | Status | Evidence or boundary |
|---|---|---|---|
| 6.1 | Google Gemini | Mocked | providers.ts streaming and discovery with synthetic transports |
| 6.2 | Groq | Mocked | providers.ts streaming and discovery with synthetic transports |
| 6.3 | OpenRouter | Mocked | providers.ts streaming and discovery with synthetic transports |
| 6.4 | Local Ollama | Mocked | providers.ts streaming and discovery with synthetic transports |
| 6.5 | Configurable OpenAI-compatible local endpoints | Mocked | providers.ts streaming and discovery with synthetic transports |
| 6.6 | LiteLLM-compatible local gateway | Mocked | providers.ts streaming and discovery with synthetic transports |

## 7. Long-Term Memory

| ID | Requirement | Status | Evidence or boundary |
|---|---|---|---|
| 7.1 | Persistent SQLite memory. | Implemented | store.ts, service.ts and restart tests in core.test.ts |
| 7.2 | User-approved personal facts and preferences. | Implemented | store.ts, service.ts and restart tests in core.test.ts |
| 7.3 | Project-specific context. | Partial | Keyword matching and sentence extracts. No semantic ranking |
| 7.4 | Conversation summaries. | Partial | Keyword matching and sentence extracts. No semantic ranking |
| 7.5 | Relevant memory retrieval. | Partial | Keyword matching and sentence extracts. No semantic ranking |
| 7.6 | Memory search, editing and deletion. | Implemented | store.ts, service.ts and restart tests in core.test.ts |
| 7.7 | Memory provenance and timestamps. | Implemented | store.ts, service.ts and restart tests in core.test.ts |
| 7.8 | Explicit approval for sensitive memory. | Implemented | store.ts, service.ts and restart tests in core.test.ts |
| 7.9 | No silent storage of secrets. | Partial | Pattern checks on user-approved memories |
| 7.10 | No uncontrolled context growth. | Implemented | store.ts, service.ts and restart tests in core.test.ts |
| 7.11 | Memory remains available across application restarts. | Implemented | store.ts, service.ts and restart tests in core.test.ts |

## 8. Voice Assistant

| ID | Requirement | Status | Evidence or boundary |
|---|---|---|---|
| 8.1 | Somali and English speech interaction. | Partial | English eSpeak detected. No Somali voice or recognition engine here |
| 8.2 | Push-to-talk microphone recording. | Pending | Desktop controls implemented. Real recording and playback pending |
| 8.3 | Speech-to-text provider abstraction. | Implemented | Voice.tsx, localVoice.ts and local.py |
| 8.4 | Text-to-speech provider abstraction. | Implemented | Voice.tsx, localVoice.ts and local.py |
| 8.5 | Voice playback, pause and stop. | Pending | Desktop controls implemented. Real recording and playback pending |
| 8.6 | Explicit microphone permission. | Pending | Desktop controls implemented. Real recording and playback pending |
| 8.7 | Visible recording state. | Pending | Desktop controls implemented. Real recording and playback pending |
| 8.8 | No always-on recording by default. | Implemented | Voice.tsx, localVoice.ts and local.py |
| 8.9 | Local audio processing where practical. | Pending | Desktop controls implemented. Real recording and playback pending |
| 8.10 | Free provider options with clear limitations. | Partial | English eSpeak detected. No Somali voice or recognition engine here |
| 8.11 | No fabricated speech recognition or synthesis. | Implemented | Voice.tsx, localVoice.ts and local.py |
| 8.12 | Missing capabilities must be reported honestly. | Implemented | Voice.tsx, localVoice.ts and local.py |

## 9. Personal Productivity

| ID | Requirement | Status | Evidence or boundary |
|---|---|---|---|
| 9.1 | Tasks and to-do lists. | Implemented | Workspace.tsx, work.ts, GooglePanel.tsx and google.ts |
| 9.2 | Reminders and deadlines. | Pending | Reminder acknowledgement tested. Desktop delivery pending |
| 9.3 | Personal calendar. | Mocked | Google primary calendar and Gmail. Local project tracking is tested separately |
| 9.4 | Project tracking. | Implemented | Task grouping, rename and deletion tests |
| 9.5 | Gmail integration through official OAuth. | Mocked | Google primary calendar and Gmail. Local project tracking is tested separately |
| 9.6 | Google Calendar integration through official OAuth. | Mocked | Google primary calendar and Gmail. Local project tracking is tested separately |
| 9.7 | Email search, summaries and draft preparation. | Partial | Snippet summaries, inline plain text and transient drafts |
| 9.8 | Explicit approval before sending email. | Mocked | Google primary calendar and Gmail. Local project tracking is tested separately |
| 9.9 | Explicit approval before external calendar changes. | Mocked | Google primary calendar and Gmail. Local project tracking is tested separately |

## 10. Research and Documents

| ID | Requirement | Status | Evidence or boundary |
|---|---|---|---|
| 10.1 | Public web research. | Mocked | Approved public URLs, keyword extracts and optional Wikipedia title lookup. Live sites pending |
| 10.2 | Source links and citations. | Mocked | Approved public URLs, keyword extracts and optional Wikipedia title lookup. Live sites pending |
| 10.3 | Research reports and saved findings. | Implemented | research.ts, reports.ts, extract.py, ReportPanel.tsx and release.test.ts |
| 10.4 | Scholarship and university research. | Mocked | Approved public URLs, keyword extracts and optional Wikipedia title lookup. Live sites pending |
| 10.5 | Remote job research. | Mocked | Approved public URLs, keyword extracts and optional Wikipedia title lookup. Live sites pending |
| 10.6 | PDF, TXT, Markdown and supported office documents. | Implemented | research.ts, reports.ts, extract.py, ReportPanel.tsx and release.test.ts |
| 10.7 | Document summaries and question answering. | Partial | Local extracts and optional approved model analysis, first 3,000 characters |
| 10.8 | Document creation and export. | Implemented | research.ts, reports.ts, extract.py, ReportPanel.tsx and release.test.ts |
| 10.9 | Treat external content as untrusted data. | Implemented | research.ts, reports.ts, extract.py, ReportPanel.tsx and release.test.ts |
| 10.10 | Prevent private-network access through web retrieval. | Mocked | Approved public URLs, keyword extracts and optional Wikipedia title lookup. Live sites pending |
| 10.11 | Respect access restrictions and provider terms. | Partial | Public HTTPS text only. Operator must verify rights and usage terms |

## 11. AI Agents

| ID | Requirement | Status | Evidence or boundary |
|---|---|---|---|
| 11.1 | Research Agent | Mocked | Fixed plans with mock tools. File extraction also tested locally |
| 11.2 | Job Search Agent | Mocked | Fixed plans with mock tools. File extraction also tested locally |
| 11.3 | Scholarship Agent | Mocked | Fixed plans with mock tools. File extraction also tested locally |
| 11.4 | Email Agent | Mocked | Fixed plans with mock tools. File extraction also tested locally |
| 11.5 | Document Agent | Mocked | Fixed plans with mock tools. File extraction also tested locally |
| 11.6 | Personal Productivity Agent | Implemented | actions.ts, agents.ts, work.ts and seven-plan fixture |
| 11.7 | Computer Assistant | Partial | Single X11 display and local statistics. No visual recognition |
| 11.8 | Task planning | Partial | Predefined plans and registered tools only |
| 11.9 | Tool selection | Partial | Predefined plans and registered tools only |
| 11.10 | Execution logs | Implemented | actions.ts, agents.ts, work.ts and seven-plan fixture |
| 11.11 | Progress reporting | Implemented | actions.ts, agents.ts, work.ts and seven-plan fixture |
| 11.12 | Cancellation | Implemented | actions.ts, agents.ts, work.ts and seven-plan fixture |
| 11.13 | Timeouts | Implemented | actions.ts, agents.ts, work.ts and seven-plan fixture |
| 11.14 | Step and resource limits | Implemented | actions.ts, agents.ts, work.ts and seven-plan fixture |
| 11.15 | Approval checkpoints | Implemented | actions.ts, agents.ts, work.ts and seven-plan fixture |
| 11.16 | Recovery from interrupted execution | Implemented | actions.ts, agents.ts, work.ts and seven-plan fixture |

## 12. MCP and Computer Control

| ID | Requirement | Status | Evidence or boundary |
|---|---|---|---|
| 12.1 | Support explicitly configured MCP tools. | Mocked | Allowlisted loopback JSON subset. Trusted server acceptance pending |
| 12.2 | Validate tool arguments and results. | Mocked | Allowlisted loopback JSON subset. Trusted server acceptance pending |
| 12.3 | Treat tool output as untrusted data. | Mocked | Allowlisted loopback JSON subset. Trusted server acceptance pending |
| 12.4 | Tool allowlists and permission scopes. | Mocked | Allowlisted loopback JSON subset. Trusted server acceptance pending |
| 12.5 | User-selected screenshot capture. | Partial | One X11 screen with local crop and contrast. Live capture pending |
| 12.6 | Consent-controlled screen analysis. | Partial | One X11 screen with local crop and contrast. Live capture pending |
| 12.7 | Optional controlled mouse and keyboard actions. | Disabled | Optional input injection has no verified safe target confinement |
| 12.8 | Preview proposed actions before execution. | Implemented | mcp.ts, capture.ts, region.ts and main.ts |
| 12.9 | Emergency stop control. | Implemented | mcp.ts, capture.ts, region.ts and main.ts |
| 12.10 | No unrestricted shell execution. | Implemented | mcp.ts, capture.ts, region.ts and main.ts |
| 12.11 | No automatic credential entry. | Implemented | mcp.ts, capture.ts, region.ts and main.ts |
| 12.12 | No bypassing security controls. | Implemented | mcp.ts, capture.ts, region.ts and main.ts |
| 12.13 | No hidden background surveillance. | Implemented | mcp.ts, capture.ts, region.ts and main.ts |

## 13. Automation

| ID | Requirement | Status | Evidence or boundary |
|---|---|---|---|
| 13.1 | Scheduled tasks. | Implemented | schedules.ts, agents.ts and desktop timer in main.ts |
| 13.2 | Daily and weekly reports. | Implemented | schedules.ts, agents.ts and desktop timer in main.ts |
| 13.3 | Job and scholarship monitoring. | Mocked | Scheduled reads require a person to approve each occurrence |
| 13.4 | Email monitoring. | Mocked | Scheduled reads require a person to approve each occurrence |
| 13.5 | Reminder notifications. | Pending | Native desktop delivery needs acceptance |
| 13.6 | Persistent task execution history. | Implemented | schedules.ts, agents.ts and desktop timer in main.ts |
| 13.7 | Pause, resume, edit and cancel schedules. | Implemented | schedules.ts, agents.ts and desktop timer in main.ts |
| 13.8 | Prevent overlapping executions. | Implemented | schedules.ts, agents.ts and desktop timer in main.ts |
| 13.9 | Safe restart recovery. | Implemented | schedules.ts, agents.ts and desktop timer in main.ts |
| 13.10 | Explicit authorization for external actions. | Implemented | schedules.ts, agents.ts and desktop timer in main.ts |

## 14. Security and Privacy

| ID | Requirement | Status | Evidence or boundary |
|---|---|---|---|
| 14.1 | Context isolation enabled. | Implemented | main.ts, index.html, contracts.ts, service.ts and backup.ts |
| 14.2 | Renderer sandbox enabled. | Implemented | main.ts, index.html, contracts.ts, service.ts and backup.ts |
| 14.3 | Node integration disabled in renderer. | Implemented | main.ts, index.html, contracts.ts, service.ts and backup.ts |
| 14.4 | Restrictive Content Security Policy. | Implemented | main.ts, index.html, contracts.ts, service.ts and backup.ts |
| 14.5 | Validated IPC sender and payloads. | Implemented | main.ts, index.html, contracts.ts, service.ts and backup.ts |
| 14.6 | Parameterized SQLite queries. | Implemented | main.ts, index.html, contracts.ts, service.ts and backup.ts |
| 14.7 | Transactional database migrations. | Implemented | main.ts, index.html, contracts.ts, service.ts and backup.ts |
| 14.8 | Secure credential storage with fail-closed behavior. | Mocked | Fail-closed gating tested. Real keyring pending |
| 14.9 | No plaintext credential fallback. | Mocked | Fail-closed gating tested. Real keyring pending |
| 14.10 | No telemetry by default. | Implemented | main.ts, index.html, contracts.ts, service.ts and backup.ts |
| 14.11 | No arbitrary command execution. | Implemented | main.ts, index.html, contracts.ts, service.ts and backup.ts |
| 14.12 | Prevent prompt injection from triggering actions. | Implemented | main.ts, index.html, contracts.ts, service.ts and backup.ts |
| 14.13 | Require consent for sensitive external data transfers. | Implemented | main.ts, index.html, contracts.ts, service.ts and backup.ts |
| 14.14 | Separate read-only and write permissions. | Implemented | main.ts, index.html, contracts.ts, service.ts and backup.ts |
| 14.15 | Local backup and staged restore. | Implemented | Logical snapshots, stage and rollback tests. Only recognized secret patterns in free text are blocked |
| 14.16 | Exclude credentials from portable backups. | Implemented | Logical snapshots, stage and rollback tests. Only recognized secret patterns in free text are blocked |
| 14.17 | Clear privacy and data deletion controls. | Implemented | main.ts, index.html, contracts.ts, service.ts and backup.ts |

## 15. Performance

| ID | Requirement | Status | Evidence or boundary |
|---|---|---|---|
| 15.1 | Optimized for older dual-core CPUs. | Pending | Measured synthetic workload. Target hardware performance pending |
| 15.2 | Lazy-load expensive modules. | Implemented | store.ts, providers.ts, scripts/measure.mts and System Health |
| 15.3 | Bound concurrency and memory consumption. | Implemented | store.ts, providers.ts, scripts/measure.mts and System Health |
| 15.4 | Paginate large conversation histories. | Implemented | store.ts, providers.ts, scripts/measure.mts and System Health |
| 15.5 | Avoid automatic background model loading. | Implemented | store.ts, providers.ts, scripts/measure.mts and System Health |
| 15.6 | Support cancellation of expensive operations. | Partial | Stop aborts async work. Native pickers and synchronous SQLite phases may need to finish |
| 15.7 | Monitor disk and memory usage. | Implemented | store.ts, providers.ts, scripts/measure.mts and System Health |
| 15.8 | Preserve existing user data during upgrades. | Partial | Synthetic schema upgrades tested. In-place installed upgrade pending |

## 16. Final Deliverables

| ID | Requirement | Status | Evidence or boundary |
|---|---|---|---|
| 16.1 | Working desktop application. | Implemented | README, release guides, scripts/package.py and tests |
| 16.2 | Source code and architecture documentation. | Implemented | README, release guides, scripts/package.py and tests |
| 16.3 | Automated unit and integration tests. | Implemented | README, release guides, scripts/package.py and tests |
| 16.4 | Electron desktop smoke tests. | Implemented | README, release guides, scripts/package.py and tests |
| 16.5 | Linux amd64 Debian installer. | Implemented | README, release guides, scripts/package.py and tests |
| 16.6 | Installation and upgrade instructions. | Implemented | README, release guides, scripts/package.py and tests |
| 16.7 | Backup and restore verification. | Implemented | README, release guides, scripts/package.py and tests |
| 16.8 | Private GitHub repository. | Deferred | Private repository upload outside authorization |
| 16.9 | Release notes and dependency license review. | Partial | Dependency inventory and license notices prepared. Legal release approval pending |
| 16.10 | Manual acceptance checklist. | Implemented | README, release guides, scripts/package.py and tests |
