#!/usr/bin/env python3
"""Pack each scene's sounds into one zip of FLAC files, for hosting.

    python3 tools/pack/build.py            # writes scenes/<id>/pack-<hash>.zip and scenes/packs.json
    python3 tools/pack/build.py --strip    # also deletes the packed WAVs (the deploy does this, never locally)

The WAVs stay the masters in the repo. FLAC is lossless (decodes back to the same samples) and about
3.5x smaller; the browser decodes it like WAV. Inside the zip each file keeps its WAV path and name,
so the app looks files up by the same names its kit.json files use. Zips are stored, not deflated
(FLAC is already compressed). The app fetches the pack once, keeps it in IndexedDB and only fetches
again when the hash in packs.json changes. Without packs.json (local dev) it fetches the WAVs one by one.

Needs `flac` (apt install flac, brew install flac) or macOS's built-in afconvert.
"""
import hashlib, json, os, shutil, subprocess, sys, tempfile, wave, zipfile
from concurrent.futures import ThreadPoolExecutor

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SCENES = os.path.join(ROOT, 'scenes')
CACHE = os.path.join(ROOT, 'scratch', 'flac-cache-v2')   # verified encodings, for local reruns; scratch/ is ignored


def tools():
    """(encode, decode) commands: src -> dst."""
    if shutil.which('flac'):
        return (lambda src, dst: subprocess.run(['flac', '-8', '-s', '-f', '-o', dst, src], check=True),
                lambda src, dst: subprocess.run(['flac', '-d', '-s', '-f', '-o', dst, src], check=True))
    if shutil.which('afconvert'):
        return (lambda src, dst: subprocess.run(['afconvert', '-f', 'flac', '-d', 'flac', src, dst], check=True),
                lambda src, dst: subprocess.run(['afconvert', '-f', 'WAVE', '-d', 'LEI16', src, dst], check=True))
    sys.exit('Needs flac or afconvert')


def pcm(path):
    with wave.open(path) as w:
        return w.getnchannels(), w.getframerate(), w.getsampwidth(), w.readframes(w.getnframes())


def lossless(src, flac, tmp, decode):
    """True only if the FLAC decodes back to exactly the WAV's samples. (afconvert writes an empty FLAC for
    some very short files; anything not proven identical is packed as the WAV itself.)"""
    try:
        if open(flac, 'rb').read(4) != b'fLaC':
            return False
        back = os.path.join(tmp, os.path.basename(flac) + '.wav')
        decode(flac, back)
        a, b = pcm(src), pcm(back)
        os.remove(back)
        return a == b
    except Exception:
        return False


def scene_files(sid):
    """Every audio file a scene loads, as paths relative to the scene folder."""
    d = os.path.join(SCENES, sid)
    sc = json.load(open(os.path.join(d, 'scene.json')))
    files = set(sc.get('sfx', {}).values())
    for kit_path in {c['kit'] for c in sc['characters'] if c.get('kit')}:
        kit = json.load(open(os.path.join(d, kit_path)))
        base = os.path.dirname(kit_path)
        pads = list(kit['pads']) + [p for s in kit.get('sets', {}).values() for p in s['pads']]
        files |= {os.path.normpath(os.path.join(base, p['file'])) for p in pads if p.get('file')}
    return sorted(files)


def main():
    strip = '--strip' in sys.argv
    enc, dec = tools()
    os.makedirs(CACHE, exist_ok=True)
    ids = json.load(open(os.path.join(SCENES, 'index.json')))['scenes']
    packs, total_wav, total_pack = {}, 0, 0
    with tempfile.TemporaryDirectory() as tmp:
        for sid in ids:
            d = os.path.join(SCENES, sid)
            files = scene_files(sid)

            def flac_of(rel):
                src = os.path.join(d, rel)
                key = hashlib.sha1(open(src, 'rb').read()).hexdigest()
                cached = os.path.join(CACHE, key + '.flac')
                if not os.path.exists(cached):
                    out = os.path.join(tmp, key + '.flac')
                    try:
                        enc(src, out)
                    except subprocess.CalledProcessError:
                        pass
                    if os.path.exists(out) and lossless(src, out, tmp, dec):
                        shutil.move(out, cached)
                    else:
                        shutil.copy(src, cached)      # the WAV itself: the browser decodes either
                return rel, cached

            with ThreadPoolExecutor(os.cpu_count() or 4) as ex:
                encoded = list(ex.map(flac_of, files))
            for old in os.listdir(d):
                if old.startswith('pack-') and old.endswith('.zip'):
                    os.remove(os.path.join(d, old))
            tmpzip = os.path.join(tmp, sid + '.zip')
            with zipfile.ZipFile(tmpzip, 'w', zipfile.ZIP_STORED) as z:
                for rel, flac in encoded:
                    info = zipfile.ZipInfo(rel.replace(os.sep, '/'), date_time=(2020, 1, 1, 0, 0, 0))
                    z.writestr(info, open(flac, 'rb').read())
            digest = hashlib.sha1(open(tmpzip, 'rb').read()).hexdigest()[:10]
            name = f'pack-{digest}.zip'
            shutil.move(tmpzip, os.path.join(d, name))
            size = os.path.getsize(os.path.join(d, name))
            wav = sum(os.path.getsize(os.path.join(d, f)) for f in files)
            total_wav += wav; total_pack += size
            packs[sid] = {'file': name, 'hash': digest, 'size': size, 'count': len(files)}
            kept = sum(open(f, 'rb').read(4) != b'fLaC' for _, f in encoded)
            print(f'{sid:16} {len(files):4} files  {wav / 1e6:6.1f} MB wav -> {size / 1e6:5.1f} MB' + (f'  ({kept} kept as wav)' if kept else ''))
            if strip:
                for f in files:
                    os.remove(os.path.join(d, f))
    json.dump({'packs': packs}, open(os.path.join(SCENES, 'packs.json'), 'w'), indent=1)
    print(f'all: {total_wav / 1e6:.0f} MB wav -> {total_pack / 1e6:.0f} MB in packs')


if __name__ == '__main__':
    main()
