# Reel-Fabrik

Automatische Kurzvideos (TikTok, später Instagram Reels) zu **Technik-Animationen und Allgemeinwissen**.
Ziel: täglich 2 Videos, 9:16, ca. 30 s, mit Stimme, eingebrannten Untertiteln, Caption und Hashtags.
Antworte dem Besitzer auf Deutsch, ehrlich und auf den Punkt.

## Feste Regeln
- **Fakten:** Jede Zahl und jede Aussage im Sprechtext muss belegbar sein (Quelle in `content/<datum-slug>/script*.json` unter `facts`). Unsicher → weglassen. Nichts erfinden.
- **KI-Kennzeichnung:** Jedes Video wird beim Hochladen als KI-generiert markiert, Caption endet mit einem Hinweis auf KI-Stimme/Animation.
- **Keine fremden Inhalte:** keine Clips, Musik, Figuren oder Stimmen anderer Creator kopieren; kein Voice-Cloning ohne Zustimmung; kein Scraping von TikTok/Instagram (verstößt gegen deren Regeln).
- **Skills:** Wenn ein Skill von GitHub die Arbeit sinnvoll verbessert, lade ihn herunter – aber lies ihn vor der Installation komplett (keine versteckten Befehle, keine Netzwerk-/Konto-Aktionen ohne Grund) und lege ihn unter `.claude/skills/` mit Quelle in `.claude/skills/SOURCES.md` ab.
- **Freigabe:** Solange `config.json` → `"approval": "manual"`, wird nichts veröffentlicht; fertige Videos gehen zuerst an den Besitzer.

## Ablauf pro Video (siehe docs/PIPELINE.md)
1. Thema wählen: `content/log.json` (was lief gut?) + aktuelle Themen per Websuche. Keine Wiederholung der letzten 30 Tage.
2. Skript: Hook < 3 s, eine Idee, ~60 Wörter DE (ruhiges Tempo ~2,1 Wörter/s), Loop zum Anfang, eine Handlungsaufforderung.
3. Stimme: **in einem Durchgang** (keine Szenen-Einzelaufnahmen → sonst hörbare Cuts), Zeitstempel für Szenen/Untertitel nutzen (`pipeline/el_tts.py`, `pipeline/assemble_single.py`).
4. Animation: eigene Animation (Canvas-Vorlage in `templates/explainer-canvas/` oder Remotion, Skills unter `.claude/skills/remotion-*`). Vor dem Rendern Standbilder jeder Szene ansehen (Safe Zone: kein Text über y=230 / unter y=1440, rechte 230 px frei).
5. Prüfen: Rück-Transkription (Whisper) ≥ 97 % Übereinstimmung, Lautheit ca. −14 LUFS.
6. Hochladen bzw. zur Freigabe schicken; Eintrag in `content/log.json`; Statistik nach 24 h / 72 h / 7 Tagen nachtragen.

## Zugänge (Netzwerk-Secrets der Cloud-Umgebung „Reels (ElevenLabs)“, nie im Code)
- `api.elevenlabs.io` – Header `xi-api-key` (Gratis-Tarif: nur Standardstimmen per API, keine kommerzielle Nutzung)
- weitere (Google/Gemini, TikTok) siehe docs/ZUGAENGE.md
