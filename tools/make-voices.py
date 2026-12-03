#!/usr/bin/env python3
"""Genera las voces del juego con Piper (IA local, sin internet) a partir de src/audio/lines.json.
Uso: python3 tools/make-voices.py   (modelos en tools/cache/voices, ver PROGRESO.md)
Salida: public/audio/voz/<id>.ogg y public/audio/voz/index.json
"""
import json, os, subprocess, wave, hashlib
from piper import PiperVoice, SynthesisConfig

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
CACHE = os.path.join(ROOT, 'tools', 'cache', 'voices')
OUT = os.path.join(ROOT, 'public', 'audio', 'voz')
os.makedirs(OUT, exist_ok=True)
data = json.load(open(os.path.join(ROOT, 'src', 'audio', 'lines.json'), encoding='utf-8'))
models = {}

def voice(name):
    v = data['voices'][name]
    if v['model'] not in models:
        models[v['model']] = PiperVoice.load(os.path.join(CACHE, v['model'] + '.onnx'))
    return models[v['model']], v

def synth(name, text, out_id):
    model, v = voice(name)
    wav = os.path.join(OUT, out_id + '.wav')
    with wave.open(wav, 'wb') as w:
        model.synthesize_wav(text, w, SynthesisConfig(speaker_id=v['speaker'], length_scale=v['speed'], noise_scale=0.7, noise_w_scale=0.9))
    ogg = os.path.join(OUT, out_id + '.ogg')
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', wav, '-af', 'highpass=f=90,loudnorm=I=-16', '-c:a', 'libvorbis', '-q:a', '3', ogg], check=True)
    os.remove(wav)

index = {}
ped_voices = ['hombre', 'hombre2', 'mujer', 'mayor']
for group, lines in data['groups'].items():
    entries = []
    voices = ['izan'] if group.startswith('izan') else ped_voices
    for i, text in enumerate(lines):
        for vn in voices:
            out_id = f'{group}_{i}_{vn}'
            synth(vn, text, out_id)
            entries.append({'id': out_id, 'voz': vn, 'texto': text})
    index[group] = entries
for group, lines in data['tourist'].items():
    entries = []
    for i, (en, es) in enumerate(lines):
        out_id = f'turista_{group}_{i}'
        synth('turista', en, out_id)
        entries.append({'id': out_id, 'voz': 'turista', 'texto': es, 'original': en})
    index['turista_' + group] = entries
index['vendedor'] = []
for i, text in enumerate(data['vendedor']):
    synth('hombre2', text, f'vendedor_{i}')
    index['vendedor'].append({'id': f'vendedor_{i}', 'voz': 'hombre2', 'texto': text})
json.dump(index, open(os.path.join(OUT, 'index.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('frases:', sum(len(v) for v in index.values()))
