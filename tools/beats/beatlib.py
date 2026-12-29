# Shared composer for the demo beats. A beat is written in scale steps of its scene's minor key, so the
# same writing works in any key, and every note is looked up in the built kit (kit.json), so it always
# lands on a real pad.
#
# Layout every recipe-kit scene shares (tools/kit-builder/recipe-kit.mjs):
#   pads 1-4 drums, 5-8 the scene's own percussion and texture, 9-12 chords i, VI, iv, VII,
#   13 the low root (bass), 14 the VI root (bass, not in the pentatonic sets), 15 Call, 16 Answer.
#   Keys sets keys / bass / lead: 16 notes of the minor pentatonic.
#
# Melody steps (deg): 0 root, 1 minor third, 2 fourth, 3 fifth, 4 minor seventh, 5 the octave, ...
# negative steps go below. Over the four chords nearly every step is consonant; strong beats aim at
# chord tones (i: 0 1 3 4, VI: 0 1 3, iv: 2 0 1, VII: 4 2 0 3).
import json, os

PENT = [0, 3, 5, 7, 10]
NAMES = {'C': 0, 'C#': 1, 'Db': 1, 'D': 2, 'D#': 3, 'Eb': 3, 'E': 4, 'F': 5, 'F#': 6, 'Gb': 6, 'G': 7, 'G#': 8, 'Ab': 8, 'A': 9, 'A#': 10, 'Bb': 10, 'B': 11}
CHORD_PAD = {'i': 9, 'VI': 10, 'iv': 11, 'VII': 12}
CHORD_ROOT = {'i': 0, 'VI': 8, 'iv': 5, 'VII': 10}          # semitones above the key's root
CHORD_TONES = {'i': [0, 1, 3, 4], 'VI': [1, 3, 4, 5], 'iv': [2, 3, 5, 6], 'VII': [4, 5, 7, 8]}   # melody steps for keys figures
E = '.' * 16
NOTATION = 'One string per pad, 16 steps a bar, bars separated by spaces. X loud, x normal, o soft, . rest. "bass:5" is pad 5 of the bass keys set (keys mode).'


def rep(bar, n=4): return ' '.join([bar] * n)
def bars(*b): return ' '.join(b)
def four(x): return x if ' ' in x else rep(x)       # one bar repeated, or four bars given


def merge(*ds):
    out = {}
    for d in ds:
        for k, v in d.items():
            out[k] = ''.join(b if a == '.' else a for a, b in zip(out[k], v)) if k in out else v
    return out


# ---------------------------------------------------------------- drums (pads 1 kick, 2 backbeat, 3 hat, 4 open hat / ride)
GROOVES = {
    'boombap': {'1': bars('X.....x...X.....', 'X.....x...X...x.', 'X.....x...X.....', 'X.....x.x.X..x..'),
                '2': rep('....X.......X...'), '3': rep('x.o.x.o.x.o.x.ox'), '4': bars(E, E, E, '..............x.')},
    'lazy':    {'1': bars('X......x..x.....', 'X......x..x...x.', 'X......x..x.....', 'X......x..x..xx.'),
                '2': bars('....X.......X...', '....X.......X..o', '....X.......X...', '....X.......X.o.'), '3': rep('x..xx.o.x..xx.o.'), '4': bars(E, '..........o.....', E, '..........o.....')},
    'halftime': {'1': bars('X.........x.....', 'X.......x.x.....', 'X.........x.....', 'X.......x.x...x.'),
                 '2': rep('........X.......'), '3': rep('xoxoxoxoxoxoxoxo'), '4': bars(E, E, E, '......o.........')},
    'bounce':  {'1': bars('X..x..x...X.....', 'X..x..x...X..x..', 'X..x..x...X.....', 'X..x..x.x.X..x..'),
                '2': rep('....X.......X...'), '3': rep('x.xxx.x.x.xxx.x.'), '4': bars(E, '..............o.', E, '..............o.')},
    'stomp':   {'1': bars('X..X....X..X....', 'X..X....X..X..x.', 'X..X....X..X....', 'X..X....X.XX.x..'),
                '2': rep('....X.......X...'), '3': rep('..x...x...x...x.'), '4': bars(E, E, E, '..............x.')},
    'dusty':   {'1': bars('X.......x.x.....', 'X.....x...x...x.', 'X.......x.x.....', 'X.....x...x.x.x.'),
                '2': bars('....X.......X...', '....X.......X...', '....X.......X...', '....X.....o.X...'), '3': rep('x.xox.xox.xox.xo'), '4': bars(E, E, E, '..............o.')},
    'dub':     {'1': bars('X.......X.......', 'X.........X.....', 'X.......X.......', 'X.........X..x..'),
                '2': rep('........X.......'), '3': rep('..x...x...x...x.'), '4': bars(E, '......o.........', E, '......o.........')},
    'brush':   {'1': bars('X.......X.......', 'X.......X.....o.', 'X.......X.......', 'X.......X...o...'),
                '2': rep('....x.o.....x.o.'), '3': rep('o..xo..xo..xo..x'), '4': rep('x...x.o.x...x.o.')},
    'hand':    {'1': bars('X......x..X.....', 'X......x..X...x.', 'X......x..X.....', 'X......x..X..x..'),
                '2': bars('....X.......X..o', '....X.......X...', '....X.......X..o', '....X..o....X.o.'), '3': rep('xoxoxoxoxoxoxoxo'), '4': rep('..x...x...x...x.')},
}
# the breakdown keeps the groove's feel without the kick
def thin(g):
    d = {k: v for k, v in GROOVES[g].items() if k != '1'}
    d['2'] = ''.join('o' if c in 'Xx' else c for c in d['2'])
    return d


