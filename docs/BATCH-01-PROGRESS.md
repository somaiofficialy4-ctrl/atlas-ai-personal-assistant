# Batch 01
Read all four specifications. Starting from documentation only.
1. Build system, typed contracts and SQLite
2. Provider policy, streaming and recovery
3. Electron isolation, key storage and voice
4. React screens
5. Regression, desktop smoke and acceptance notes

Pending all checks. No external generation.

Milestone 1 implemented. Pinned npm dependencies, strict TS, validated commands and transactional schema with bounded history. Runtime checks pending.

Milestone 2 implemented. OpenAI-compatible cloud and gateway paths, Ollama NDJSON, SSE, explicit free policy, cancellation, rolling limits and persisted outcomes. Awaiting mock verification.

Milestone 3 implemented. Sandboxed window, sender validation, one-shot microphone authorization, keyring gating, isolated Python helpers. Live desktop and device checks outstanding.

Milestone 4 implemented. Nine React screens and local recording/playback wired. Starting integrated checks.

Milestone 5 in progress. First smoke build found a case collision, fixed by renaming localVoice. Chromium startup denied inside command sandbox. Xvfb run outside it passed with app sandbox intact. First 16 test cases passed directly. Added main-process send confirmation, persisted preference validation, attestation reset on key changes and more regressions. Final rerun pending.

## Final verification · 2026-12-14

Milestones 1–5 implemented and checked as far as available here. No commit, push, Batch 02 changes, cloud generation or model downloads. All application files are new and untracked. See [desktop guide](BATCH-01-RUNBOOK.md) for setup, boundaries, pricing references and manual acceptance.

- npm run typecheck passed
- npm run lint passed
- npm test passed 21 of 21, zero failures, cancellations or skips
- npm run build passed with separate lazy Markdown bundle
- npm run smoke passed under Xvfb outside the command sandbox with Electron sandbox enabled. Covered React composer, synthetic response, memory, history, navigation across nine screens and rejection of invalid IPC, key entry and microphone in smoke mode.
- git diff --check passed. New files checked separately.
- Local probe detected Tk and English eSpeak NG. A manual synthetic phrase produced 31,510 bytes of WAV audio. No Somali eSpeak voice or Python Vosk detected. No speech models downloaded.

Remaining verification needs a live audio device, installed language dependencies, disposable keyring and explicitly verified free-only servers. Account billing, LiteLLM routing, live model availability and hardware performance remain unverified. Memory matching is lexical, summaries are extracts, redaction is heuristic and ordinary SQLite data is unencrypted. No automatic retry or restart replay.

## December 15, 2026 — Post-implementation review

- Protected previous assistant responses during failed or cancelled retries.
- Successful retries replace the previous response without duplicate messages.
- Improved voice recording state management.
- Blocked model discovery on unverified free-only routes.
- Added graceful shutdown waiting for active requests.
- Added three regression tests.
- Typecheck, lint, 24/24 tests, build and desktop smoke passed.
- No paid API requests or additional AI coding quota consumed.

Remaining verification:
- Live microphone and Somali speech support.
- Dedicated shutdown and retry crash-recovery tests.
- Live provider billing and secure keyring validation.
- Voice recording race-condition testing.

Batch 02 started from 0833812. See [ongoing verification](BATCH-02-PROGRESS.md) for upgrade and regression results.

Batch 02 regression review · 2026-12-15. Retried responses now replace the original only after success without a temporary message. Added stale recording and synthesis guards and shutdown cancellation. All 39 tests and desktop smoke passed. Real microphone races and hardware checks remain open.

Batch 03 work from d1af451 is tracked in [the release progress log](BATCH-03-PROGRESS.md).
