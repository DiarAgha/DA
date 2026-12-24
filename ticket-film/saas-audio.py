# Calm soundtrack for the vertical SaaS cut, 35 s. 96 bpm pads + soft plucks, UI sounds placed on the picture cues.
import numpy as np
from scipy.signal import butter, sosfilt, fftconvolve
from scipy.io import wavfile
SR, D = 48000, 35; N = SR * D; rng = np.random.default_rng(7); dry = np.zeros((N, 2)); wet = np.zeros((N, 2)); B = 60 / 96
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
flt = lambda x, f, k='low', o=2: sosfilt(butter(o, f, k, fs=SR, output='sos'), x)
def add(x, t, g=1, pan=0, send=.3):
    i = int(t * SR); x = x[:max(0, N - i)]; st = np.stack([x * np.cos((pan + 1) * np.pi / 4), x * np.sin((pan + 1) * np.pi / 4)], 1) * g
    dry[i:i + len(x)] += st; wet[i:i + len(x)] += st * send
def T(d): return np.arange(int(d * SR)) / SR
def pad(m, d):
    t = T(d); x = sum(np.sin(2 * np.pi * hz(m) * k * (1 + dt) * t + rng.random() * 6) / k ** 1.7 for k in (1, 2, 3, 4) for dt in (-.0016, 0, .0017)); e = np.minimum(1, t / 1.1) * np.minimum(1, (d - t) / 1.3); return flt(x * e, 1500)
def pluck(m, d=1.6, b=5): t = T(d); return (np.sin(2 * np.pi * hz(m) * t + 1.3 * np.exp(-t * 14) * np.sin(4 * np.pi * hz(m) * t))) * np.exp(-t * b) * np.minimum(1, t / .003)
def bass(m, d): t = T(d); return np.tanh(1.3 * np.sin(2 * np.pi * hz(m) * t)) * np.minimum(1, t / .02) * np.minimum(1, (d - t) / .12)
def kick(): t = T(.4); return np.sin(2 * np.pi * (46 * t + 5.2 * (1 - np.exp(-t * 26)))) * np.exp(-t * 9)
def hat(): t = T(.07); return flt(rng.standard_normal(len(t)), 7500, 'high') * np.exp(-t * 75)
def snap(): t = T(.22); return flt(rng.standard_normal(len(t)), [1100, 4200], 'band') * np.exp(-t * 26)
def whoosh(d): t = T(d); e = np.sin(np.pi * np.clip(t / d, 0, 1) ** .8) ** 2; n = rng.standard_normal(len(t)); return (flt(n, [250, 900], 'band') * (1 - t / d) + flt(n, [900, 3200], 'band') * (t / d) * .5) * e
def tap(): t = T(.09); return (np.sin(2 * np.pi * 1150 * t) * np.exp(-t * 85) + .5 * np.sin(2 * np.pi * 320 * t) * np.exp(-t * 55)) * np.minimum(1, t / .0008)
CH = [(50, [62, 66, 69, 73]), (47, [62, 66, 69, 74]), (43, [59, 62, 66, 69]), (45, [61, 64, 69, 71])]   # Dmaj7 Bm7 Gmaj7 A
bar = 4 * B; t0 = 0
for i in range(14):
    a = i * bar; r, ch = CH[i % 4] if i < 12 else CH[0]; full = i >= 1 and a < 30
    if a >= D: break
    for k, m in enumerate(ch): add(pad(m, bar + 1.3), a, .036, (-.6, .5, -.25, .6)[k], .5)
    if i >= 1: add(bass(r - 12, bar * .96), a, .13 if full else .09, 0, 0)
    for k in range(8):
        if a + k * B / 2 < 32.5: add(pluck(ch[(k * 3) % 4] + (12 if k % 4 == 2 else 0)), a + k * B / 2, (.05 if full else .032) * (1 if k % 2 == 0 else .7), -.45 if k % 2 else .45, .6)
    if full and i >= 2:
        for k in range(4):
            if k in (0, 2): add(kick(), a + k * B, .3, 0, .02)
            else: add(snap(), a + k * B, .085, .05, .35)
            for h in (0, .5): add(hat(), a + (k + h) * B, .026 if h else .014, .3, .1)
for t, d, g in [(0, 1.2, .12), (2.5, 2.1, .2), (6.2, 2.0, .15), (9.3, 1.4, .1), (15.1, 1.4, .13), (16.4, 1.7, .15), (21.0, 1.3, .1), (24.4, 1.9, .18), (29.5, 1.6, .17)]: add(whoosh(d), t, g, 0, .4)
for t, m in [(1.4, 81), (6.3, 74), (6.62, 78), (6.94, 81), (7.26, 86)]: add(pluck(m, 1.8, 3.5), t + (.3 if t > 5 else 0), .06, 0, .8)
for t in (11.8, 13.3, 18.4, 19.5, 22.2): add(tap(), t, .34, 0, .15); add(pluck(86 if t != 19.5 else 90, 1.2, 6), t + .03, .055, 0, .6)
for k, m in enumerate((74, 81)): add(pluck(m, 1.6, 4), 23.8 + k * .11, .08, 0, .6)
s = T(1.1); add(np.sin(2 * np.pi * (520 * s + 160 * s ** 2)) * np.sin(np.pi * s / 1.1) ** 2, 27.0, .03, 0, .5)
for k, m in enumerate((78, 81, 86, 90)): add(pluck(m, 2.6, 2.4), 28.4 + k * .09, .085, (-.3, .3, -.1, .1)[k], .8)
for k, m in enumerate((62, 69, 74, 78, 85)): add(pluck(m, 4, 1.1), 31.4 + k * .07, .075, (-.4, .4, -.2, .2, 0)[k], .9)
L = int(2.4 * SR); ir = np.stack([flt(rng.standard_normal(L), 5200) * np.exp(-np.arange(L) / SR * 2.7) for _ in range(2)], 1); ir /= np.sqrt((ir ** 2).sum(0))
mix = dry + .55 * np.stack([fftconvolve(wet[:, c], ir[:, c])[:N] for c in range(2)], 1)
f = np.arange(N) / SR; mix *= (np.minimum(1, f / .05) * np.clip((D - f) / 1.8, 0, 1) ** 1.3)[:, None]; mix = np.tanh(mix * 1.1); mix *= .8 / np.abs(mix).max(); wavfile.write('out/saas/audio.wav', SR, (mix * 32767).astype(np.int16)); print('ok', np.sqrt((mix ** 2).mean()))
