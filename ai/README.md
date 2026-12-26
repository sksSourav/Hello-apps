# The AI chat partner in Messages

**Messages is off on the website since December 2026. Keep this folder: the Hello-Message Android app downloads its model from here.**

`hello-net.js` starts `worker.js`, which runs SmolLM2 360M in the visitor's own browser. Nothing typed goes to an AI service.

| File | What it is |
|---|---|
| `smollm2-360m.0.slm` to `.4.slm` | The model in five parts, 217 MB together. Downloaded once, in the background, then kept in the browser's cache |
| `slm.wasm`, `slm-fast.wasm` | The engine, built from `src/slm.c` by `src/build-wasm.sh`. The fast one is for browsers with relaxed SIMD |
| `worker.js` | Loads both and answers in the background. Holds the checksums of the parts |
| `src/pack.py` | Makes the model file from the original; `split -n 5 -d -a 1 --additional-suffix=.slm smollm2-360m.slm smollm2-360m.` cuts it |

The download starts when somebody opens Messages, not on every page view. On mobile data, with data saver on, or on a phone
whose browser doesn't say how it is connected, it waits for a tap on the bot icon.

The AI gives every message of a person one answer, with the messages before it in mind (as many as fit in 2048 tokens, some
7000 characters; the oldest fall out first). The tab where a message was written answers it. If that one stays silent, another
one does after 30 to 50 seconds. AI messages are never answered. The chat doesn't label its messages one by one. The line under the text box says
that some messages may come from an AI, and the AI says that it is one when asked.

The model is [SmolLM2-360M-Instruct](https://huggingface.co/HuggingFaceTB/SmolLM2-360M-Instruct) by Hugging Face Smol Models Research,
Apache-2.0, with its weights reduced to 4 bits. It is small: it makes simple small talk and often gets facts wrong.
The Hello-Message Android app runs the same engine and downloads the same files from this site.
