#!/usr/bin/env python3
"""Cuts songs to seamless loops for music/. Usage: build_music.py <folder of the full songs>
Needs ffmpeg and numpy. The songs are from https://incompetech.com/music/royalty-free/mp3-royaltyfree/<title>.mp3
Each file holds a little more than one turn of the loop, so a player may start anywhere in the
first moments and jump back by exactly the length printed (put it in SONGS in js/music.js).
"""
import subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import numpy as np

RATE, BLEND, SPARE = 44100, 2.0, 0.6      # seconds blended where the loop joins; and over
OUT = Path(__file__).resolve().parent.parent / 'music'
# file: (title, shortest and longest loop in seconds)
SONGS = {
    'riley': ('Life of Riley', 60, 90), 'elevator': ('Local Forecast - Elevator', 60, 90), 'sunny': ('Somewhere Sunny', 35, 52),
    'bossa': ('Bossa Antigua', 60, 90), 'surf': ('Surf Shimmy', 60, 90), 'amok': ('Run Amok', 60, 90), 'chase': ('Le Grand Chase', 60, 85),
    'getaway': ('Mistake the Getaway', 60, 90), 'hyperfun': ('Hyperfun', 60, 90), 'weasel': ('Scheming Weasel faster', 55, 80),
}

def cut(item):
    name, (title, low, high) = item
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(Path(sys.argv[1]) / f'{title}.mp3'), '-ac', '2', '-ar', str(RATE), '-f', 'f32le', '-'], capture_output=True, check=True).stdout
    x = np.frombuffer(raw, np.float32).reshape(-1, 2).copy()
    loud = np.abs(x).max(1) > 0.01
    x = x[np.argmax(loud):len(x) - np.argmax(loud[::-1])]
    n = int(BLEND * RATE)
    # the length after which the song sounds most like its own start: roughly by how loud it is, then to the sample
    mono, hop = x.mean(1), 441
    env = np.sqrt(np.convolve(mono ** 2, np.ones(hop) / hop, 'same')[::hop])
    long = int(8 * RATE / hop); head = env[:long] - env[:long].mean()
    def alike(a, b):
        a, b = a - a.mean(), b - b.mean()
        return float((a * b).sum() / (np.sqrt((a * a).sum() * (b * b).sum()) + 1e-9))
    top = min(high, len(x) / RATE - BLEND - SPARE - 0.1)
    fits = [(alike(head[:len(env[i:i + long])], env[i:i + long]), i) for i in range(int(low * RATE / hop), int(top * RATE / hop)) if len(env[i:i + long]) > long * 0.5]
    score, i = max(fits)
    around = range(max(1, i * hop - 1500), min(len(x) - n, i * hop + 1500), 3)
    at = max(around, key=lambda j: alike(mono[:n:2], mono[j:j + n:2]))
    # one turn, whose first moments are blended from what came after its end
    turn = x[:at].copy(); k = np.linspace(0, 1, n)[:, None]
    turn[:n] = x[:n] * np.sin(k * np.pi / 2) + x[at:at + n] * np.cos(k * np.pi / 2)
    out = np.concatenate([turn, turn[:int(SPARE * RATE)]])
    out *= 0.09 / np.sqrt((turn ** 2).mean()); out *= min(1, 0.95 / np.abs(out).max())
    OUT.mkdir(exist_ok=True)
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '2', '-i', '-', '-b:a', '80k', str(OUT / f'{name}.mp3')], input=out.astype(np.float32).tobytes(), check=True)
    return f"  {name}: {at / RATE:.4f},      // {title}; alike {score:.2f}, {(OUT / f'{name}.mp3').stat().st_size // 1000} kB"

if __name__ == '__main__':
    with ThreadPoolExecutor(3) as pool:
        for line in pool.map(cut, SONGS.items()): print(line)
