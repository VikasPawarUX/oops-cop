# python3 trailer-mix.py folder : mixes rawmusic.wav and rawfx.wav (plain 32-bit samples, two channels) into mix.wav
import sys, array, math, wave, os
D = sys.argv[1]; RATE = 44100; TITLE = 15 * 4 * 60 / 170
def read(n):
    a = array.array('f'); a.frombytes(open(f'{D}/{n}.wav', 'rb').read()); return a
HITS = (8 * 60 / 170 + 1.26, 8 * 60 / 170 + 1.63) # when the two crashes of rawhit.wav come, if there is one
def duck(t): # everything else makes room for them, for a moment
    return 1 - .6 * max([math.exp(-(t - h) / .16) if t >= h else max(0, 1 - (h - t) / .015) for h in HITS])
m, f = read('rawmusic'), read('rawfx'); hit = read('rawhit') if os.path.exists(f'{D}/rawhit.wav') else None; n = min(len(m), len(f)); out = array.array('h', bytes(2 * n)); peak = 0; total = 0; last = n // 2 - int(.25 * RATE); parts = []
for i in range(n):
    t = (i // 2) / RATE; g = .6 if t < TITLE - .9 else min(1.0, .6 + (t - TITLE + .9) * .45); v = (m[i] * 2.35 + f[i] * g) * 1.12
    if hit and 3.9 < t < 8: v = v * duck(t) + hit[i] * 1.1
    a = abs(v); v = v if a < .7 else math.copysign(.7 + .27 * math.tanh((a - .7) / .27), v)          # soft at the very top, so nothing ever crackles
    k = (i // 2) - last; v *= 1 - k / (.25 * RATE) if k > 0 else 1; peak = max(peak, abs(v)); total += v * v; out[i] = int(v * 32000)
    if (i + 1) % (RATE * 4) == 0: parts.append(round(10 * math.log10(total / (RATE * 4) + 1e-9), 1)); total = 0
w = wave.open(f'{D}/mix.wav', 'wb'); w.setnchannels(2); w.setsampwidth(2); w.setframerate(RATE); w.writeframes(out.tobytes()); w.close(); print('peak', round(peak, 2), 'dB every 2 s', parts)
