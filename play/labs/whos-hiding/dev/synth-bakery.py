"""Render the Bakery Hills music and find cue to WAV; no external samples."""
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
    track = [0.0] * round(RATE * 32 * .48 * 4)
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
    for phrase in range(4):
        offset = 32 * phrase
        for index, chord in enumerate(chords):
            pulses = [(0, chord[0], .16), (1, chord[1], .1), (1.5, chord[2], .09),
                      (2, chord[0], .12), (3, chord[3], .08)]
            for time, pitch, level in pulses:
                add_note(track, (offset + index * 4 + time) * beat, .89, pitch, level, (1, .22, .08))
        for time, pitch in melody:
            shift = (12 if phrase == 2 and time < 16 else -12 if phrase == 1 and time >= 16 else 0)
            add_note(track, (offset + time) * beat, .72 if time < 28 else 1.3,
                     pitch + shift, .16, (1, .16, .13))
            if phrase in (1, 3) and time in (0, 4, 8, 12, 16, 20, 24, 28):
                add_note(track, (offset + time + .5) * beat, .52, pitch - 5, .06, (1, .1, .08))
    save("harvest-theme", track)


def find():
    track = [0.0] * RATE
    for start, pitch in [(0, 79), (0.085, 84), (0.16, 88)]:
        add_note(track, start, .55, pitch, .23, (1, .12, .2))
    save("find", track)


theme()
find()
