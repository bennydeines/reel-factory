# Pipeline (Stand 2026-12-20)

Arbeitsordner pro Video: `work/<datum-slug>/` (nicht im Repo). Ergebnis-Metadaten nach `content/<datum-slug>/`.

1. **Skript** → `content/<slug>/script_<lang>.json` (Felder: `scenes[{id, vo}]`, optional `onscreen`, `labels`, `ui`, `keywords`, `caption`, `hashtags`, `facts[{claim, source_url}]`).
2. **Stimme (ein Durchgang)**
   `python3 pipeline/el_tts.py speak --voice <id> --text-file narration.txt --out work/<slug>/take --speed 0.95 --lang de`
   → `take.wav` + `take.align.json` (Zeitstempel pro Zeichen). Tempo ggf. mit
   `ffmpeg -af rubberband=tempo=0.94` strecken und die Zeitstempel mit 1/0.94 skalieren.
3. **Timeline** `python3 pipeline/assemble_single.py work/<slug>/take content/<slug>/script_de.json`
   (erwartet aktuell `anim/timeline.json` + `voice/placements.json` relativ zum Arbeitsordner – beim nächsten Umbau auf Parameter umstellen).
4. **Animation** Canvas-Vorlage: `templates/explainer-canvas/` → `node render.mjs --timeline timeline.json --out video_noaudio.mp4` (Playwright + ffmpeg, ~90 s für 30 s Video auf 4 CPUs). Für neue Themen: neue `scenes.js` schreiben oder Remotion-Projekt (Skills `remotion-*`).
5. **Sounddesign** (optional, empfohlen) `python3 sfx/make_sfx.py` im Arbeitsordner: alle Effekte werden mit numpy
   synthetisiert (keine Samples, keine Lizenzen), Zeiten kommen aus `anim/timeline.json`. Ergebnis `sfx/sfx.wav`
   (Effekte) und `sfx/bed.wav` (leiser Beat, unter der Stimme automatisch abgesenkt). Vorlage:
   `content/2026-12-20-airbag/make_sfx.py`.
6. **Mix** `BED=sfx/bed.wav BED_GAIN=2.2 REEL_OUT=out/reel.mp4 python3 pipeline/assemble.py mux`
   (Stimme + `sfx/sfx.wav` + optional Beat; ohne `BED` = Version ohne Musik, z. B. wenn in Instagram/TikTok
   ein Sound dazukommt). Lautheit zweistufig auf −14 LUFS (linear, kein Pumpen), Limiter −1,5 dBTP, AAC.
   Ohne `sfx/sfx.wav` gibt es wie früher nur leise Whooshes an den Schnitten.
7. **Prüfen** Standbilder jeder Szene ansehen; Whisper-Rücktranskription (sherpa-onnx whisper-turbo) ≥ 97 %.

Bekannte Lücken: Pfade in den Skripten sind noch auf den alten Arbeitsordner zugeschnitten; TikTok-Upload noch nicht angebunden.

## Stimme (Stand 19.12.2026)
- Standard: Gemini TTS, Stimme **Sadaltager** (Modell `gemini-3.1-flash-tts-preview`; vom Nutzer aus 16 Stimmen gewählt) (`pipeline/gem_tts.py --text-file narration.txt --out work/x --voice Sadaltager --model gemini-3.1-flash-tts-preview`).
  **Nur den reinen Text senden** (Standard, ohne `--style`): Mit Regieanweisungen im Prompt hat das Modell in Tests
  die Anweisungen mit vorgelesen oder Wörter erfunden („Hallo, …“). Reiner Text: Whisper-Fehlerquote 0 %.
- **Normales Tempo, kein Stretch mehr** (Wunsch des Nutzers am 20.12.: Stimme soll in normaler Geschwindigkeit
  laufen; das Strecken mit `stretch.py` klang künstlich). `stretch.py` bleibt nur als Notlösung.
- **Lebendiger mit Audio-Tags:** englische Tags in eckigen Klammern direkt im Text, z. B.
  `[excited] Dein Airbag ist … [curious] Aber wie macht er das?` (Datei `narration_tags.txt`). Im Airbag-Test
  (3 Aufnahmen) war die Tag-Version die beste: alle Wörter korrekt, klarste Stimme. Reiner Text sprach „blinzeln“
  undeutlich, ein englischer Stil-Vorsatz (`--prefix "Say in a relaxed … tone:"`) ebenso. Regeln: wenige Tags,
  nur am Satzanfang, nie zwei Tags direkt hintereinander. `gem_tts.py` schickt die Tags mit, rechnet Zeiten und
  Wortzahl aber mit dem Text ohne Tags.
- **Zeitstempel:** Gemini liefert keine. `gem_tts.py` ordnet jedes Satzzeichen (. ! ? : – ,) per dynamischer
  Programmierung der Pause zu, die zu seiner erwarteten Zeit passt. So werden Pausen nach Doppelpunkten nicht mehr
  für Satzenden gehalten (das alte Verfahren hatte in 2 von 3 Airbag-Aufnahmen die Untertitel verschoben).
  `--align-only` richtet eine vorhandene Aufnahme ohne neue Anfrage neu aus. Kontrolle: Aufnahme an zwei
  berechneten Satzgrenzen schneiden und die Teile mit Whisper transkribieren.
- **Videolänge passt sich an:** `assemble_single.py` setzt die Länge auf Sprechende + `hold_after_speech`
  (Standard 2,2 s, im Skript einstellbar) und schreibt sie als `total` in die Timeline.
- Jede Aufnahme per Whisper gegen den Text prüfen (`eval_voice.py`); nur Aufnahmen ohne Abweichung verwenden.
- Ausweichstimme: ElevenLabs Brian (`pipeline/el_tts.py`, liefert echte Zeichen-Zeitstempel).
