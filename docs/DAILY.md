# Tägliche Produktion (Ablauf für die geplante Sitzung)

Ein geplanter Auftrag weckt jeden Morgen die Claude-Sitzung mit „Tägliche Reel-Produktion“. Die Sitzung arbeitet
diese Liste ab. Ziel: **2 Reels pro Tag**, fertig geprüft und bei Instagram vorgeprüft, **zur Freigabe beim Besitzer**.
Veröffentlicht wird nur, was der Besitzer freigibt (`config.json` → `"approval": "manual"`).

Zeitplan: 03:17 UTC Trend-Radar (GitHub Actions) → 05:43 Uhr Berlin Produktion (geplanter Auftrag „Tägliche Reel-Produktion“, weckt diese Claude-Sitzung) → Freigabe durch den
Besitzer im Chat → Veröffentlichung zum nächsten freien Termin (12:00 / 18:00 Uhr Berlin) durch die Warteschlange.

## 0. Vorbereiten (2 min)
```bash
cd /home/user/reel-factory && git pull -q origin main
python3 -c "import sherpa_onnx, onnxruntime, parselmouth, numpy, PIL" || pip install -q sherpa-onnx onnxruntime praat-parselmouth numpy pillow
python3 pipeline/ig_queue.py list
```
Fehlt das Repo: `bennydeines/reel-factory` mit add_repo (push) holen und nach `/home/user/reel-factory` klonen.
**Stau-Bremse:** Liegen schon 4 oder mehr fertige Reels ohne Antwort des Besitzers vor (log.json-Status
„wartet auf Freigabe“), keine neuen produzieren, sondern freundlich erinnern und die offenen noch einmal zeigen.

## 1. Themen wählen (5 min)
- `content/learnings.md` lesen (was bei uns funktioniert).
- `content/trends/latest.json` lesen (Datum = heute? sonst Hinweis im Bericht): `suggestions` nach Punkten,
  `google_trends_car` (heutige Suchtrends mit Auto-Bezug), `own_reels` (was bei uns gut lief).
- Kurze Websuche nach aktuellen Auto-/Technik-Nachrichten in Deutschland (Wetterlage, Rückrufe, neue Modelle,
  Formel 1). Ein aktueller Anlass schlägt die Liste, wenn er sich in 30 s sachlich erklären lässt.
  Keine Unglücke oder Opfer als Aufhänger.
- 2 Themen aus **verschiedenen Kategorien**, höchstens eins außerhalb von Autos, keins aus den letzten 30 Tagen
  (`content/log.json`). Neue Themen in `content/topics.json` ergänzen (id = slug, Wikipedia-Titel prüfen).

## 2. Pro Reel (Befehle: docs/PIPELINE.md)
1. `python3 pipeline/reel.py new <JJJJ-MM-TT>-<id>` (`--from <älteres Reel>`, wenn dessen Zeichnungen passen).
2. **Fakten zuerst:** jede Zahl und Aussage mit mindestens einer seriösen Quelle (Hersteller, ADAC, TÜV, Fachpresse,
   Wikipedia mit Beleg) in `facts`. Unsicher → weglassen. Nichts übertreiben.
3. **Skript** (`script/script.json`; Regeln für Reichweite: `content/learnings.md`, z. B. Format „Du willst X bauen?“, offene Schleife, Send-CTA): 6 Szenen, 60–75 Wörter (Ziel 28–32 s; seit 22.12. A/B-Test: ein Reel pro Tag 15–20 s / 35–45 Wörter, 3–4 Szenen; siehe `content/learnings.md`). Das erste Bild zeigt schon den stärksten Moment, nichts baut sich erst auf, Hook in den ersten 2 s (Frage, Überraschung, „Dein
   Auto …“), eine Idee, Alltagssprache, Du-Form, Ende mit „Folg uns für mehr Technik!“ und optischem Loop.
   `onscreen` (kurz, GROSS, *Akzent*), `labels`, `keywords`, `hold_after_speech` 2.3.
   `script/narration_tags.txt`: gleicher Text mit wenigen englischen Tags am Satzanfang
   ([excited], [curious], [amazed], [serious], [cheerful]); nie zwei Tags hintereinander.
4. `reel.py voice` → Whisper-Abweichungen ansehen. Erlaubt: Zahl als Ziffer („30“/„dreißig“), Endungen
   („Folg“/„Folge“). Sonst eine zweite Aufnahme (`--take take2`); Gemini erlaubt nur ~10 Aufnahmen pro Tag und
   Modell, also höchstens 2 pro Reel. Klappt es nicht: `--model` aus `voice.model_fallback`.
