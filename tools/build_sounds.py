"""Cuts the recordings to size for the game: python3 tools/build_sounds.py FOLDER [name ...]

FOLDER holds the originals named in sounds/CREDITS.md, which says where each came from.
Needs ffmpeg and numpy. Writes sounds/*.mp3 (mono, small: the lot is well under a megabyte).
"""
import subprocess, sys
from pathlib import Path
import numpy as np

RATE = 32000
TURN, LEAD = 2.0, 0.2          # as in js/sounds.js
OUT = Path(__file__).resolve().parent.parent / 'sounds'

# name: (original, from second, how long or None for all of it, fade at the end)
SHOTS = {
    'step1': ('default_hard_footstep.1.ogg', 0, None, 0.02),
    'step2': ('default_hard_footstep.2.ogg', 0, None, 0.02),
    'step3': ('default_hard_footstep.3.ogg', 0, None, 0.02),
    'crash1': ('crash.ogg', 0, None, 0.05),
    'crash2': ('crash2.ogg', 0, None, 0.05),
    'crash3': ('crash3.ogg', 0, None, 0.05),
    'glass1': ('default_break_glass.1.ogg', 0, None, 0.1),
    'glass2': ('default_break_glass.2.ogg', 0, None, 0.1),
    'glass3': ('default_break_glass.3.ogg', 0, None, 0.1),
    'thump': ('impact-deep-hard.flac', 0, None, 0.05),
    'boom': ('explosion.ogg', 0, None, 0.2),
    'splash': ('props-splash.flac', 0, None, 0.05),
    'splat': ('bubblegum_explode.ogg', 0, None, 0.05),
    'swing1': ('swish-soft.flac', 0, None, 0.05),
    'swing2': ('swish-medium.flac', 0, None, 0.05),
    'smack1': ('impact-heavy-firm.flac', 0, None, 0.05),
    'smack2': ('impact-medium-hard.flac', 0, None, 0.05),
    'smack3': ('impact-deep-firm.flac', 0, None, 0.05),
    'door': ('mechanical-latch-heavy.flac', 0, None, 0.05),
    'fix': ('mechanical-ratchet-heavy.flac', 0, None, 0.05),
    'shop': ('props-shop-bell.flac', 0, None, 0.1),
    'coins': ('money-coin-stack.flac', 0, None, 0.05),
    'gnome': ('notification-success-sparkle.flac', 0, None, 0.1),
    'win': ('sting-playful-short.flac', 0, None, 0.2),
    'lose': ('notification-failure-deflate.flac', 0, None, 0.1),
    'tap': ('click-tap-soft.flac', 0, None, 0.02),
    'bark1': ('Barking_of_a_dog_2.ogg', 0, 0.45, 0.1),
    'bark2': ('Barking_of_a_dog_2.ogg', 2.35, 0.45, 0.1),
    'horn': ('Car_Horn.wav', 0.42, 0.42, 0.06),
}
# name: (original, from second, shortest and longest turn): a steady turn that goes round without a join, stretched to TURN
LOOPS = {
    'siren': ('WWS_Policecarsiren.ogg', 5.0, 1.4, 1.55),      # both notes once
    'skid': ('skid.ogg', 0.2),
    'small_run': ('engine_small.ogg', 0.5),
    'beetle_idle': ('WWS_VolkswagenBeetle8211engine.ogg', 47.5),
    'beetle_run': ('WWS_VolkswagenBeetle8211engine.ogg', 37.0),
    'big_run': ('engine_large.ogg', 0.3),
}


def load(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-ac', '1', '-ar', str(RATE), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).astype(float)


def save(name, x):
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', '-', '-b:a', '64k', str(OUT / f'{name}.mp3')], input=x.astype(np.float32).tobytes(), check=True)


def shot(path, start, length, fade):
    x = load(path)[int(start * RATE):]
    if length:
        x = x[:int(length * RATE)]
    loud = np.flatnonzero(abs(x) > 0.02 * abs(x).max())      # no silence before it, so that it is heard as it happens
    x = x[max(0, loud[0] - 40):loud[-1] + int(0.05 * RATE)].copy()
    n = min(len(x), int(fade * RATE))
    x[-n:] *= np.linspace(1, 0, n)
    return x / abs(x).max() * 0.89


def loop(path, start, short=1.8, long=2.2):
    """The turn whose end sounds most like its beginning; the join is blended."""
    x = load(path)[int(start * RATE):]
    x = x - x.mean()
    mix = int(0.12 * RATE)
    head = x[:mix]
    best = max(range(int(short * RATE), min(int(long * RATE), len(x) - mix), 2), key=lambda n: np.dot(head, x[n:n + mix]) / (np.linalg.norm(x[n:n + mix]) + 1e-9))
    alike = np.dot(head, x[best:best + mix]) / (np.linalg.norm(head) * np.linalg.norm(x[best:best + mix]))
    turn = x[:best].copy()
    k = np.linspace(0, 1, mix)
    # like with like adds up as it is; unlike sounds need more in the middle to stay as loud
    a, b = (k, 1 - k) if alike > 0.5 else (np.sin(k * np.pi / 2), np.cos(k * np.pi / 2))
    turn[:mix] = head * a + x[best:best + mix] * b
    whole = int(TURN * RATE)
    turn = np.interp(np.arange(whole) * best / whole, np.arange(best + 1), np.append(turn, turn[0]))
    turn *= 0.16 / turn.std()
    turn = np.tanh(turn * 1.1) / 1.1
    lead = int(LEAD * RATE)
    print(f'  {path.name} from {start}: {best / RATE:.2f} s, join {alike:.2f}')
    return np.concatenate([turn[-lead:], turn, turn[:lead]])


if __name__ == '__main__':
    src, only = Path(sys.argv[1]), sys.argv[2:]
    OUT.mkdir(exist_ok=True)
    for name, (f, *how) in SHOTS.items():
        if not only or name in only:
            save(name, shot(src / f, *how))
    for name, (f, *how) in LOOPS.items():
        if not only or name in only:
            save(name, loop(src / f, *how))
    print(sum(p.stat().st_size for p in OUT.glob('*.mp3')) // 1024, 'KB')
