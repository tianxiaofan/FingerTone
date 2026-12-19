"""Run from project root: python tools/pack-meta.py path/to/meta-steel-guitar/ogg"""
import base64, json, re, subprocess, sys
from pathlib import Path
import numpy as np
from scipy.signal import resample_poly

sr = 44100
strings = ['', 'HighE', 'B', 'G', 'D', 'A', 'LowE']
pitches = 'C Cs D Ds E F Fs G Gs A As B'.split()
measured = {59:(247.9,247.8,248.3),60:(263.3,263.6,264.2),62:(294.5,294.9,295.2)}
bank = {}
for path in sorted(Path(sys.argv[1]).rglob('INSGuitarSteel_String*_01.ogg')):
    match = re.fullmatch(r'INSGuitarSteel_String(\w+)_Vel0([123])_([A-G]s?)(\d)_01.ogg',path.name)
    if not match:
        continue
    string, layer, pitch, octave = match.groups()
    s = strings.index(string)
    midi = (int(octave)+1)*12 + pitches.index(pitch)
    if midi not in [[64,66,67,69],[59,60,61,62,63],[55,57],[50,52,54],[45,47,48],[40,42,43]][s-1]:
        continue
    data = subprocess.check_output(['ffmpeg','-v','error','-i',str(path),'-ar',str(sr),'-ac','1','-f','f32le','-'])
    a = np.frombuffer(data,'<f4').astype(float)
    onset = np.flatnonzero(abs(a)>.1*np.max(abs(a)))[0]
    a = a[max(0,onset-round(.005*sr)):]
    a *= .1/np.sqrt(np.mean(a[:round(.24*sr)]**2))
    if s == 2:
        goal = 440*2**((midi-69)/12)
        if midi in measured:
            actual = measured[midi][int(layer)-1]
        else:
            frame = a[2000:16000]
            spectrum = abs(np.fft.rfft(frame*np.hanning(len(frame)),sr*10))
            low = round(goal*9.7)
            actual = (low+np.argmax(spectrum[low:round(goal*10.3)]))/10
        rate = goal/actual
        a = np.interp(np.arange(0,len(a),rate),np.arange(len(a)),a)
    # Compact PCM supports file:// playback even on devices without Ogg decoding.
    duration = 8 if midi==43 else 4
    a = resample_poly(a[:sr*duration],80,147)
    a[-2400:] *= np.linspace(1,0,2400)
    assert np.max(abs(a)) < 1, path
    bank[f'{s}:{midi}:{layer}'] = base64.b64encode(np.round(a*32767).astype('<i2')).decode()
assert len(bank)==60, list(bank)
Path('private').mkdir(exist_ok=True)
Path('private/meta.json').write_text(json.dumps(bank))
