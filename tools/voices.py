"""Every spoken line of the game, in English with a French accent, as assets/voices.js.
Piper with French voices; the English sounds are first replaced by the ones a French mouth makes of them (see french()).
Voices: Pierre and Jessica (UPMC, CC BY-SA 4.0), Siwis (University of Edinburgh, CC BY 4.0), from huggingface.co/rhasspy/piper-voices.
    pip install piper-tts faster-whisper ; python tools/voices.py <folder with the .onnx files> <folder for the clips>
Each line is said a few times, and the take that a speech recogniser understands best is kept."""
import sys, os, json, re, base64, subprocess, difflib, unicodedata, wave
import numpy as np, onnxruntime as ort
from piper.phonemize_espeak import EspeakPhonemizer
MODELS, OUT = sys.argv[1:3]; ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
# who: voice, speaker, pitch (1 = as it is), length (more = slower)
WHO = {'fabien': ('upmc', 1, .9, .95), 'mao': ('upmc', 1, .8, 1.12), 'youssef': ('upmc', 1, 1.05, 1.1), 'wajih': ('upmc', 1, .95, 1), 'hamza': ('upmc', 1, 1.13, .95), 'mark': ('upmc', 1, 1, 1), 'cook': ('upmc', 1, 1.07, 1), 'swimmer': ('upmc', 1, 1.1, 1), 'cecile': ('siwis', 0, 1, 1), 'bus': ('upmc', 0, 1, 1.05)}
HE = 'ʁˈe ʁˈe ʁˈe! '  # no French h: the laugh comes from the throat
L = [('fabien', t) for t in ['Go back to work!', 'Hey! Go back to work!', 'I see you! Go back to work!', 'That is my BMW! Hands off!', 'You are fired!']]
L += [('youssef', 'I have no tasks. I guess I will take a vacation.'), ('wajih', "I got a speeding ticket again... It's my 99th one, 1 left to go."), ('swimmer', 'Come in, the water is lovely!'), ('hamza', 'Hello! I found a nice plane ticket to go to Morocco in the weekend. I guess I am gonna do it.'), ('mark', 'I am busy. I will answer you after my next vacation.'), ('cecile', 'That will be 1200 euro franchise!')]
L += [('bus', 'Next stop, ' + p) for p in ['Farm 3', 'Farm 1', 'Farm 2', 'Louvain la Neuve 1', 'Louvain la Neuve 2']]
L += [('mao', t) for t in ['He he he... Keep going, boy!', 'You think you will find them all, huh?', 'Mmmm... delicious!', 'I am not in danger, boy. I am the duck!', 'This duck is 99 percent pure rubber.', 'Hide it, quick! Fabien thinks they are for debugging.', 'Quack quack... Sorry. I was thinking out loud.', 'My wife asked about the ducks. I said: what ducks?', 'Say its name, boy. Say it! It is Kevin.', 'I had hair before I started looking for ducks.', 'Only one left! My hands are shaking!', 'All twelve! You are the king of the ducks now, boy!', 'He he he... Twelve ducks, boy. Think you can find them?', 'He he he! Twelve ducks, boy. Think you can find them?', 'You found the most ducks, boy!', '*won']]
SAID = {'*won': 'He he he! The duck hunt is over, boy!', "I got a speeding ticket again... It's my 99th one, 1 left to go.": 'I got a speeding ticket again. It is my ninety ninth one, one left to go.', 'That will be 1200 euro franchise!': 'That will be twelve hundred euro franchise!', 'Mmmm... delicious!': 'Mmm! Delicious!'}
FIX = [('Louvain la Neuve', 'luvˈɛ̃ la nˈœv')]  # said as it should be
E = EspeakPhonemizer()
M = [('tʃ', 'tʃ'), ('dʒ', 'dʒ'), ('aɪɚ', 'ajœʁ'), ('aɪə', 'ajœ'), ('eɪ', 'ɛj'), ('aɪ', 'aj'), ('ɔɪ', 'ɔj'), ('aʊ', 'aw'), ('oʊ', 'o'), ('əʊ', 'o'), ('ɑːɹ', 'aʁ'), ('ɑː', 'ɔ'), ('dˈʌk', 'dˈak'), ('dˌʌk', 'dˈak'), ('ɔːɹ', 'ɔʁ'), ('oːɹ', 'ɔʁ'), ('ɛɹ', 'ɛʁ'), ('ɪɹ', 'iʁ'), ('ʊɹ', 'uʁ'), ('ɜː', 'œʁ'), ('ɚ', 'œʁ'), ('əl', 'œl'), ('θ', 's'), ('ð', 'z'), ('ɹ', 'ʁ'), ('r', 'ʁ'), ('h', ''), ('ɪ', 'i'), ('ᵻ', 'i'), ('ʊ', 'u'), ('ʌ', 'œ'), ('æ', 'a'), ('ɐ', 'œ'), ('ə', 'œ'), ('ɑ', 'a'), ('ɾ', 't'), ('ʔ', 't'), ('ɫ', 'l'), ('ː', '')]
def french(text):
    out = []
    for s in E.phonemize('en-us', text):
        s = unicodedata.normalize('NFD', ''.join(s)).replace('\u0329', ''); r = ''; i = 0
        while i < len(s):
            a, b = next(((a, b) for a, b in M if s.startswith(a, i)), (s[i], s[i])); r += b; i += len(a)
        out.append(r)
    return ' '.join(out)  # a duck is a 'dack': with the other French sound it turns into a rude word
