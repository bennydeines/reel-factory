# Pipeline (Stand 2026-12-21)

Ein Befehl pro Schritt: `pipeline/reel.py`. Arbeitsordner `work/<datum-slug>/` (nicht in git),
Metadaten fürs Repo landen in `content/<datum-slug>/`. Getestet am 20.12. mit den Airbag-Daten:
gleiche Zeiten, gleiche Whisper-Werte wie das fertige Reel.

| Schritt | Befehl | Ergebnis |
|---|---|---|
| 1. Anlegen | `python3 pipeline/reel.py new 2026-12-21-esp [--from 2026-12-20-airbag] [--flat]` | 3D-Vorlage (Standard; `--flat` = 2D), Skelette für Skript, `scenes.js`, `make_sfx.py` |
| 2. Skript | von Hand: `script/script.json` + `script/narration_tags.txt` | Text ohne Tags muss den `vo` der Szenen entsprechen (wird geprüft) |
| 3. Stimme | `reel.py voice WORK` | lokale Aufnahme `el/take.wav` + Zeitstempel, danach Whisper-Prüfung (WER, abweichende Wörter, DNSMOS) |
| 4. Timeline | `reel.py timeline WORK` | `anim/timeline.json` (Szenen, Untertitel, Länge = Sprechende + `hold_after_speech`) |
| 4b. Szenen-Check | `reel.py scenecheck WORK` | Whisper je Szene; bei Fehlern `voice --align-only --pin "Satzende.=Sekunde"` |
| 5. Animation | von Hand: `anim/scenes.js`; `reel.py stills WORK` | 2 Bilder pro Szene + jeder Übergang, Übersicht `stills/sheet.png` (ansehen!) |
| 6. Rendern | `reel.py render WORK` | `out/video_noaudio.mp4` (2D ~1 min; 3D ~25 min für 30 s, `WORKERS=2`) |
| 7. Sound | von Hand: `sfx/make_sfx.py` (Bausteine aus `pipeline/sfx_lib.py`); `reel.py sfx WORK` | `sfx/sfx.wav`, `sfx/bed.wav` |
| 8. Mix | `reel.py mux WORK [--bed-gain 2.2]` | `out/reel.mp4` (mit Beat), `out/reel_ohne_musik.mp4` |
| 9. Titelbild | `reel.py cover WORK --t 2.9` | `out/cover.jpg` ohne Untertitel |
| 10. Prüfen | `reel.py verify WORK` | 1080x1920, Länge, Lautheit (-14 bis -16 LUFS), Whisper auf dem fertigen Mix |
| 11. Sichern | `reel.py save WORK` | `content/<datum-slug>/` (Skript, Texte, scenes.js, Timeline, Sound, Caption) |

Caption: `out/caption.txt` (endet mit „Animation und Stimme KI-generiert.“). Danach Instagram-Prüfung:
`python3 pipeline/ig_outbox.py WORK/out/reel.mp4 <datum-slug> WORK/out/caption.txt --cover WORK/out/cover.jpg`
(siehe docs/INSTAGRAM.md, docs/DAILY.md).

3D (Vorlage `templates/explainer-3d`, Aufbau, Checkliste, Rechenzeit): `docs/QUALITAET.md`. Schneller mit Mesa
(`apt-get install libegl1 libgl1-mesa-dri libegl-mesa0`); `GL=swiftshader` erzwingt den langsameren Weg.

Whisper-Modell (~1 GB) lädt `pipeline/check_voice.py` beim ersten Mal nach `~/.cache/reel-factory`.

## Stimme (Stand 23.12.2026)
- Standard: **Qwen3-TTS VoiceDesign** (Apache-2.0), läuft lokal auf der CPU über audio.cpp: kostenlos, ohne Schlüssel, ohne Tagesgrenze.
  Die Stimme ist in Worten beschrieben (`config.json` → `voice.instruct`), es wird keine echte Person nachgemacht.
  `reel.py voice WORK` = `pipeline/qwen_tts.py` (Aufnahme) + `pipeline/tighten.py` (nur lange Pausen kürzen, Sprache bleibt unverändert) +
  `gem_tts.py --align-only` (Zeitstempel) + `check_voice.py` (Whisper, DNSMOS). Einrichten im neuen Container: `python3 pipeline/qwen_tts.py --setup`.
- Warum der Wechsel: Rückmeldung „die Stimme ist zu nervig“. Gemessen (gleicher Maßstab, siehe `content/learnings.md`): Sadaltager lag bei 188 Hz mit
  sehr großer Tonhöhenspanne und dem schwächsten Klangwert; der neue Erzähler liegt bei 107 Hz und spricht ruhiger.
- Möglich, sobald der Besitzer es will: eigene Stimme (Aufnahme als `el/take.raw.wav` und `el/take.wav` ablegen, dann `reel.py voice WORK --align-only`).

## Ausweichstimme Gemini (früherer Standard)
- Bis 23.12.: Gemini TTS, Stimme **Sadaltager** (Modell `gemini-3.1-flash-tts-preview`; vom Nutzer aus 16 Stimmen gewählt) (`pipeline/gem_tts.py --text-file narration.txt --out work/x --voice Sadaltager --model gemini-3.1-flash-tts-preview`).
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
