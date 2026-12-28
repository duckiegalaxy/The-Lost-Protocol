"""Plays tools/escape-songs.js into assets/music/<song>.mp3.  python tools/escape-songs.py [part of] (needs numpy, lameenc, node)"""
import json, os, subprocess, sys, time
import numpy as np
import lameenc

R, BARS, LEAD = 44100, 24, .3
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '..', 'assets', 'music')
D = json.loads(subprocess.check_output(['node', os.path.join(HERE, 'escape-songs.js')]))
rng = np.random.default_rng(7)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
T = lambda s: np.arange(int(s * R)) / R


def wave(kind, f, t, cents=0):
    ph = (f * 2 ** (cents / 1200) * t + rng.random()) % 1
    if kind == 'sine': return np.sin(2 * np.pi * ph)
    if kind == 'tri': return 4 * np.abs(ph - .5) - 1
    dt = f / R  # saw and square with rounded corners, so high notes do not sound harsh
    def blep(p): return np.where(p < dt, 2 * p / dt - (p / dt) ** 2 - 1, np.where(p > 1 - dt, ((p - 1) / dt) ** 2 + 2 * (p - 1) / dt + 1, 0))
    if kind == 'saw': return 2 * ph - 1 - blep(ph)
    return np.where(ph < .5, 1., -1.) + blep(ph) - blep((ph + .5) % 1)


def low(x, c):
    m = 1 << int(np.ceil(np.log2(len(x) + 400))); return np.fft.irfft(np.fft.rfft(x, m) / (1 + (1j * np.fft.rfftfreq(m, 1 / R) / c)) ** 2, m)[:len(x)]


def fftconvolve(a, b): m = 1 << int(np.ceil(np.log2(len(a) + len(b)))); return np.fft.irfft(np.fft.rfft(a, m) * np.fft.rfft(b, m), m)


def note(waves, f, dur, bright, dark, attack=.005, release=.08, sustain=.6):
    t = T(dur + release); x = sum(v * wave(k, f * o, t, c) for k, c, v, o in waves)
    k = np.clip(t / dur, 0, 1); x = low(x, bright) * (1 - k) + low(x, dark) * k
    e = np.minimum(1, t / attack) * (sustain + (1 - sustain) * np.exp(-t / dur * 3)); r = t > dur; e[r] *= np.linspace(1, 0, r.sum()) ** 2
    return x * e


LEADS = {
    'square': lambda f, d: note([('sq', -5, .5, 1), ('sq', 6, .4, 1)], f, d, 5200, 2200) * .55,
    'saw': lambda f, d: note([('saw', -11, .45, 1), ('saw', 0, .4, 1), ('saw', 11, .45, 1), ('sq', 0, .22, .5)], f, d, 6500, 2400) * .62,
    'brass': lambda f, d: note([('saw', -8, .5, 1), ('saw', 8, .5, 1), ('saw', 0, .45, .5)], f, d, 1300, 4200, .025) * .72,
    'bell': lambda f, d: note([('sine', 0, .8, 1), ('sine', 3, .3, 3.01), ('tri', 0, .3, 2), ('sine', 0, .12, 5.4)], f, max(d, .45), 9000, 2500, .002, .35, .25) * .95,
    'pluck': lambda f, d: note([('tri', 0, .8, 1), ('saw', 7, .4, 1), ('saw', -7, .3, 1)], f, max(d, .2), 7000, 800, .002, .12, .3) * .9,
    'flute': lambda f, d: note([('sine', 0, .8, 1), ('tri', 5, .4, 1), ('sine', -4, .14, 2)], f, d, 4200, 3200, .035, .12, .85) * .9,
    'organ': lambda f, d: note([('sine', 0, .6, 1), ('sine', 2, .45, 2), ('sq', 0, .14, 1), ('sine', 0, .25, 3), ('sine', 0, .1, 4)], f, d, 7000, 6000, .006, .06, .9) * .68,
}
n = lambda t: rng.uniform(-1, 1, len(t))
high = lambda x: np.diff(x, prepend=0)
DRUM = {
    'k': (lambda t: np.tanh(1.7 * np.sin(2 * np.pi * (47 * t + 5.4 * (1 - np.exp(-t * 33)))) * np.exp(-t * 11)) + .3 * n(t) * np.exp(-t * 420))(T(.36)),
    's': (lambda t: high(n(t)) * .5 * np.exp(-t * 17) + n(t) * .3 * np.exp(-t * 24) + .6 * np.sin(2 * np.pi * (185 * t + 1.1 * (1 - np.exp(-t * 60)))) * np.exp(-t * 24))(T(.28)),
    'h': (lambda t: high(high(n(t))) * .5 * np.exp(-t * 75))(T(.07)), 'o': (lambda t: high(high(n(t))) * .5 * np.exp(-t * 13))(T(.3)),
    'p': (lambda t: np.sin(2 * np.pi * (780 * t - 800 * t * t)) * np.exp(-t * 32))(T(.17)),
    't': (lambda t: np.tanh(1.4 * np.sin(2 * np.pi * (88 * t + 2.6 * (1 - np.exp(-t * 18)))) * np.exp(-t * 8)))(T(.36)),
    'c': (lambda t: high(n(t)) * .6 * np.exp(-t * 2.8))(T(1.8)),
}


