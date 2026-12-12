"""Write the original regional and alternate loops to WAV using the Bakery synth."""
import math
from pathlib import Path
import struct
import sys
import wave

RATE = 24000
SCORES = {
    "market-morning": {
        "tempo": .55, "lead": (1, .08, .025), "bass": (1, .13, .05),
        "chords": [(48, 55, 59, 64), (45, 52, 60, 64), (53, 60, 64, 69), (55, 62, 64, 71)],
        "melody": [72, 76, 74, 79, 81, 76, 72, 74, 77, 76, 81, 79, 74, 71, 76, 72],
    },
    "orchard-stroll": {
        "tempo": .50, "lead": (1, .17, .07), "bass": (1, .09, .03),
        "chords": [(50, 57, 62, 66), (55, 62, 67, 71), (52, 59, 64, 67), (57, 64, 67, 73)],
        "melody": [74, 76, 81, 78, 79, 83, 81, 79, 76, 79, 78, 76, 73, 76, 74, 69],
    },
    "boardwalk": {
        "tempo": .49, "lead": (1, .11, .16), "bass": (1, .12, .06),
        "chords": [(48, 55, 62, 64), (45, 52, 60, 64), (53, 60, 65, 69), (55, 62, 65, 71)],
        "melody": [76, 79, 81, 79, 76, 74, 72, 74, 77, 81, 84, 81, 79, 77, 74, 72],
    },
    "night-market": {
        "tempo": .48, "lead": (1, .32, .14), "bass": (1, .23, .07),
        "chords": [(45, 52, 57, 60), (50, 57, 62, 65), (53, 60, 65, 69), (52, 59, 64, 68)],
        "melody": [69, 72, 76, 77, 76, 72, 74, 72, 81, 79, 77, 76, 74, 72, 68, 69],
    },
    "street-party": {
        "tempo": .47, "lead": (1, .29, .08), "bass": (1, .15, .09),
        "chords": [(50, 57, 62, 66), (47, 54, 59, 62), (55, 62, 67, 71), (57, 64, 69, 73)],
        "melody": [74, 78, 81, 81, 83, 81, 78, 74, 79, 83, 86, 83, 81, 78, 76, 74],
    },
}


def add(track, start, length, midi, gain, overtones):
    offset, count = round(start * RATE), round(length * RATE)
    cycles = 2 * math.pi * 440 * 2 ** ((midi - 69) / 12) / RATE
    for tick in range(count):
        envelope = min(tick / (RATE * .012), 1) * math.exp(-4 * tick / count)
        signal = sum(level * math.sin(cycles * tick * order)
                     for order, level in enumerate(overtones, 1))
        track[(offset + tick) % len(track)] += signal * envelope * gain


def write(name, score, destination):
    beat = score["tempo"]
    track = [0.] * round(RATE * beat * 144)
    rhythm = (0, .75, 2, 2.5) if name == "street-party" else (0, 1, 2, 3.25)
    for phrase in range(9):
        for bar, chord in enumerate(score["chords"]):
            for slot, count in enumerate(rhythm):
                add(track, (16 * phrase + bar * 4 + count) * beat,
                    .75, chord[slot], .14 if slot == 0 else .085, score["bass"])
        for note, pitch in enumerate(score["melody"]):
            if phrase in (2, 5) and note % 4 == 3:
                continue
            variation = 12 if phrase in (3, 7) and note % 4 == 1 else 0
            add(track, (16 * phrase + note + (.12 if note % 3 == 1 else 0)) * beat,
                .66, pitch + variation, .15, score["lead"])
    with wave.open(str(destination / f"{name}.wav"), "wb") as stream:
        stream.setparams((1, 2, RATE, 0, "NONE", "not compressed"))
        stream.writeframes(b"".join(struct.pack("<h", round(value * 32767)) for value in track))


if __name__ == "__main__":
    destination = Path(sys.argv[1])
    for name in sys.argv[2:] or SCORES:
        write(name, SCORES[name], destination)
