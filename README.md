# Lantern

A small, private meditation app for iPhone: hour-long sleep stories, a ten-minute meditation for each weekday,
timed sits with bells, and walking meditations. It is a web app that installs from Safari and works offline.
There is no account, no tracking and no server. All stories, scripts, art and sounds are original.

## Change it

| To change | Edit | Then run |
| --- | --- | --- |
| A story or script | `content/*.txt` | the two audio commands below |
| Look or behaviour | `app.css`, `app.js`, `art.js` | nothing |

Always finish with `npm run release` (so phones fetch the new version) and `npm test`.

```
pip install kokoro-onnx soundfile scipy        # also needs ffmpeg
python tools/speech.py CACHE kokoro-v1.0.onnx voices-v1.0.bin
python tools/build_audio.py CACHE              # or add a name, e.g. story-ferry
```

The two model files come from the `model-files-v1.0` release of github.com/thewh1teagle/kokoro-onnx.
The narrator is computer generated with Kokoro (Apache-2.0). Fonts: Averia Serif Libre and Figtree (OFL).