class Kit:
    """The built kit of one sound: finds the pad for a pitch in each keys set."""
    def __init__(self, path):
        k = json.load(open(path))
        self.root = NAMES[k['key'].split()[0]]
        self.sets = {n: [p['note'] for p in v['pads']] for n, v in (k.get('sets') or {}).items()}
        self.low_root = k['pads'][12].get('note')

    def pad(self, slot, midi):
        notes = self.sets[slot]
        for d in (0, 12, -12, 24, -24):
            if midi + d in notes: return notes.index(midi + d) + 1
        raise ValueError(f'{slot}: no pad for {midi}')

    def ref(self, slot):
        """The lowest root in the set: melody step 0."""
        lo = min(self.sets[slot])
        return lo + (self.root - lo) % 12

    def step(self, slot, deg):
        return self.ref(slot) + 12 * (deg // 5) + PENT[deg % 5]


def melodic(kit, slot, perbar):
    """perbar: four strings of 'step:deg[X|o]' tokens → {"slot:pad": "...."}."""
    tracks = {}
    for bi, line in enumerate(perbar):
        for tok in line.split():
            st, rest = tok.split(':')
            vel = rest[-1] if rest[-1] in 'Xo' else 'x'
            deg = int(rest.rstrip('Xo'))
            key = f'{slot}:{kit.pad(slot, kit.step(slot, deg))}'
            tr = tracks.setdefault(key, [list(E) for _ in range(4)])
            tr[bi][int(st)] = vel
    return {k: ' '.join(''.join(b) for b in v) for k, v in tracks.items()}


def chord_track(prog, rhythm):
    """prog: 4 chords (one a bar) or 8 (two a bar). rhythm: one bar or four."""
    rb = four(rhythm).split(' ')
    t = {}
    for bi in range(4):
        halves = [prog[bi]] if len(prog) == 4 else prog[bi * 2: bi * 2 + 2]
        for hi, ch in enumerate(halves):
            span = range(16) if len(halves) == 1 else range(hi * 8, hi * 8 + 8)
            cur = t.setdefault(str(CHORD_PAD[ch]), [list(E) for _ in range(4)])
            for s in span:
                if rb[bi][s] != '.': cur[bi][s] = rb[bi][s]
    return {k: ' '.join(''.join(b) for b in v) for k, v in t.items()}


def chord_at(prog, bi, s):
    return prog[bi] if len(prog) == 4 else prog[bi * 2 + (s >= 8)]


def bass_track(kit, prog, rhythm, pattern):
    """rhythm: one bar or four; pattern: notes for the hits in turn: r root, o octave, 5 fifth, 7 minor seventh."""
    rb = four(rhythm).split(' ')
    tracks = {}
    lo = min(kit.sets['bass'])
    def put(key, bi, s, v):
        tr = tracks.setdefault(key, [list(E) for _ in range(4)]); tr[bi][s] = v
    k = 0
    for bi in range(4):
        for s in range(16):
            v = rb[bi][s]
            if v == '.': continue
            ch = chord_at(prog, bi, s); what = pattern[k % len(pattern)]; k += 1
            if ch == 'VI' and what in 'ro': put('14', bi, s, v); continue           # its own pad
            if ch == 'i' and what == 'r': put('13', bi, s, v); continue             # the low root pad
            base = lo - 3 + CHORD_ROOT[ch]                                           # the set starts on the minor third above pad 13
            midi = base + {'r': 0, 'o': 12, '5': 7, '7': 10}[what]
            try: put(f'bass:{kit.pad("bass", midi)}', bi, s, v)
            except ValueError:
                if ch == 'VI': put('14', bi, s, v)
                else: put(f'bass:{kit.pad("bass", base)}', bi, s, v)
    return {k: ' '.join(''.join(b) for b in v) for k, v in tracks.items()}


def keys_track(kit, prog, figure):
    """A keys figure from the chord tones: arp8 (eighths up), arp16 (sixteenths up and down), broken
    (quarters: low, high, middle, high), stabs (three notes on the offbeats)."""
    lines = []
    for bi in range(4):
        toks = []
        if figure == 'arp8':
            for s in range(0, 16, 2): ch = chord_at(prog, bi, s); t = CHORD_TONES[ch]; toks.append(f'{s}:{t[(s // 2) % 4]}{"o" if s % 4 else ""}')
        elif figure == 'arp16':
            seq = [0, 1, 2, 3, 2, 1, 2, 3]
            for s in range(0, 16, 2): ch = chord_at(prog, bi, s); t = CHORD_TONES[ch]; toks.append(f'{s}:{t[seq[s // 2]]}{"o" if s % 4 else ""}')
            for s in range(1, 16, 4): ch = chord_at(prog, bi, s); toks.append(f'{s}:{CHORD_TONES[ch][3] + 5}o')
        elif figure == 'broken':
            for s, j in zip((0, 4, 8, 12), (0, 3, 1, 3)): ch = chord_at(prog, bi, s); toks.append(f'{s}:{CHORD_TONES[ch][j]}{"" if s == 0 else "o"}')
        elif figure == 'stabs':
            for s in (2, 6, 10, 14):
                ch = chord_at(prog, bi, s)
                for j in (0, 1, 2): toks.append(f'{s}:{CHORD_TONES[ch][j]}{"o" if s in (6, 14) else ""}')
        # merge duplicate steps on the same pad: last wins
        lines.append(' '.join(toks))
    return melodic(kit, 'keys', lines)


def make(kit_path, spec):
    """spec: name, character, bpm, swing, groove, prog, chords (rhythm), bass (rhythm, pattern), keys (figure),
    lead (4 bar strings), perc {pad: one bar or four}, texture (pad 8 four-bar string, optional)."""
    kit = Kit(kit_path)
    g = GROOVES[spec['groove']]
    ch = chord_track(spec['prog'], spec['chords'])
    bass = bass_track(kit, spec['prog'], *spec['bass'])
    roots = bass_track(kit, spec['prog'], 'X...............', ['r'])
    perc = {str(p): four(v) for p, v in spec.get('perc', {}).items()}
    tex = {'8': spec.get('texture', bars('X' + E[1:], E, E, E))}
    calls = {'15': bars(E, 'x' + E[1:], E, E), '16': bars(E, E, E, 'x' + E[1:])}
    lead = melodic(kit, 'lead', spec['lead'])
    keys = keys_track(kit, spec['prog'], spec.get('keys', 'arp8'))
    seqs = {
        'A': merge(g, ch, bass, tex),
        'B': merge(g, ch, bass, tex, perc, calls),
        'C': merge(thin(spec['groove']), ch, roots, tex, keys, {k: v for k, v in perc.items() if k != '6'}),
        'D': merge(g, ch, bass, tex, perc, lead),
    }
    for sid, tr in seqs.items():
        for pad, t in tr.items():
            parts = t.split(' ')
            assert len(parts) == 4 and all(len(b) == 16 for b in parts), (spec['name'], sid, pad, t)
    return {'name': spec['name'], 'character': spec['character'], 'bpm': spec['bpm'], 'swing': spec['swing'], 'steps_per_bar': 16,
            'notation': NOTATION, 'sequences': {k: {'bars': 4, 'tracks': v} for k, v in seqs.items()}}


def write_scene(root, scene_id, specs):
    sc = json.load(open(os.path.join(root, 'scenes', scene_id, 'scene.json')))
    for c in sc['characters']:
        spec = specs[c['id']]
        p = make(os.path.join(root, 'scenes', scene_id, c['kit']), {**spec, 'character': c['id']})
        with open(os.path.join(root, 'scenes', scene_id, c['project']), 'w') as f: json.dump(p, f, indent=2); f.write('\n')
        print(f'{scene_id}/{c["project"]}: {p["name"]} @ {p["bpm"]}, ' + ', '.join(f'{k} {len(v["tracks"])}' for k, v in p['sequences'].items()))
