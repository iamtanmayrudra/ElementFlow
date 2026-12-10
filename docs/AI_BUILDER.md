# AI builder

Phase 5 adds two AI features on top of the visual editor:

1. **Create with AI** on `/components`: describe a component, get a validated component document, open it in the same visual editor as a manually created one.
2. **Ask AI** in the editor's left panel (AI tab): describe a change to the selected node (or the whole component). The model returns a small patch that is validated and applied as one undo step.

The model never writes to the document directly. It returns JSON, which the server validates against the same schema the editor uses and, for edits, resolves into a patch that the client applies to its current document.

## Architecture

```
browser                          server (Next.js route handlers)                  model
───────                          ──────────────────────────────                  ─────
GenerateComponentForm ─┐
AiAssistantPanel ──────┼─ fetch ─► /api/ai/generate | /api/ai/modify
                       │           handleAIRequest()
                       │             ├─ body + rate limit checks
                       │             └─ createAIComponentService(provider)
                       │                  ├─ prompt-builder (system + user messages)
                       │                  ├─ provider.complete()  ───────────────► Anthropic API
                       │                  │                                       (or demo provider)
                       │                  ├─ extractJson → Zod → materialize / resolvePatch
                       │                  └─ repair loop (≤ 3 attempts, problems fed back)
                       ◄─ { ok, document | patch, summary, provider, attempts }
  localDocumentStorage.save / applyAiPatch (editor store, undoable)
```

| Layer | Location | Responsibility |
| --- | --- | --- |
| Core contract | `src/core/ai/` | Errors, provider interface, prompt building, JSON extraction, draft materialisation, patch resolve/apply, the generate/modify service with repair loop. No React, no Node APIs. |
| Providers | `src/services/ai/` | `anthropic-provider.ts` (official `@anthropic-ai/sdk`), `demo-provider.ts` (deterministic, no network), `provider-factory.ts` (picks one from env), `rate-limit.ts`, `request-handler.ts` (HTTP-level validation, limits, error mapping). |
| Routes | `src/app/api/ai/` | `generate/route.ts`, `modify/route.ts` (POST), `status/route.ts` (GET, reports the active provider). |
| Feature UI | `src/features/ai-builder/` | Client service, `useAIRequest` hook, status notes (demo notice, loading with cancel, failure with retry), generate form, editor assistant panel. |
| Editor | `src/features/visual-editor/store/editor.store.ts` | `applyAiPatch(patch)` applies a resolved patch as one commit, so Undo reverts it. |

### Provider abstraction

```ts
interface AIProvider {
  readonly name: string;
  complete(request: AICompletionRequest): Promise<AICompletion>;
}
```

`AICompletionRequest` carries a `system` prompt, the `messages` and an `AbortSignal`. The service never looks at provider-specific shapes; it only receives text and usage. Adding a provider means implementing `complete` and registering it in `provider-factory.ts`.

### Output contract

- **Generate** → `{ name, summary, tokens?, root }` where `root` is a draft node tree (no ids). `materializeNode` assigns fresh ids, merges type defaults, and converts `styles.{base,tablet,mobile}` into the document's base and responsive styles.
- **Modify** → `{ summary, operations[] }` with operations `updateNode | insertNode | removeNode | moveNode`. Styles are keyed `base | tablet | mobile`; a `null` value removes a property. `resolvePatch` checks node ids against the document it was given, assigns ids to inserted nodes, and returns a *resolved* patch. The client applies that patch to its **current** document, so edits made while a request was in flight are not overwritten.

Everything the model returns is checked before use: JSON extraction, Zod schema for the response, the component document schema (`parseComponentDocument`) for generated documents, and `applyPatch` on a copy for modifications. Style values pass the same allowlist and `isSafeStyleValue` check as manual edits, and colours must reference `token(...)` names.

### Repair loop

When validation fails, the service sends the model a repair message that lists the problems (at most eight, see `format-issues.ts`) and asks for a corrected response. It makes at most `DEFAULT_MAX_ATTEMPTS = 3` attempts in total. Errors that are not about output quality (refusal, rate limit, timeout, provider unavailable) are not retried by the loop.

## Providers and configuration

| Variable | Default | Purpose |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | unset | Enables the Anthropic provider. Read on the server only; never sent to the browser. |
| `COMPOFORGE_AI_PROVIDER` | `anthropic` if a key is set, otherwise `demo` | Force `anthropic` or `demo`. |
| `COMPOFORGE_AI_MODEL` | `claude-opus-5-5` | Model id for the Anthropic provider. |
| `COMPOFORGE_AI_EFFORT` | `medium` | `output_config.effort`. Only sent for the default model. |

Copy `.env.example` to `.env.local` to set these. `.env*` files are git-ignored.

### Anthropic provider

