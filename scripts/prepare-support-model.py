"""Rebuild Parsory's local EN/DE embedding table with Python 3 (standard library).

Download model.safetensors and tokenizer.json from the pinned model revision
below, then run: python scripts/prepare-support-model.py <download-directory>
"""
import base64
import hashlib
import json
import mmap
import random
import re
import struct
import sys
from pathlib import Path

SOURCE = "https://huggingface.co/minishlab/potion-multilingual-128M/tree/73908c3438cf03b6a01bcb9611d62b23d0726f08"
HASHES = {
    "model.safetensors": "14b5eb39cb4ce5666da8ad1f3dc6be4346e9b2d601c073302fa0a31bf7943397",
    "tokenizer.json": "19f1909063da3cfe3bd83a782381f040dccea475f4816de11116444a73e1b6a1",
}
NOTICE = """Derived from minishlab/potion-multilingual-128M by MinishLab, MIT License.
Copyright (c) 2024 Thomas van Dongen
Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:
The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.
THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE."""

def main(source):
    support = Path(__file__).resolve().parents[1] / "src/lib/support"
    for name, digest in HASHES.items():
        with (source / name).open("rb") as file:
            if hashlib.file_digest(file, "sha256").hexdigest() != digest:
                raise ValueError(f"Unexpected {name} for {SOURCE}")
    vocab = json.loads((source / "tokenizer.json").read_text("utf8"))["model"]["vocab"]
    catalog_words = set()
    for name in ["knowledge.ts", "knowledge-de.ts", "sales-conversation.ts"]:
        catalog_words.update(re.findall(r"[a-zäöüß]+", (support / name).read_text("utf8").lower()))

    # Keep common word starts, word pieces and the catalog vocabulary. Retain
    # the most probable casing for matching English and German without case.
    selected = {}
    counts = {True: 0, False: 0}
    for index, (original, score) in enumerate(vocab):
        token = original.lower()
        if not re.fullmatch(r"▁?[a-zäöüß0-9]+", token):
            continue
        whole = token.startswith("▁")
        known = token.removeprefix("▁") in catalog_words
        if token in selected:
            if score > selected[token][1]:
                selected[token] = (index, score)
        elif counts[whole] < (11000 if whole else 3000) or known:
            selected[token] = (index, score)
            counts[whole] += 1

    # Signed, seeded projection preserves dot products approximately. One
    # quantization scale per row retains the upstream word weighting.
    dims = 96
    rng = random.Random(389)
    buckets = [i % dims for i in range(256)]
    rng.shuffle(buckets)
    signs = [rng.choice((-1, 1)) for _ in buckets]
    packed = bytearray()
    with (source / "model.safetensors").open("rb") as file, mmap.mmap(file.fileno(), 0, access=mmap.ACCESS_READ) as data:
        start = 8 + struct.unpack_from("<Q", data)[0]
        tensor = json.loads(data[8:start])["embeddings"]
        assert tensor["dtype"] == "F32" and tensor["shape"] == [len(vocab), 256]
        for index, score in selected.values():
            row = struct.unpack_from("<256f", data, start + tensor["data_offsets"][0] + index * 1024)
            projected = [0.0] * dims
            for value, bucket, sign in zip(row, buckets, signs):
                projected[bucket] += sign * value
            scale = max(map(abs, projected)) / 127 or 1.0
            packed.extend(struct.pack("<fB", scale, min(255, round(-score * 8))))
            packed.extend(struct.pack(f"{dims}b", *(round(value / scale) for value in projected)))
    output = {"source": SOURCE, "notice": NOTICE, "dimensions": dims, "tokens": " ".join(selected),
              "rows": base64.b64encode(packed).decode("ascii")}
    target = support / "model" / "potion-en-de.json"
    target.parent.mkdir(exist_ok=True)
    target.write_bytes(json.dumps(output, ensure_ascii=False, separators=(",", ":")).encode("utf8") + b"\n")
    print(f"{len(selected)} tokens, {target.stat().st_size} bytes")

if __name__ == "__main__":
    main(Path(sys.argv[1]))