5. `reel.py timeline`, dann `reel.py scenecheck` (Whisper hört jede Szene einzeln: steckt in jeder Szene genau ihr Text?
   Wenn nicht: die passende Pause aus der Ausgabe nehmen, `reel.py voice WORK --align-only --pin "…Satzende.=Sekunde"`,
   Timeline neu, wieder scenecheck). Danach **eigene Animation** in `anim/scenes.js` (keine Platzhalter!): jede Szene zeigt, was
   gesagt wird, mit Bewegung (Teile bewegen sich, Pfeile/Flüsse, Zahlen zählen hoch, Kamera-Zoom), Beschriftungen
   per `L.callout`, Titel per `L.title`. Zeichnungen aus früheren `content/*/scenes.js` wiederverwenden.
   `reel.py stills` → `stills/sheet.png` **ansehen** (Safe Zone, Überlappungen, leere Bilder, Lesbarkeit),
   korrigieren, wiederholen. Zeitlimit: etwa 45 min pro Animation, dann lieber einfacher, aber sauber.
6. `sfx/make_sfx.py` mit Effekten zu dem, was passiert (`pipeline/sfx_lib.py`), dann `reel.py render`,
   `reel.py sfx`, `reel.py mux`, `reel.py cover --t <starkes Bild>`, `reel.py verify` (muss „OK“ sagen).
7. **Caption** `out/caption.txt`: Hook-Zeile mit Emoji, 2–3 kurze Absätze, eine Frage für Kommentare,
   „Animation und Stimme KI-generiert.“, 4–6 passende Hashtags (#autotechnik #technikerklärt …). Unter 2200 Zeichen.
8. `reel.py save`, Eintrag in `content/log.json` (date, slug = Themen-id, topic, voice, status „wartet auf
   Freigabe“, posted null, trend = Gründe aus dem Radar), commit + push auf main.
9. Instagram-Vorprüfung: `python3 pipeline/ig_outbox.py work/<s>/out/reel.mp4 <s> work/<s>/out/caption.txt
   --cover work/<s>/out/cover.jpg` (Modus check). Ergebnis nach ~2 min in `content/instagram/<s>.json`
   (git pull): `status_code` FINISHED.

## 3. Zur Freigabe vorlegen
- Beide Reels (`out/reel.mp4`) und Titelbilder dem Besitzer schicken (SendUserFile, status proactive).
- Kurz dazu: Thema + warum (Radar-Gründe), wichtigste Quellen, die Caption im Wortlaut, geplanter Termin
  (`ig_queue.py` nimmt den nächsten freien: 12:00 / 18:00 Uhr), Auffälligkeiten ehrlich nennen.
- Frage mit Knöpfen: beide freigeben / nur eins / Änderungen. **Nie selbst freigeben.**

## 4. Nach der Antwort des Besitzers
- Freigabe: `python3 pipeline/ig_queue.py approve <s>` je Reel (Caption = `content/<s>/caption_de.txt`), commit +
  push. Der Workflow „Instagram-Warteschlange“ veröffentlicht zum Termin und trägt den Link ein.
  Status in log.json: „freigegeben, geplant <Termin>“.
- Änderungswunsch: umsetzen, neu prüfen (Schritt 2.9), erneut vorlegen.
- Ablehnung: Status „verworfen“ + Grund in log.json (daraus lernen: `content/learnings.md`).
- Selbst hochgeladen: Status entsprechend, nicht über die API posten.

## Umstellung auf automatisch (später)
Besitzer am 20.12.: die ersten Tage selbst freigeben. Sobald **3 Reels über die Warteschlange erfolgreich
veröffentlicht** sind (Link in `queue/instagram/*.json`), einmal fragen, ob auf „automatisch mit Einspruchsfrist“
umgestellt werden soll: Reels gehen nach bestandener Prüfung selbst in die Warteschlange, der Besitzer sieht sie
morgens und kann bis zum Termin „Stopp“ sagen (`ig_queue.py cancel`). Erst nach seinem Ja `config.json` →
`"approval"` ändern und diesen Ablauf anpassen.

## Lernen
Wöchentlich (montags) `content/instagram/insights.json` + Kommentare ansehen: Was lief besser (Thema, Hook,
Länge)? Kurz in `content/learnings.md` festhalten und bei der Themenwahl berücksichtigen.

## Grenzen
- Fehlt der Instagram-Statistik-Zugriff, zählen nur Likes/Kommentare (siehe docs/INSTAGRAM.md).
- TikTok ist noch nicht angebunden (App-Prüfung bei TikTok ausstehend, docs/TIKTOK.md); die Videos eignen sich aber
  auch dort (`out/reel_ohne_musik.mp4`, wenn in der App ein Sound dazukommen soll).
- Die Produktion läuft über das Claude-Kontingent des Besitzers. Ist es erschöpft, fällt der Tag aus; dann am
  nächsten Morgen normal weiter (keine Nachproduktion).
