# Writes the demo beats for the recipe-kit scenes (dino valley onwards), each sound its own beat.
#   python3 tools/beats/compose.py            all of them
#   python3 tools/beats/compose.py polar-lights
# A: the groove (drums, chords, bass). B: plus the scene's percussion and the Call / Answer phrases.
# C: a breakdown (no kick, roots, a keys figure). D: everything, with the melody on the lead set.
# Melody: four bars of 'step:deg' (deg = minor pentatonic step, 0 the root; X loud, o soft).
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from beatlib import write_scene, bars, rep, E

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SCENES = {}

# ---------------------------------------------------------------- Dinosaur valley (C minor): big, stompy, playful
SCENES['dino-valley'] = {
    'stomp': dict(name='Stomp valley', bpm=88, swing=0.56, groove='stomp', prog=['i', 'i', 'VI', 'VII'],
                  chords='X.......x.....x.', bass=('X..x....X..x..x.', ['r', 'r', 'o', 'r', '5']), keys='stabs',
                  perc={5: '......x.......x.', 6: bars(E, E, E, '....X.......X...'), 7: 'o.x.o.x.o.x.o.x.'},
                  lead=['0:0X 3:0 6:1 8:3 12:1', '0:0 4:-1 6:0', '0:3X 3:3 6:4 8:5 12:4', '0:4 4:2 8:0X']),
    'fern': dict(name='Fern hop', bpm=100, swing=0.53, groove='bounce', prog=['VI', 'VII', 'i', 'i'],
                 chords='x..x..x...x..x..', bass=('X.....x...x..x..', ['r', 'r', 'o', '5']), keys='arp8',
                 perc={5: '..x...x...x..x..', 6: '......x.......x.', 7: '....x.......x...'},
                 lead=['0:5 2:4 3:5 6:6 10:5 12:3', '0:4 2:3 4:2 8:4X', '0:5 2:4 3:5 6:6 8:7 12:6', '0:5 3:3 6:1 8:0X']),
    'misty': dict(name='Misty morning', bpm=72, swing=0.6, groove='lazy', prog=['iv', 'VII', 'i', 'VI'],
                  chords='X...............', bass=('X.......x.....x.', ['r', '5', 'o']), keys='broken',
                  perc={5: '....o.......o...', 6: bars(E, '...........o....', E, '...........o....'), 7: 'o.o.o.o.o.o.o.o.'},
                  lead=['0:2 6:3 8:5', '0:4 10:3', '0:3 4:1 8:0 12:1', '0:0X']),
    'roar': dict(name='Roar band', bpm=84, swing=0.55, groove='halftime', prog=['i', 'iv', 'VI', 'VII'],
                 chords='X.....x.........', bass=('X.........x...x.', ['r', 'r', 'o']), keys='stabs',
                 perc={5: bars('X' + E[1:], E, 'X' + E[1:], E), 6: bars(E, E, E, '..............x.'), 7: '..o...o...o...o.'},
                 lead=['0:3X 2:3 4:5 8:3 11:1', '0:2 3:0 6:2 8:3', '0:1 2:0 4:1 8:3 12:4', '0:2 4:4 8:3X']),
}