def compose(name):
    bpm, key, mode, prog, kit, bass, lead, second, A, B = D['SONGS'][name]
    sc, prog, K, L = D['MODE'][mode], [int(x) for x in prog], D['KIT'][kit], D['BASS'][bass]
    st = 60 / bpm / 4; N = int(round(BARS * 16 * st * R)); ends = N + 3 * R
    bus = {k: np.zeros((ends, 2)) for k in ('beat', 'low', 'lead', 'arp', 'pad')}
    deg = lambda d: key + sc[d % len(sc)] + 12 * (d // len(sc))
    def put(b, x, t, v, pan=0.):
        i = int(t * R); x = x[:ends - i] * v; bus[b][i:i + len(x), 0] += x * min(1, 1 - pan); bus[b][i:i + len(x), 1] += x * min(1, 1 + pan)
    def fit(d, ch):  # strong beats land on a note of the chord, so the tune fits every chord it is played over
        for k in range(3):
            for s in (-1, 1):
                if (d + s * k - ch) % 7 in (0, 2, 4): return d + s * k
        return d
    kicks = []
    def melody(m, bar, vol, pairs):
        for i, c in enumerate(m):
            if c in '-.': continue
            e = i + 1
            while e < 32 and m[e] == '-': e += 1
            ch = prog[(bar + (i >> 4)) % 4]; d = int(c, 16); d = fit(d, ch) if i % 8 == 0 else d; t = (bar * 16 + i) * st
            put('lead', LEADS[lead](hz(deg(d) + 12), (e - i) * st * .95), t, vol * (1.1 if i % 4 == 0 else .92))
            if pairs: put('arp', LEADS['flute'](hz(deg(d + 2) + 12), (e - i) * st * .95), t, .28, .4)
    for bar in range(BARS):
        p = bar >> 2; part = 'AABCBA'[p]; ch = prog[bar % 4]; t0 = bar * 16 * st; calm = part == 'C'; first = p == 0
        if bar % 2 == 0 and not calm: melody(B if part == 'B' else A, bar, .5, p >= 4)
        if bar in (0, 4, 8, 16, 20): put('beat', DRUM['c'], t0, .3)
        for i, x in enumerate((0, 2, 4)):
            put('pad', note([('saw', -9, .4, 1), ('saw', 9, .4, 1), ('saw', 2, .3, .5)], hz(deg(ch + x)), 16 * st * .98, 700, 2600 if calm else 1500, .09, .2, .9), t0, .16 if calm else .1, (-.6, .6, 0)[i])
        for i in range(16):
            t = t0 + i * st; fill = bar % 4 == 3 and i >= 12 and not first
            if K['k'][i] == 'x' and (not calm or bar % 4 > 1): put('beat', DRUM['k'], t, .8); kicks.append(t)
            if K['s'][i] == 'x' and not calm: put('beat', DRUM['s'], t, .28 if K['s'].count('x') > 3 and i % 4 else .62)
            if calm and bar % 4 == 3: put('beat', DRUM['s'], t, .12 + i * .03)
            if fill: put('beat', DRUM['s' if i % 2 else 't'], t, .5)
            if K['h'][i] == 'x' and (not first or i % 4 == 2 or bar > 1): put('beat', DRUM['h'], t, .8 if i % 4 else 1.1, .25)
            if K['o'][i] == 'x' and not first: put('beat', DRUM['o'], t, .6, -.25)
            if K['p'][i] == 'x': put('beat', DRUM['p'], t, .16, .5 if i % 2 else -.5)
            if L[i] not in '.-':
                e = i + 1
                while e < 16 and L[e] == '-': e += 1
                d = (e - i) * st * .92 + (st * .5 if e - i < 2 else 0); m = deg(ch + int(L[i])) - 24 + (12 if key < 53 else 0)
                put('low', note([('saw', 0, .5, 1), ('sq', 5, .3, 1), ('sine', 0, .9, 1)], hz(m), d, 1700, 380, .004, .03), t, .42)
            if second == 'arp' and (calm or p > 0): put('arp', note([('sq', 0, .5, 1), ('saw', 6, .3, 1)], hz(deg(ch + [0, 2, 4, 7, 4, 2, 7, 9][i % 8]) + 12), st * .8, 5000, 1000, .003, .05, .3), t, .2 if calm else .12, .7 if i % 2 else -.7)
            if second == 'chops' and i % 8 in (3, 6) and p > 0:
                for x in (0, 2, 4): put('arp', note([('saw', 6, .5, 1), ('saw', -6, .5, 1)], hz(deg(ch + x) + 12), st * .9, 5200, 1200, .003, .04, .5), t, .13, .5 if x else -.5)
            if second == 'glitch' and p > 0 and '1001011010010111'[i] == '1': put('arp', note([('sq', 0, .7, 1)], hz(deg(ch + [0, 7, 4, 11, 2, 9][(i * 5 + bar) % 6]) + 12), st * .45, 8000, 3000, .002, .02, .6), t, .15, .7 if i % 3 else -.7)
    # Everything but the drums makes room for the kick
    duck = np.ones(ends); depth = .55 if K.get('pump') else .25; g = 1 - depth * np.exp(-T(.3) * 11)
    for t in kicks: i = int(t * R); duck[i:i + len(g)] = np.minimum(duck[i:i + len(g)], g[:max(0, ends - i)])
    # Echo in time with the music, and a small room around the tune
    e = int(st * 3 * R); wet = bus['lead'] + bus['arp'] * .7; echo = np.zeros_like(wet)
    for k in range(1, 5): echo[e * k:] += (wet[:-e * k] if k % 2 else wet[:-e * k, ::-1]) * .3 ** k
    tr = T(1.1); room = np.stack([fftconvolve((wet + bus['pad'])[:, c], high(n(tr)) * np.exp(-tr * 5.5) * .05)[:ends] for c in (0, 1)], 1)
    mix = bus['beat'] * .72 + (bus['low'] * .5 + bus['lead'] * 1.7 + bus['arp'] * 1.8 + bus['pad'] * 1.3 + echo * 1.4 + room * 1.4) * duck[:, None]
    loop = mix[:N].copy(); loop[:ends - N] += mix[N:]  # the end rings over the beginning: no seam
    loop = loop - loop.mean(0); loop *= .17 / np.sqrt((loop ** 2).mean()); return np.tanh(loop * 1.1) * .92


part, of = (int(sys.argv[1]), int(sys.argv[2])) if len(sys.argv) > 2 else (0, 1); os.makedirs(OUT, exist_ok=True)
for name in list(D['SONGS'])[part::of]:
    t = time.time(); x = compose(name); k = int(LEAD * R); y = np.concatenate([x[-k:], x, x[:k]])
    e = lameenc.Encoder(); e.set_bit_rate(112); e.set_in_sample_rate(R); e.set_channels(2); e.set_quality(2); e.silence()
    open(os.path.join(OUT, name + '.mp3'), 'wb').write(e.encode((y * 32000).astype('<i2').tobytes()) + e.flush())
    print(name, round(len(x) / R, 5), 'peak', round(float(np.abs(x).max()), 2), 'made in', round(time.time() - t, 1), flush=True)
