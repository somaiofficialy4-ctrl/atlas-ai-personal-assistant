# Batch 01 — Core AI Assistant

## Objective

Implement the complete core desktop assistant described
in Sections 2 through 8 of MASTER_SPEC.md, together
with the applicable security and performance requirements.

## Required Implementation

### A. Desktop Foundation

- Electron, React and TypeScript application.
- Secure main/preload/renderer architecture.
- Sidebar navigation and dashboard.
- Chat, History, Memory, Voice, Profile, Settings,
  API Usage and System Health screens.
- Responsive, professional interface.
- SQLite persistence and versioned migrations.
- Safe startup and shutdown.

### B. AI Provider Engine

- Shared typed provider interface.
- Gemini, Groq, OpenRouter, Ollama and configurable
  local OpenAI-compatible adapters.
- Support the existing LiteLLM local gateway.
- Provider and model configuration.
- Capability discovery where supported.
- Secure credential storage.
- Streaming and cancellation.
- Bounded context and output.
- Request limits and cooldowns.
- Sanitized errors and usage records.
- Strict Free Mode enforcement.
- No automatic paid fallback.

### C. AI Chat

- Persistent conversations and messages.
- Streaming responses.
- Markdown and code blocks.
- Copy response.
- Stop and retry generation.
- Search and rename conversations.
- Archive and delete with confirmation.
- Model selection and system instructions.
- Offline access to saved history.

### D. Memory and Profile

- Editable personal profile.
- User-approved persistent memories.
- Memory search and management.
- Relevant context retrieval.
- Memory provenance and timestamps.
- Bounded context injection.
- Conversation summaries.
- Privacy and deletion controls.

### E. Voice Assistant

- Explicit microphone permission.
- Push-to-talk recording.
- Speech recognition and synthesis adapters.
- Somali and English language selection.
- Audio playback controls.
- Clear provider availability and dependency status.
- Functional supported free or local voice options.
- No automatic large model downloads.
- No fake transcription or audio generation.

### F. Security and Reliability

- Secure Electron configuration.
- Validated IPC.
- Encrypted credentials.
- Fail closed if secure storage is unavailable.
- Transactional migrations.
- Parameterized queries.
- Provider URL validation.
- No arbitrary shell execution.
- Cancellation and interruption recovery.
- Sensitive information redaction.
- No telemetry.

### G. Verification

Add tests covering:

- Fresh database initialization.
- Migration safety and rollback.
- Conversation persistence.
- Provider configuration.
- Strict Free Mode.
- Credential handling.
- Streaming and cancellation.
- Provider errors and rate limits.
- Memory retrieval and deletion.
- Voice input validation.
- IPC validation.
- Restart recovery.

Add an isolated desktop smoke test using mocked
providers and temporary application data.

## Acceptance Criteria

- Application builds and launches.
- Core screens are functional.
- Conversations and memories survive restart.
- Provider requests require valid configuration.
- No real paid API calls during development.
- No plaintext credential storage.
- Typecheck, lint, tests and build pass.
- Desktop smoke test passes where supported.
- Unsupported voice or provider capabilities are
  explicitly documented, not presented as working.
- All remaining limitations are reported.
- No Batch 02 implementation.

Maintain docs/BATCH-01-PROGRESS.md with completed
milestones, test results and outstanding issues.
