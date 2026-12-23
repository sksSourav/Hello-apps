#!/usr/bin/env python3
"""Packs SmolLM2-135M-Instruct (model.safetensors, tokenizer.json, config.json) into one file for slm.c.
    python3 pack.py FOLDER OUT.slm
Get the three files from https://huggingface.co/HuggingFaceTB/SmolLM2-135M-Instruct (Apache-2.0)."""
import json, struct, sys
import numpy as np

src, out = sys.argv[1:3]
cfg = json.load(open(f"{src}/config.json"))
raw = np.memmap(f"{src}/model.safetensors", np.uint8, "r")
n = int(raw[:8].view(np.uint64)[0])
head = json.loads(bytes(raw[8:8 + n]))

def tensor(name):
    t = head[name]; a, b = t["data_offsets"]
    d = np.array(raw[8 + n + a:8 + n + b])
    f = {"BF16": lambda: (d.view(np.uint16).astype(np.uint32) << 16).view(np.float32), "F32": lambda: d.view(np.float32)}[t["dtype"]]()
    return f.reshape(t["shape"])

def q4(w):
    """The scale of each group of 32 is the one, out of many tried, that keeps the weights closest to the original."""
    g = w.reshape(-1, 32)
    i = np.abs(g).argmax(1); peak = g[np.arange(len(g)), i]            # signed, so that the biggest weight can use -8
    base = np.where(peak == 0, 1, -peak / 8)
    best = np.full(len(g), np.inf, np.float32); S = base.copy(); Qb = np.zeros(g.shape, np.uint8)
    for f in np.linspace(0.70, 1.05, 15):
        s = base * f
        q = np.clip(np.rint(g / s[:, None]), -8, 7)
        d = (q * q).sum(1); fit = np.where(d > 0, (q * g).sum(1) / np.maximum(d, 1), s)   # best scale for this rounding
        e = ((g - q * fit[:, None]) ** 2).sum(1)
        m = e < best
        best[m] = e[m]; S[m] = fit[m]; Qb[m] = (q[m] + 8).astype(np.uint8)
    r = np.zeros(len(g), np.dtype([("s", "<f4"), ("q", "u1", 16)]))
    r["s"] = S; r["q"] = Qb[:, :16] | (Qb[:, 16:] << 4)
    return r.tobytes()

tj = json.load(open(f"{src}/tokenizer.json"))
vocab = tj["model"]["vocab"]
bs = [*range(33, 127), *range(161, 173), *range(174, 256)]; cs = bs[:]; k = 0
for b in range(256):
    if b not in bs: bs.append(b); cs.append(256 + k); k += 1
un = {chr(c): b for b, c in zip(bs, cs)}
special = {t["content"] for t in tj["added_tokens"]}
toks = [b""] * len(vocab)
for s, i in vocab.items(): toks[i] = s.encode() if s in special else bytes(un[c] for c in s)
tb = b"".join(bytes([len(t)]) + t for t in toks)
tb += b"\0" * (-len(tb) % 4)
mg = [m if isinstance(m, list) else m.split(" ") for m in tj["model"]["merges"]]
mb = np.array([(vocab[a], vocab[b], vocab[a + b]) for a, b in mg], "<u4").tobytes()

f32 = lambda name: tensor(name).astype("<f4").tobytes()
parts = [tb, mb, q4(tensor("model.embed_tokens.weight")), f32("model.norm.weight")]
for i in range(cfg["num_hidden_layers"]):
    p = f"model.layers.{i}."
    parts += [f32(p + "input_layernorm.weight"), *(q4(tensor(p + f"self_attn.{c}_proj.weight")) for c in "qkvo"),
              f32(p + "post_attention_layernorm.weight"), *(q4(tensor(p + f"mlp.{c}_proj.weight")) for c in ("gate", "up", "down"))]
size = 64 + sum(map(len, parts))
hdr = struct.pack("<4s7If I", b"SLM1", size, len(vocab), cfg["num_hidden_layers"], cfg["hidden_size"], cfg["num_attention_heads"],
                  cfg["num_key_value_heads"], cfg["intermediate_size"], cfg["rope_theta"], len(mg))
with open(out, "wb") as f:
    f.write(hdr.ljust(64, b"\0"))
    for p in parts: f.write(p)
print(out, size, "bytes")
