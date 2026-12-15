# Batch 01 desktop guide

Use Linux x86_64, Node 24 and npm 12. From this repository run `npm ci`, `npm run build` and `npm start`. The first launch may fetch the pinned Electron runtime. Development uses the source tree, including `src/local.py`. No installer is required or provided in this batch. Xvfb and xauth are needed for `npm run smoke`. Keep Chromium sandbox support enabled.

## First conversation

1. Open Settings. Pick a provider and save its endpoint. Only one configuration is active. Switching replaces the active configuration. Encrypted keys remain scoped by provider and URL. Return to the same endpoint to erase its key.
2. If authentication is needed, use Enter or replace key. This opens a separate masked Tk window. Only use a trusted desktop with a working libsecret or KWallet backend. Key entry requires system Python 3 with Tk. Never paste keys into chats, profile, instructions, model names or memories.
3. Use Discover models or type a model ID. Discovery calls the saved endpoint when requested and counts against the local request cap. A listing indicates neither pricing nor support for generation. A server must support the protocol below, including streaming. Changing the model, URL, provider or key requires checking free eligibility again.
4. Verify billing is disabled, no paid fallback is configured and the exact route is free. If uncertain, keep verification unchecked. Save. Use New chat, write a non-sensitive prompt and confirm the destination. Stop aborts the request. Retry replaces the newest answer and can incur another quota use. Interrupted requests are marked on restart and never replayed.
5. Use History to search titles and message bodies, rename, archive, restore or delete. Restore an archived chat before sending. Delete removes linked messages and its summary. Separately saved manual memories remain until deleted in Memory.

## Free-only policy and capabilities

There is no paid mode. Eligibility references reviewed for this batch follow. Review these again before changing the allowlist in `src/providers.ts` or using an account whose terms may have changed.

- [Gemini pricing](https://ai.google.dev/gemini-api/docs/pricing) lists free standard input and output for gemini-3.1-flash-lite on the free tier. No grounding, caching or tools requested.
- [Groq plan limits](https://console.groq.com/docs/rate-limits) list openai/gpt-oss-20b on the free plan.
- [OpenRouter model variants](https://openrouter.ai/support) describe the :free suffix. Only explicit vendor/model:free IDs are allowed. Requests also specify zero prompt and completion price ceilings and disable provider fallback.
- Cloud URLs are fixed. These adapters use OpenAI-compatible GET /models and streamed POST /chat/completions. Model catalogs, authentication, limits and billing settings can change. The application cannot inspect account billing or guarantee provider compliance. An account capable of charges must not be used.
- Local and LiteLLM use the same OpenAI-compatible operations at a user-supplied base such as http://127.0.0.1:PORT/v1. Use only a trusted local server with a verified local-only inference route. Check the gateway configuration for aliases, upstream routing, plugins and fallbacks. The client cannot prove where a loopback server forwards traffic. No existing gateway configuration is read.
- Ollama uses the loopback server root, GET /api/tags and streamed POST /api/chat. Use an already installed local model. Cloud-style IDs are blocked. No pull or server startup is performed.
- No automatic retries or provider changes. The default local limit is 30 calls per provider in a rolling day, with at least two seconds between calls. A 429 response starts at least a minute of cooldown and longer Retry-After is honored. These are local controls, independent of provider quotas. API Usage reports supplied token counts only. Cancellations or errors may consume unreported tokens.

## Privacy and resource limits

Electron main owns SQLite, networking, permissions, fixed helper operations and encrypted key access. The isolated preload offers one schema-checked command channel and one text subscription. Responses render without raw HTML, images, navigable links or tools. Chat send approval is native. Only requested model discovery and confirmed chat operations use provider networking.

The local SQLite file under Electron userData contains **unencrypted** history, profile, memories, usage metadata and settings. Keys alone are encrypted. Protect the OS account and disk. Common credential patterns are rejected or redacted heuristically. This cannot detect all private data. Clipboard copies leave the app. Deletion does not erase existing external copies, OS snapshots or provider records. Usage metadata persists independently of conversation deletion.

Personalization defaults off. Language, instructions, the prompt and recent history accompany requests. When enabled, name, profile, linked extract and matching memories may also be sent. Retrieval ranks shared words, with priority for the current conversation's summary. Project entries use keyword matching. Summaries extract the first sentence fragment of up to six completed messages on request. Edit them in Memory. No background summarization or embeddings run.

History pages contain up to 30 messages. Lists show 20 items. Each generation uses up to 6,000 recent history characters, 1,800 personalization characters, 1,500 instruction characters and a 4,000-character prompt. The requested output cap is 1,024 tokens with a separate 16,000-character client ceiling. Server context limits and tokenization vary. One provider operation and one local helper can run at a time. System Health reports main process RSS, database size and free disk on refresh.

## Voice

Select English or Somali. This also sets the chat language instruction. Enable microphone once, approve the native prompt, then hold the talk button or space bar and release. The microphone session expires after 60 seconds. Audio remains in memory. Review playback, pause, stop or discard. Transcripts and spoken text can be moved to a draft without sending. Switching screens drops the recording.

Local speech output uses system libespeak-ng.so.1 where the chosen voice is detected. The application invokes /usr/bin/python3 in isolated mode. Recognition requires an already installed Python Vosk module visible to that interpreter and a compatible unpacked model at the location displayed on Voice (vosk-en or vosk-so under userData). Files are probed, model loading happens only on Transcribe. No model is bundled, searched for outside those folders or downloaded. No Somali voice or recognition model availability is assumed.

## Manual acceptance still needed

- Check real display layout, keyboard navigation, clipboard copy, microphone allow and deny paths, recording indicator, playback quality and device disconnect. Verify each installed speech language with non-sensitive samples. Verify unsupported languages remain unavailable.
- Verify key store, replace, restart, lockout and erase on a disposable keyring. Confirm secure storage stays unavailable when only basic text storage exists.
- With a known free-only route, check discovery, streamed Markdown, stop, retry, limits, consent cancellation and server disconnect. Use synthetic data only. Leave live integrations unverified when billing is uncertain.
- Restart offline, search saved history and memories, verify profile opt-in, archive/restore and deletion. Test responsiveness and resource use on the target laptop with representative history.
