#!/usr/bin/env python3
"""Build the public edition into a new or empty directory, atomically on the same filesystem."""
import argparse
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import sys
import tempfile

SRC = Path(__file__).resolve().parent
ROOT = SRC.parent
sys.path.insert(0, str(SRC))
import data
import editorial
import media
import pages

def safe_path(name):
    path = PurePosixPath(name)
    if (path.is_absolute() or name != path.as_posix() or not path.parts or
        any(p.startswith('.') or not p.isascii() for p in path.parts) or
        any(not (c.isalnum() or c in '-._/') for c in name)):
        raise ValueError(f'Invalid release path: {name}')
    return path

def read_local(base, name):
    path = base / safe_path(name)
    if path.resolve() != path.absolute() or not path.is_file():
        raise ValueError(f'Missing local file or symbolic link: {name}')
    return path.read_bytes()

def build(out):
    config = json.loads((ROOT / 'release.json').read_text())
    out = out.absolute()
    if out.is_symlink() or out.exists() and (not out.is_dir() or any(out.iterdir())):
        raise ValueError('Use a new or empty output directory')
    transfers = config['transfers']
    assets = config['assets']
    routes = config['pages']
    names = set(routes + assets) | set(transfers)
    for name in names:
        safe_path(name)
    additions = media.render(config['media'], names, {r[0] for r in data.DIVISIONS})
    rendered = pages.render_all(additions, set(transfers))
    if set(routes) != set(rendered) or len(routes + assets) != len(set(routes + assets)):
        raise ValueError('Presentation files disagree with release.json')
    payload = {name: rendered[name].encode('utf-8') for name in routes}
    payload.update({name:read_local(SRC,name) for name in assets})
    # A later edition can replace a division index and include its entire reviewed dependency set.
    allowed_folders = {row[0] for row in data.DIVISIONS} | {'assets', 'media', 'vendor', 'es'}
    allowed_types = {'.html', '.css', '.js', '.json', '.csv', '.xlsx', '.txt', '.pdf', '.woff2',
                     '.svg', '.png', '.jpg', '.webp', '.vtt', '.mp4', '.webm'}
    for name,digest in transfers.items():
        path = safe_path(name)
        if path.parts[0] not in allowed_folders or path.suffix not in allowed_types:
            raise ValueError(f'File outside the publication directories or types: {name}')
        raw = read_local(SRC / 'publications',name)
        if hashlib.sha256(raw).hexdigest() != digest:
            raise ValueError(f'Release digest mismatch: {name}')
        payload[name] = editorial.edit(name, raw)
    out.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=out.parent) as tmp:
        stage=Path(tmp)/'edition'
        for name,raw in payload.items():
            dest=stage/name
            dest.parent.mkdir(parents=True,exist_ok=True)
            dest.write_bytes(raw)
        os.replace(stage,out)
    print(f'{config["version"]} · {len(payload)} files')

if __name__ == '__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('output',type=Path)
    build(parser.parse_args().output)