# ---------------------------------------------------------------- Night garden (B minor): dreamy, twinkling
SCENES['night-garden'] = {
    'harp': dict(name='Moon harp', bpm=80, swing=0.58, groove='lazy', prog=['i', 'VII', 'VI', 'VII'],
                 chords='X.........x.....', bass=('X.........x.....', ['r', '5']), keys='arp16',
                 perc={5: '....o.......o...', 6: bars(E, '............x...', E, '............x...'), 7: 'o.o.o.o.o.o.o.o.'},
                 lead=['0:5 4:4 6:3 8:1 12:3', '0:4 8:2', '0:3 3:4 6:5 8:6 12:5', '0:4 4:3 8:2']),
    'kalimba': dict(name='Firefly kalimba', bpm=92, swing=0.55, groove='brush', prog=['VI', 'i', 'VII', 'iv'],
                    chords='x..x....x..x....', bass=('X..x....X.....x.', ['r', 'o', '5', 'r']), keys='arp8',
                    perc={5: '..x.......x.....', 6: '......x.......x.', 7: 'oooooooooooooooo'},
                    lead=['0:3 2:5 4:6 6:5 8:3 10:1', '0:0 2:1 4:3 8:5 12:3', '0:4 2:3 4:4 6:6 8:5 12:4', '0:2 2:3 4:2 6:0 8:2X']),
    'musicbox': dict(name='Music box', bpm=70, swing=0.6, groove='brush', prog=['VI', 'iv', 'i', 'VII'],
                     chords='X...............', bass=('X.............x.', ['r', '5']), keys='broken',
                     perc={5: '....o.......o...', 6: bars(E, '........x.......', E, '........x.......'), 7: 'o.o.o.o.o.o.o.o.'},
                     lead=['0:5 4:6 8:5 12:3', '0:2 8:1 12:0', '0:1 4:3 8:5 12:6', '0:4 8:3 12:4']),
    'owls': dict(name='Owl brushes', bpm=86, swing=0.57, groove='brush', prog=['i', 'i', 'iv', 'VII'],
                 chords='X.....x.....x...', bass=('X...x...x...x...', ['r', '5', 'o', '5']), keys='arp8',
                 perc={5: bars('........x.......', E, '........x.......', E), 6: '..........o.....', 7: 'o.o.o.o.o.o.o.o.'},
                 lead=['0:0 3:1 6:3 10:4', '0:3 4:1 8:0', '0:2 3:3 6:5 10:3', '0:4 6:3 8:2 12:0']),
}

# ---------------------------------------------------------------- Underwater band (G minor): rolling, bubbly
SCENES['underwater-band'] = {
    'deep': dict(name='Deep blue', bpm=82, swing=0.57, groove='dub', prog=['i', 'VI', 'VII', 'i'],
                 chords='X.......x.......', bass=('X.....x...x.....', ['r', 'r', 'o']), keys='broken',
                 perc={5: '........x.......', 6: '...x.......x....', 7: 'o.o.o.o.o.o.o.o.'},
                 lead=['0:3 6:4 8:5', '0:3 4:1 8:0', '0:4 3:3 6:2 8:4', '0:5X 8:3']),
    'mallets': dict(name='Coral mallets', bpm=96, swing=0.53, groove='bounce', prog=['iv', 'VII', 'i', 'i'],
                    chords='x..x..x...x...x.', bass=('X..x..x...x.....', ['r', 'o', '5', 'r']), keys='arp16',
                    perc={5: 'x..x..x...x.....', 6: '......x.......x.', 7: 'o.x.o.x.o.x.o.x.'},
                    lead=['0:2 1:3 2:5 4:3 6:2 8:0 10:2 12:3', '0:4 2:3 4:2 6:4 8:4 12:2', '0:0 2:1 4:3 6:5 8:3 10:1 12:0', '0:1 4:3 8:0X']),
    'whale': dict(name='Whale bass', bpm=72, swing=0.6, groove='brush', prog=['i', 'VII', 'iv', 'iv'],
                  chords='X...............', bass=('X.......x.....x.', ['r', '5', 'o']), keys='broken',
                  perc={5: '....o.......o...', 6: bars('....x...........', E, E, E), 7: 'o.o.o.o.o.o.o.o.'},
                  lead=['0:0 8:1 12:3', '0:4 8:2', '0:2 4:3 8:5', '0:3 8:2X']),
    'bubbles': dict(name='Bubble band', bpm=94, swing=0.55, groove='boombap', prog=['VI', 'VII', 'i', 'iv'],
                    chords='X.....x...x.....', bass=('X.....x...x.....', ['r', 'r', 'o']), keys='arp8',
                    perc={5: '..x.......x.....', 6: '......x.......x.', 7: 'o.o.o.o.o.o.o.o.'},
                    lead=['0:3 3:5 6:3 8:6 11:5 14:3', '0:4 3:2 6:4 8:5', '0:5 3:3 6:1 8:3 12:5', '0:2 4:3 8:2X']),
}

