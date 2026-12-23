# The AI chat partner in Messages

`hello-net.js` starts `worker.js`, which runs SmolLM2 135M in the visitor's own browser. Nothing typed goes to an AI service.

| File | What it is |
|---|---|
| `smollm2-135m.slm` | The model, 85 MB, downloaded once when the visitor asks for the AI, then kept in the browser's cache |
| `slm.wasm` | The engine, 19 KB, built from `src/slm.c` by `src/build-wasm.sh` |
| `worker.js` | Loads both and answers in the background |
| `src/pack.py` | Makes the model file from the original |

The model is [SmolLM2-135M-Instruct](https://huggingface.co/HuggingFaceTB/SmolLM2-135M-Instruct) by Hugging Face Smol Models Research,
Apache-2.0, with its weights reduced to 4 bits. It is small: it makes simple small talk and often gets facts wrong.
The same engine runs in the Hello-Message Android app.
