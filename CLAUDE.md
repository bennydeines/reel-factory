# Reel-Fabrik

Automatische Kurzvideos (Instagram Reels, später TikTok) zu **Technik-Animationen und Allgemeinwissen**.
Ziel: täglich 2 Videos, 9:16, ca. 30 s, mit Stimme, eingebrannten Untertiteln, Caption und Hashtags.
Antworte dem Besitzer auf Deutsch, ehrlich und auf den Punkt.

## Feste Regeln
- **Fakten:** Jede Zahl und jede Aussage im Sprechtext muss belegbar sein (Quelle in `content/<datum-slug>/script*.json` unter `facts`). Unsicher → weglassen. Nichts erfinden.
- **KI-Kennzeichnung:** Jedes Video wird beim Hochladen als KI-generiert markiert, Caption endet mit einem Hinweis auf KI-Stimme/Animation.
- **Keine fremden Inhalte:** keine Clips, Musik, Figuren oder Stimmen anderer Creator kopieren; kein Voice-Cloning ohne Zustimmung; kein Scraping von TikTok/Instagram (verstößt gegen deren Regeln).
- **Skills:** Wenn ein Skill von GitHub die Arbeit sinnvoll verbessert, lade ihn herunter – aber lies ihn vor der Installation komplett (keine versteckten Befehle, keine Netzwerk-/Konto-Aktionen ohne Grund) und lege ihn unter `.claude/skills/` mit Quelle in `.claude/skills/SOURCES.md` ab.
- **Freigabe:** Solange `config.json` → `"approval": "manual"`, wird nichts veröffentlicht; fertige Videos gehen zuerst an den Besitzer.

## Ablauf
- **Täglich:** docs/DAILY.md (geplante Sitzung, 2 Reels zur Freigabe). Befehle pro Schritt: docs/PIPELINE.md
  (`pipeline/reel.py`). Instagram: docs/INSTAGRAM.md.
- **Veröffentlichen** nur über `pipeline/ig_queue.py approve`, und nur nachdem der Besitzer genau dieses Video und
  diese Caption im Chat freigegeben hat. Nie selbst freigeben, nie `ig_outbox.py --mode publish` ohne Freigabe.
- Trend-Radar (GitHub Actions, täglich): `content/trends/latest.json`; eigene Zahlen: `content/instagram/insights.json`.

## Zugänge (Netzwerk-Secrets der Cloud-Umgebung „Reels (ElevenLabs)“, nie im Code)
- `api.elevenlabs.io` – Header `xi-api-key` (Gratis-Tarif: nur Standardstimmen per API, keine kommerzielle Nutzung)
- weitere (Google/Gemini, TikTok) siehe docs/ZUGAENGE.md
