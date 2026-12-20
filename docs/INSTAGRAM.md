# Instagram-Anbindung (Stand 2026-12-20)

**Weg:** Instagram API mit Instagram-Login („API setup with Unified login“) in der Meta-App „Reel Factory“,
Business-Portfolio verknüpft, eigener Account als Instagram-Tester bestätigt, Zugang als GitHub-Secret
`IG_ACCESS_TOKEN` in diesem Repo. Berechtigungen: `instagram_business_basic`,
`instagram_business_content_publish`. Die App bleibt im Entwicklungsmodus; das reicht für Accounts mit
einer Rolle in der App (also deinen). Eine App-Prüfung durch Meta wäre nur für fremde Accounts nötig.

## Ablauf
1. Reel fertig + vom Menschen freigegeben (Video und Caption).
2. `python3 pipeline/ig_outbox.py out/reel.mp4 <slug> caption.txt --cover cover.jpg --mode publish --approved`
   - Video und Titelbild kommen in das **öffentliche** Repo `reel-factory-site`, Zweig `media-<slug>`.
     Grund: Mit Instagram-Login holt Instagram das Video von einer öffentlichen Adresse ab; der direkte
     Upload („resumable“) ist laut Meta nur für Facebook-Login dokumentiert. Ein Workflow dort löscht
     `media-*`-Zweige nach 3 Tagen.
   - Danach wird `ig-outbox/<slug>` (= main + `ig-outbox/post.json` + `caption.txt`) in dieses Repo
     gepusht. Das startet den Workflow „Instagram Reel“.
3. Der Workflow erstellt den Reel-Container, wartet bis Instagram das Video verarbeitet hat
   (`FINISHED`) und veröffentlicht nur im Modus `publish`. Ergebnis ohne Geheimnisse:
   `content/instagram/<slug>.json` auf main (Status, Container-ID, Link zum Post, Kontingent).
- `--mode check` (Standard): Instagram lädt und prüft das Video, **nichts wird veröffentlicht**
  (der Container verfällt nach 24 h). Zum Testen.

## Zugang (Token)
- Gilt 60 Tage. Der Workflow erneuert ihn dienstags automatisch und vor einem Upload, wenn die letzte
  Erneuerung über 6 Tage her ist. Der erneuerte Zugang liegt verschlüsselt in `secrets/ig_token.enc`
  (AES-256, Schlüssel = das Secret `IG_ACCESS_TOKEN`); `secrets/ig_token.refreshed` = Zeitpunkt.
- Läuft er doch einmal ab: im Meta-Dashboard unter „API setup with Unified login“ neuen Token
  erzeugen und das Secret `IG_ACCESS_TOKEN` ersetzen. Der Workflow nimmt dann automatisch den neuen.
- Der Token muss mit **IG** beginnen (Instagram-Login). Ein Token mit **EAA** stammt aus dem
  Facebook-Login bzw. dem Graph API Explorer und wird von graph.instagram.com abgelehnt
  („Cannot parse access token“). Der Workflow nennt im Protokoll nur den Typ, nie den Wert.
- Den Token nie in Chat, Code oder Dateien im Klartext ablegen.

## Grenzen und Hinweise
- Instagram begrenzt API-Posts pro 24 Stunden; das aktuelle Kontingent steht in jedem Ergebnis (`quota`).
- Reels: MP4 (H.264, AAC), 9:16, 3 s bis 15 min; unsere Videos (1080x1920, 30 fps, ~40 s) passen.
- KI-Hinweis steht in der Caption. Ob sich Instagrams eigenes KI-Label über die API setzen lässt,
  ist nicht geprüft.
- Solange dieses Repo öffentlich ist, sind auch die Workflow-Protokolle öffentlich (sie enthalten keine
  Geheimnisse, aber den Instagram-Benutzernamen).
