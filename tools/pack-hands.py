"""Rebuild the resumable, content-versioned downloads after replacing MediaPipe."""
from pathlib import Path
import gzip
import hashlib
import json

root = Path(__file__).resolve().parent.parent
parts = root / 'hands' / 'parts'
parts.mkdir(exist_ok=True)
manifest = {}
for name in ('hand_landmarker.task', 'vision_wasm_internal.wasm'):
    data = (root / 'hands' / name).read_bytes()
    packed = gzip.compress(data, compresslevel=6, mtime=0)
    step = 512 * 1024
    urls = []
    for start in range(0, len(packed), step):
        chunk = packed[start:start + step]
        key = hashlib.sha256(chunk).hexdigest()[:20] + '.bin'
        (parts / key).write_bytes(chunk)
        urls.append([key, len(chunk), hashlib.sha256(chunk).hexdigest()])
    manifest[name] = {'parts': urls, 'length': len(data)}
(root / 'hands' / 'parts.js').write_text('const handParts = ' + json.dumps(manifest, indent=2) + '\n')