- Uses the official `@anthropic-ai/sdk` (1.x). No OpenAI-compatible shim.
- The default model is `claude-opus-5-5`. Requests send no thinking or temperature parameters.
- `max_tokens` is 16000, the SDK timeout is 55 seconds, and `maxRetries` is 1. The route enforces its own 90-second ceiling.
- Refusals and `max_tokens` stops are mapped to `refused` and `invalid_output` errors; SDK errors map to `rate_limited`, `timeout` or `provider_unavailable`.
- Server-side refusal fallbacks are intentionally not used.
- The provider was tested with a fake client in unit tests. It has **not** been run against the live API in this project, because no key was available during development.

### Demo provider

When no key is configured, the server uses a deterministic, offline provider. It recognises a small vocabulary: pricing, login/auth, contact, newsletter, features, testimonials and hero templates, plus simple edits (change text, add or remove an element, set a colour, make bigger or smaller, centre, round corners, stack on mobile or tablet). Anything else returns an empty patch with an explanation, so the UI shows a clear message instead of inventing a change. The UI shows a "Demo mode" notice whenever it is active.

## Security and limits

| Limit | Value | Where |
| --- | --- | --- |
| Prompt length | 3 to 1000 characters | `service.ts` (`MIN_PROMPT_LENGTH`, `MAX_PROMPT_LENGTH`) |
| Request body | 400 KB | `request-handler.ts` |
| Document JSON sent to the model (modify) | 200 000 characters | `service.ts` (`MAX_DOCUMENT_JSON_LENGTH`) |
| Operations per patch | 50 | `patch.ts` (`MAX_PATCH_OPERATIONS`) |
| Document depth / nodes | 32 / 2000 | existing schema limits |
| Repair attempts | 3 | `service.ts` (`DEFAULT_MAX_ATTEMPTS`) |
| Rate limit | 12 requests per minute per client | `rate-limit.ts` |
| Request timeout | 90 seconds | `request-handler.ts` |

- **Credentials stay on the server.** The browser only calls `/api/ai/*` and receives the provider name, never the key.
- **Bodies are validated** with Zod and must be `application/json`.
- **Errors are safe.** Responses contain a code, a short message and `retryable`. Stack traces, provider payloads and prompts are not returned.
- **Logs contain no prompts.** The route logs status, provider, model, attempts and usage only.
- **Rate limiting is in-memory and per instance.** The key is the first `x-forwarded-for` address. On a multi-instance deployment each instance has its own window; a shared store (for example Redis) is needed for a global limit. This is a known limitation.
- Generated styles can only use the allowlisted properties and token references, so model output cannot inject arbitrary CSS or markup.

## API

All routes return `{ ok: true, ... }` or `{ ok: false, error: { code, message, retryable } }`.

| Method and path | Request body | Success response |
| --- | --- | --- |
| `GET /api/ai/status` | — | `{ provider: "anthropic" \| "demo" }` |
| `POST /api/ai/generate` | `{ prompt: string }` | `{ document, summary, provider, attempts, usage }` |
| `POST /api/ai/modify` | `{ instruction, document, selectedNodeId? }` | `{ patch, summary, provider, attempts, usage }` |

Error codes: `invalid_request` (400), `unsupported` (422, the model could not make the requested change), `refused` (422), `invalid_output` (502), `rate_limited` (429), `not_configured` (503), `provider_unavailable` (502), `timeout` (504), `conflict` (409), `aborted` (499).

## Persistence

AI-generated documents are stored in browser localStorage like every other editor document. They get ids of the form `ai-<12 hex characters>` and appear in the "Saved in this browser" list on `/components`. Reloading `/editor/ai-…` restores them. Nothing is stored on the server; server persistence arrives in Phase 8.

## Testing

- `tests/unit/ai-core.test.ts`: JSON extraction, draft materialisation, patch resolution and application.
- `tests/unit/ai-service.test.ts`: generate and modify through the service, including the repair loop and the demo provider's coverage of prompts.
- `tests/unit/ai-server.test.ts`: request handler validation, rate limiting, status mapping, logging without prompts.
- `tests/unit/ai-anthropic-provider.test.ts`: SDK request shape, error mapping, refusal and length stops, using a fake client.

Browser verification (manual, Phase 5): Create with AI from `/components` opens `/editor/ai-…` in the same editor; the document survives a reload; the AI tab applies "Make the heading bigger" as one undoable step; an unsupported instruction shows a clear message and leaves the document unchanged.

## Known limitations

- The Anthropic provider has not been exercised against the live API in this project.
- Demo mode understands only the vocabulary above; it is not a general generator.
- Rate limiting is per process, not global.
- AI documents exist only in the browser that created them.
- There are no component or end-to-end tests for the AI UI.