# ---------------------------------------------------------------- Space station (F minor): floating, blinking
SCENES['space-station'] = {
    'soft': dict(name='Soft pads', bpm=82, swing=0.58, groove='lazy', prog=['i', 'VI', 'VII', 'VII'],
                 chords='X...............', bass=('X.........x.....', ['r', '5']), keys='arp16',
                 perc={5: '....o.......o...', 6: bars(E, '..........x.....', E, '......x...x.....'), 7: 'o.o.o.o.o.o.o.o.'},
                 lead=['0:3 8:4 12:5', '0:4 8:2', '0:2 4:3 8:4 12:5', '0:4 4:3 8:4X']),
    'deep': dict(name='Deep bass', bpm=94, swing=0.54, groove='boombap', prog=['i', 'i', 'iv', 'VI'],
                 chords='X..x......x.....', bass=('X..x..x...x..x..', ['r', 'r', 'o', 'r', '5']), keys='stabs',
                 perc={5: '..x.......x.....', 6: bars(E, '..............x.', E, '..........x...x.'), 7: 'o.o.o.o.o.o.o.o.'},
                 lead=['0:5 3:4 6:3', '8:1 12:0', '0:5 3:4 6:3 8:4 10:5', '0:6 4:5 8:3']),
    'glassy': dict(name='Glassy keys', bpm=72, swing=0.6, groove='halftime', prog=['VI', 'iv', 'i', 'VII'],
                   chords='X.......x.......', bass=('X.........x.....', ['r', 'o']), keys='arp16',
                   perc={5: '....o.......o...', 6: bars(E, '......x.........', E, '......x.......x.'), 7: '..o...o...o...o.'},
                   lead=['0:5 2:6 4:5 8:3', '0:2 8:0', '0:1 2:3 4:5 8:6', '0:4 8:3X']),
    'bleeps': dict(name='Bleeps', bpm=90, swing=0.55, groove='bounce', prog=['i', 'VII', 'VI', 'VII'],
                   chords='x.......x...x...', bass=('X..x....X..x..x.', ['r', 'o', 'r', 'o', '5']), keys='arp8',
                   perc={5: '..x...x...x...x.', 6: '.......x.......x', 7: 'xoxoxoxoxoxoxoxo'},
                   lead=['0:0 2:3 4:5 6:3 8:0 10:3 12:5 14:6', '0:4 2:3 4:4 6:6 8:4 12:3', '0:3 2:5 4:6 6:5 8:3 12:1', '0:4 2:2 4:4 8:4X']),
}

# ---------------------------------------------------------------- Night bakery (D minor): warm, cosy, a little jazzy
SCENES['night-bakery'] = {
    'dusty': dict(name='Dusty dough', bpm=84, swing=0.58, groove='dusty', prog=['i', 'VI', 'iv', 'i'],
                  chords='X.......x.......', bass=('X......x..x.....', ['r', 'r', '5']), keys='broken',
                  perc={5: '....o.......o...', 6: bars(E, '...........x....', E, '...........x..x.'), 7: 'o.o.o.o.o.o.o.o.'},
                  lead=['0:1 3:0 4:1 8:3 12:4', '0:3 6:1 8:0', '0:2 3:1 4:2 8:3 12:5', '0:4 4:3 8:1 12:0']),
    'warm': dict(name='Warm oven', bpm=90, swing=0.57, groove='brush', prog=['VI', 'i', 'VII', 'VII'],
                 chords='x..x..x.........', bass=('X...x...X...x...', ['r', '5', 'o', '5']), keys='arp8',
                 perc={5: '..x.......x.....', 6: bars(E, E, E, '........x.......'), 7: 'o.o.o.o.o.o.o.o.'},
                 texture=rep('X' + E[1:]),
                 lead=['0:5 4:3 8:5 10:6 12:5', '0:4 8:2 12:4', '0:3 4:5 8:6 12:5', '0:3 8:5X']),
    'kitchen': dict(name='Kitchen band', bpm=76, swing=0.6, groove='halftime', prog=['i', 'iv', 'i', 'VII'],
                    chords='X.....x.........', bass=('X.........x..x..', ['r', 'r', 'o']), keys='stabs',
                    perc={5: '....x.......x...', 6: bars(E, '..............x.', E, '..........x...x.'), 7: 'x.o.x.o.x.o.x.o.'},
                    lead=['0:0 2:1 4:3 6:1 8:0 12:-1', '0:2 2:3 4:2 8:0', '0:0 2:1 4:3 6:5 8:3 12:1', '0:4 4:2 8:4 12:3']),
    'bells': dict(name='Bell bakery', bpm=92, swing=0.53, groove='bounce', prog=['i', 'VII', 'iv', 'VI'],
                  chords='x...x...x...x...', bass=('X.....x...x...x.', ['r', 'r', 'o', '5']), keys='arp16',
                  perc={5: '..x...x...x...x.', 6: bars(E, '........x.......', E, '........x.......'), 7: 'oxoxoxoxoxoxoxox'},
                  lead=['0:3 2:4 4:5 8:4 12:3', '0:4 4:2 8:5 12:4', '0:2 2:0 4:1 8:2', '0:1 4:3 8:5X']),
}

