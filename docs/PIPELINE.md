# Pipeline (Stand 2026-12-19)

Arbeitsordner pro Video: `work/<datum-slug>/` (nicht im Repo). Ergebnis-Metadaten nach `content/<datum-slug>/`.

1. **Skript** → `content/<slug>/script_<lang>.json` (Felder: `scenes[{id, vo}]`, optional `onscreen`, `labels`, `ui`, `keywords`, `caption`, `hashtags`, `facts[{claim, source_url}]`).
2. **Stimme (ein Durchgang)**
   `python3 pipeline/el_tts.py speak --voice <id> --text-file narration.txt --out work/<slug>/take --speed 0.95 --lang de`
   → `take.wav` + `take.align.json` (Zeitstempel pro Zeichen). Tempo ggf. mit
   `ffmpeg -af rubberband=tempo=0.94` strecken und die Zeitstempel mit 1/0.94 skalieren.
3. **Timeline** `python3 pipeline/assemble_single.py work/<slug>/take content/<slug>/script_de.json`
   (erwartet aktuell `anim/timeline.json` + `voice/placements.json` relativ zum Arbeitsordner – beim nächsten Umbau auf Parameter umstellen).
4. **Animation** Canvas-Vorlage: `templates/explainer-canvas/` → `node render.mjs --timeline timeline.json --out video_noaudio.mp4` (Playwright + ffmpeg, ~90 s für 30 s Video auf 4 CPUs). Für neue Themen: neue `scenes.js` schreiben oder Remotion-Projekt (Skills `remotion-*`).
5. **Mix** `python3 pipeline/assemble.py mux` (Stimme + leise Übergangs-Whooshes, −14 LUFS, AAC).
6. **Prüfen** Standbilder jeder Szene ansehen; Whisper-Rücktranskription (sherpa-onnx whisper-turbo) ≥ 97 %.

Bekannte Lücken: Pfade in den Skripten sind noch auf den alten Arbeitsordner zugeschnitten; Stimme für DE kostenlos noch offen (ElevenLabs-Gratis: nur Standardstimmen); TikTok-Upload noch nicht angebunden.