def sounds(text):
    pre = ''
    if m := re.match(r'He he he\W*', text): pre = HE; text = text[m.end():]
    for a, b in FIX:
        if a in text: x, y = text.split(a); return pre + french(x) + ' ' + b + ' ' + french(y)
    return pre + french(text)
class Voice:
    def __init__(s, n):
        f = os.path.join(MODELS, f'fr_FR-{n}-medium.onnx'); s.c = json.load(open(f + '.json', encoding='utf8')); s.o = ort.InferenceSession(f, providers=['CPUExecutionProvider']); s.sr = s.c['audio']['sample_rate']; s.many = 'sid' in [i.name for i in s.o.get_inputs()]
    def say(s, ph, sid, length):
        m = s.c['phoneme_id_map']; ids = [*m['^'], *m['_']]
        for c in ph:
            if c not in m: print('  no sound for', repr(c))
            else: ids += [*m[c], *m['_']]
        ids += m['$']; f = {'input': np.array([ids], np.int64), 'input_lengths': np.array([len(ids)], np.int64), 'scales': np.array([.5, length, .4], np.float32)}
        if s.many: f['sid'] = np.array([sid], np.int64)
        a = s.o.run(None, f)[0].squeeze(); return a / max(1e-6, abs(a).max()) * .9
def mp3(name, a, sr, pitch):  # tape speed changes the pitch, atempo gives the time back
    p = os.path.join(OUT, name); w = wave.open(p + '.wav', 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes((a * 32000).astype('<i2').tobytes()); w.close()
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', p + '.wav', '-af', f'asetrate={int(sr * pitch)},atempo={1 / pitch},silenceremove=start_periods=1:start_threshold=-45dB,loudnorm=I=-17:TP=-1.5,aresample=24000', '-ac', '1', '-b:a', '48k', '-map_metadata', '-1', p + '.mp3'], check=True); return base64.b64encode(open(p + '.mp3', 'rb').read()).decode()
if __name__ == '__main__':
    from faster_whisper import WhisperModel
    W = WhisperModel('base.en', device='cpu', compute_type='int8', cpu_threads=8); norm = lambda t: re.sub(r'[^a-z0-9 ]', '', t.lower())
    def hear(a, sr): n = int(len(a) * 16000 / sr); return ' '.join(s.text for s in W.transcribe(np.interp(np.linspace(0, len(a) - 1, n), np.arange(len(a)), a).astype(np.float32), language='en', temperature=0, beam_size=2, condition_on_previous_text=False)[0]).strip()
    V = {n: Voice(n) for n in ('upmc', 'siwis')}; R = {}
    for i, (who, key) in enumerate(L):
        n, sid, pitch, length = WHO[who]; text = SAID.get(key, key); ph = sounds(text); best = (-1,)
        for _ in range(6):
            a = V[n].say(ph, sid, length); h = hear(a, V[n].sr); q = difflib.SequenceMatcher(None, norm(text), norm(h)).ratio()
            if q > best[0]: best = (q, a, h)
            if q > .97: break
        R[key] = mp3(f'{i:02}-{who}', best[1], V[n].sr, pitch); print(f'{best[0]:.2f} {who:8} {text}  ->  {best[2]}')
    v = V['upmc']; quiet = lambda s: np.zeros(int(v.sr * s), np.float32)
    parts = []  # A.I., six times, lower and lower
    for k in range(6): a = v.say('ˈɛj ˈaj!', 1, 1.05); x = np.arange(0, len(a) - 1, 1 - k * .06); parts += [np.interp(x, np.arange(len(a)), a), quiet(.12)]
    R['AI AI AI AI AI AI'] = mp3('90-ai', np.concatenate(parts), v.sr, .9)
    n, sid, pitch, length = WHO['cook']; R['Bonjour ! Halal ?'] = mp3('91-cook', v.say('bɔ̃ʒˈuʁ! alˈal?', sid, length), v.sr, pitch)
    n, sid, pitch, length = WHO['wajih']; R['Ach biike a zabi !'] = mp3('92-wajih', v.say('ˈaʃ bˈik a zabˈi!', sid, length), v.sr, pitch); R['آش بيك آ زابي'] = R['Ach biike a zabi !']
    open(os.path.join(ROOT, 'assets', 'voices.js'), 'w', encoding='utf8', newline='\n').write('window.VOICES=' + json.dumps(R, ensure_ascii=False, separators=(',', ':')) + ';\n'); print(len(R), 'lines', os.path.getsize(os.path.join(ROOT, 'assets', 'voices.js')) // 1024, 'kB')