# ---------------------------------------------------------------- City rooftops (Bb minor): proper hip hop
SCENES['rooftops'] = {
    'hiphop': dict(name='Rooftop hip hop', bpm=90, swing=0.56, groove='boombap', prog=['i', 'iv', 'i', 'VI'],
                   chords='X.....x...x.....', bass=('X.....x...X...x.', ['r', 'r', 'o', '5']), keys='stabs',
                   perc={5: '....x.......x...', 6: bars(E, '..............x.', E, '..........x...x.'), 7: '..x...x...x...x.'},
                   lead=['0:3 3:4 4:3 6:1 8:0', '0:2 3:1 6:2 8:3', '0:3 3:4 4:5 6:6 8:5 12:3', '0:1 4:0 8:-2']),
    'chops': dict(name='Vinyl chops', bpm=94, swing=0.56, groove='dusty', prog=['iv', 'i', 'VII', 'i'],
                  chords='X..X..X.........', bass=('X.....x.x.....x.', ['r', 'r', 'o', '5']), keys='stabs',
                  perc={5: '....o.......o...', 6: bars('...x............', E, '...x............', '...x......x.....'), 7: 'o.o.o.o.o.o.o.o.'},
                  texture=rep('X' + E[1:]),
                  lead=['0:5 3:3 6:2 8:0', '0:1 3:3 6:5 10:3', '0:4 3:2 6:4 8:3', '0:1 4:0 8:0X']),
    'horn': dict(name='Muted horn', bpm=76, swing=0.6, groove='lazy', prog=['VI', 'iv', 'VII', 'i'],
                 chords='X...............', bass=('X.......x.x.....', ['r', '5', 'o']), keys='broken',
                 perc={5: '....o.......o...', 6: bars(E, '............x...', E, '............x...'), 7: 'o.o.o.o.o.o.o.o.'},
                 lead=['0:3 4:5 8:4 12:3', '0:2 6:1 8:0', '0:4 4:5 6:6 8:5 12:4', '0:3 4:1 8:0X']),
    'pigeons': dict(name='Pigeon party', bpm=92, swing=0.56, groove='bounce', prog=['i', 'VI', 'VII', 'iv'],
                    chords='x.....x...x.....', bass=('X..x..x...x.....', ['r', 'r', 'o', '5']), keys='arp8',
                    perc={5: bars(E, '..........x.....', E, '..........x...x.'), 6: bars(E, E, E, '.............x..'), 7: '....x.......x...'},
                    texture=bars('X' + E[1:], E, E, E),
                    lead=['0:0 2:0 4:1 6:3 8:1', '0:2 4:3 8:4', '0:3 2:4 4:5 6:4 8:3 12:1', '0:2 4:1 8:2X']),
}

