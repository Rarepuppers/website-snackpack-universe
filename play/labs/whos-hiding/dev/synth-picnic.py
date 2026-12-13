"""Apple Cart Waltz, original 48-bar orchard score. Write the mono WAV master."""
import math
import sys
import wave
from array import array
from functools import lru_cache

rate = 24000
beat = 60 / 84
mix = [0.] * round(144 * beat * rate)
sin = math.sin

@lru_cache(None)
def voice(midi, duration, reed):
    length = int(duration * beat * rate)
    w = 2 * math.pi * 440 * 2 ** ((midi - 69) / 12) / rate
    samples = []
    for i in range(length):
        t = i / rate
        phase = w*i
        if reed:
            phase += .14*sin(32*t)
            v = (sin(phase)+.19*sin(3*phase)+.045*sin(5*phase))*math.exp(-1.25*t)
        else:
            v = (sin(phase)+.36*sin(2*phase)+.09*sin(3.01*phase))*math.exp(-6*t)
        samples.append(v * min(1,t/(.056 if reed else .009),(length-i)/1800))
    return samples

def play(at, pitch, gain, duration=1, reed=False):
    offset = round(at*beat*rate)
    for j,v in enumerate(voice(pitch,duration,reed)):
        if offset+j >= len(mix): break
        mix[offset+j] += gain*v

# Bass, two offbeat string notes and the clarinet line in half beats.
a = [(48,55,64,[76,79,81,79]),(43,59,62,[74,71,74]),(45,57,64,[72,76,79,76]),
     (40,55,59,[71,67]),(41,57,60,[69,72,77,76]),(48,55,64,[74,72,67]),
     (43,59,65,[69,71,74,71]),(48,55,64,[72])]
b = [(45,60,64,[81,79,76]),(40,59,64,[76,74,71]),(41,57,60,[72,77,81,79]),
     (48,55,64,[76,72]),(38,57,62,[74,77,76,74]),(45,60,64,[72,69]),
     (41,57,62,[65,69,72]),(43,59,62,[71,74,79])]
for section,score in enumerate([a,a,b,b,a,a]):
    for bar,(bass,lo,hi,melody) in enumerate(score):
        start = section*24 + bar*3
        play(start,bass,.18,1.6)
        for j in (1,2):
            if section == 5 and j == 2: continue
            play(start+j,lo,.065)
            play(start+j+.025,hi,.083)
        if section == 3:
            for j,p in enumerate([lo,hi,lo+12,hi,lo+7]):
                play(start+j/2,p,.11)
        else:
            timing = {1:[0],2:[0,3],3:[0,2,4],4:[0,2,3,4]}[len(melody)]
            for i,(pos,p) in enumerate(zip(timing,melody)):
                end = timing[i+1] if i+1<len(timing) else 6
                play(start+pos/2,p,.109,(end-pos)*.48,section!=1)
        if section in (1,4) and bar%2:
            play(start+2.5,hi+12,.048,.46)
for i in range(rate//6,len(mix)):
    mix[i] += mix[i-rate//6]*.105
scale = 22300/max(map(abs,mix))
with wave.open(sys.argv[1],'wb') as output:
    output.setparams((1,2,rate,0,'NONE',''))
    output.writeframes(array('h',(round(x*scale) for x in mix)).tobytes())
