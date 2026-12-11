"""Write the original G1 Bakery Hills sound sketches to WAV; no external samples."""
import math
from pathlib import Path
import struct
import sys
import wave

RATE = 24000
TAU = 2 * math.pi


def add_note(track, start, duration, midi, level, harmonics):
    frequency = 440 * 2 ** ((midi - 69) / 12)
    offset = round(start * RATE)
    count = min(round(duration * RATE), len(track) - offset)
    for index in range(count):
        time = index / RATE
        envelope = min(time / 0.012, 1) * math.exp(-4.3 * time / duration)
        envelope *= min((count - index) / (RATE * 0.025), 1)
        signal = sum(weight * math.sin(TAU * frequency * harmonic * time)
                     for harmonic, weight in enumerate(harmonics, start=1))
        track[offset + index] += level * envelope * signal


def save(name, track):
    destination = Path(sys.argv[1]) / f"{name}.wav"
    with wave.open(str(destination), "wb") as stream:
        stream.setparams((1, 2, RATE, 0, "NONE", "not compressed"))
        stream.writeframes(b"".join(struct.pack("<h", round(sample * 32767)) for sample in track))


def theme():
    track = [0.0] * (RATE * 17)
    beat = 0.48
    melody = [
        (0, 72), (1, 76), (2, 79), (3, 76), (4, 74), (5, 77), (6, 81), (7, 77),
        (8, 76), (8.5, 79), (10, 84), (11, 81), (12, 79), (13, 77), (14, 76),
        (16, 74), (17, 77), (18, 79), (19, 74), (20, 72), (21, 76), (22, 79),
        (23, 76), (24, 77), (25, 76), (26, 74), (27, 72), (28, 72),
    ]
    chords = [(48, 55, 60, 64), (53, 60, 65, 69), (57, 64, 67, 72),
              (55, 62, 65, 71), (50, 57, 60, 65), (48, 55, 60, 64),
              (55, 62, 65, 71), (48, 55, 60, 64)]
    for index, chord in enumerate(chords):
        for time, pitch, level in zip([0, 1, 1.5, 2, 3], [chord[0], chord[1], chord[2], chord[0], chord[3]],
                                      [0.16, 0.1, 0.09, 0.12, 0.08]):
            add_note(track, (index * 4 + time) * beat, 1.0, pitch, level, (1, .22, .08))
    for time, pitch in melody:
        add_note(track, time * beat, 0.8 if time < 28 else 1.6, pitch, 0.19, (1, .16, .13))
    save("harvest-theme", track)


def find():
    track = [0.0] * RATE
    for start, pitch in [(0, 79), (0.085, 84), (0.16, 88)]:
        add_note(track, start, .55, pitch, .23, (1, .12, .2))
    save("find", track)


theme()
find()