# ---------------------------------------------------------------- Polar lights (F# minor): glassy, wide, calm
SCENES['polar-lights'] = {
    'aurora': dict(name='Aurora bells', bpm=78, swing=0.58, groove='brush', prog=['i', 'VI', 'i', 'iv'],
                   chords='X.......x.......', bass=('X.........x.....', ['r', '5']), keys='arp16',
                   perc={5: '..o.......o.....', 6: bars(E, '........x.......', E, '........x.......'), 7: 'o.o.o.o.o.o.o.o.'},
                   lead=['0:5 4:6 8:8 12:6', '0:5 8:3', '0:5 4:6 8:7 12:5', '0:2 8:3X']),
    'igloo': dict(name='Warm igloo', bpm=88, swing=0.56, groove='lazy', prog=['iv', 'VI', 'i', 'VII'],
                  chords='X..x......x.....', bass=('X......x..x.....', ['r', 'r', 'o']), keys='broken',
                  perc={5: '....o.......o...', 6: '..........o.....', 7: 'o.o.o.o.o.o.o.o.'},
                  lead=['0:2 3:3 6:5 8:3', '0:1 4:3 8:5 12:3', '0:0 3:1 6:3 8:4', '0:4 4:2 8:4X']),
    'deep': dict(name='Deep snow', bpm=72, swing=0.58, groove='halftime', prog=['i', 'VII', 'VI', 'VI'],
                 chords='X...............', bass=('X.......x.......', ['r', 'o']), keys='arp8',
                 perc={5: '..o.......o.....', 6: bars(E, '..............x.', E, E), 7: '..o...o...o...o.'},
                 lead=['0:0 8:1', '0:4 8:3', '0:3 8:1', '0:0X']),
    'ice': dict(name='Ice band', bpm=86, swing=0.55, groove='boombap', prog=['VII', 'VI', 'i', 'i'],
                chords='x.....x.....x...', bass=('X.....x...x.....', ['r', 'r', 'o']), keys='arp16',
                perc={5: '..x...x...x...x.', 6: bars(E, '..........x.....', E, '......x...x.....'), 7: 'o.o.o.o.o.o.o.o.'},
                lead=['0:4 2:3 4:4 8:2', '0:3 2:5 4:3 8:1', '0:0 2:1 4:3 6:5 8:3', '0:1 4:0 8:0X']),
}

# ---------------------------------------------------------------- Snake jungle (C# minor): hand drums, bounce
SCENES['snake-jungle'] = {
    'groove': dict(name='Jungle groove', bpm=96, swing=0.55, groove='hand', prog=['i', 'VII', 'i', 'iv'],
                   chords='x..x..x.........', bass=('X..x..x...x..x..', ['r', 'o', 'r', '5', 'o']), keys='arp8',
                   perc={5: bars('x..x..x.x.......', 'x..x..x.x.....x.', 'x..x..x.x.......', 'x..x..x.x.x.x.x.'), 6: '..x...x...x.x...', 7: '......x.......x.'},
                   lead=['0:3 3:4 6:5 8:3', '0:4 4:3 6:4 8:2', '0:3 3:5 6:6 8:5 12:3', '0:2 4:1 8:0X']),
    'kalimba': dict(name='Kalimba river', bpm=98, swing=0.54, groove='lazy', prog=['VI', 'VII', 'i', 'VI'],
                    chords='x.x...x.........', bass=('X.....x...x..x..', ['r', 'r', 'o', '5']), keys='arp16',
                    perc={5: '..x.......x.....', 6: '......x.......x.', 7: 'o.o.o.o.o.o.o.o.'},
                    lead=['0:5 2:3 4:1 6:3 8:5 10:6 12:5', '0:4 2:3 4:2 8:4', '0:3 2:5 4:6 6:5 8:3 10:1', '0:0 2:1 4:0 6:-1 8:0X']),
    'flute': dict(name='Flute trail', bpm=76, swing=0.6, groove='brush', prog=['iv', 'i', 'VI', 'VII'],
                  chords='X...............', bass=('X.......x.....x.', ['r', '5', 'o']), keys='broken',
                  perc={5: '....x.......x...', 6: bars('..........x.....', E, '..........x.....', '..........x...x.'), 7: 'o.o.o.o.o.o.o.o.'},
                  lead=['0:2 6:3 8:5', '0:3 4:1 8:0', '0:1 4:3 8:5 12:6', '0:4 8:5X']),
    'hiss': dict(name='Hiss band', bpm=94, swing=0.56, groove='boombap', prog=['i', 'VI', 'iv', 'VII'],
                 chords='X.....x...x.....', bass=('X.....x...X...x.', ['r', 'r', 'o', '5']), keys='stabs',
                 perc={5: bars(E, '..........o.....', E, '..........o.....'), 6: '..x...x...x.x...', 7: 'o.o.o.o.o.o.o.o.'},
                 lead=['0:0 3:1 6:3 8:1 12:0', '0:3 4:5 8:3', '0:2 3:3 6:5 8:3 12:2', '0:4 3:3 6:4 8:3X']),
}

if __name__ == '__main__':
    for sid in (sys.argv[1:] or SCENES):
        write_scene(ROOT, sid, SCENES[sid])
