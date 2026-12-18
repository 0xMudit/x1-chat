# Story 21: Max performance mode (use all PC resources)

**Size:** Medium
**Depends on:** 15, 17
**Status:** Done

## User story

As a user, I want X1 Chat to use all the CPU and GPU resources of my PC when it starts, so that replies are as fast as possible.

## What happens at startup

1. The Electron shell turns on GPU rendering flags and stops Chromium from throttling the window in the background.
2. If X1 Chat starts Ollama itself, it starts it with max-performance settings:
   - `OLLAMA_FLASH_ATTENTION=1`
   - `OLLAMA_KV_CACHE_TYPE=q8_0`
   - `OLLAMA_NUM_PARALLEL=1`
   - `OLLAMA_MAX_LOADED_MODELS=1`
   - `OLLAMA_KEEP_ALIVE=-1`
3. After the model list loads, the app calls `POST /api/preload` for the selected model. Ollama loads the model into RAM/VRAM and keeps it there (`keep_alive: -1`).
4. Every chat request sends:
   - `num_thread` = all logical CPU threads (`os.availableParallelism()`)
   - `num_batch` = 1024 (larger prompt batch)
   - `num_ctx` = the context window from Settings
   - `keep_alive: -1` (the model stays loaded between replies)

Ollama uses the GPU automatically when one is available.

## Acceptance criteria

- [x] `lib/performance.ts` detects all logical CPU threads and returns `num_thread` and `num_batch`.
- [x] Chat requests merge max-performance options with the user's options (user options win).
- [x] The selected model is preloaded at startup and when the user switches models.
- [x] The model stays loaded (`keep_alive: -1`) between requests.
- [x] The desktop shell starts Ollama with the max-performance environment when it has to start Ollama.
- [x] The desktop shell enables GPU rasterization, zero-copy, and background throttling off.
- [x] `X1_MAX_PERFORMANCE=0` turns off the request-level max-performance options.
- [x] Typecheck and unit tests pass.

## Notes

- If Ollama is already running before X1 Chat starts, the `OLLAMA_*` environment values do not change for that process. The request options (`num_thread`, `num_batch`, `keep_alive`) still apply.
- Keeping the model loaded uses more RAM/VRAM. Set `X1_MAX_PERFORMANCE=0` on a low-memory PC.
- `num_gpu` is left to Ollama's auto mode so it does not try to offload more layers than the GPU can hold.

## Files touched

- `lib/performance.ts` (new)
- `app/api/preload/route.ts` (new)
- `app/api/chat/route.ts`
- `components/Header.tsx`
- `desktop/main.cjs`
- `lib/performance.test.ts`, `app/api/preload/route.test.ts`, `app/api/chat/route.test.ts`

## Testing

- `npm test`
- Start the app and check the Ollama log or `/api/ps`: the selected model is loaded and stays loaded.
- Send a prompt: the first token arrives faster because the model is already in memory.
