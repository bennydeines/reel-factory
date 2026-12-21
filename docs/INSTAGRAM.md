# Instagram-Anbindung (Stand 2026-12-20)

**Weg:** Instagram-API der Meta-App „Reel Factory“ („API-Einrichtung mit Unified Login“),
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

## Warteschlange: veröffentlichen (seit 21.12. mit Dauerfreigabe des Besitzers, siehe DAILY.md)
1. Prüfung: `pipeline/ig_outbox.py … --mode check` (Instagram verarbeitet das Video, nichts wird gepostet).
2. Der Besitzer gibt Video **und** Caption frei (im Chat).
3. `python3 pipeline/ig_queue.py approve <datum-slug>` → `queue/instagram/<datum-slug>.json` mit dem nächsten
   freien Termin (`config.json` → `instagram.slots`, Standard 12:00 und 18:00 Uhr Berlin; `--at "JJJJ-MM-TT HH:MM"`
   oder `--now` möglich), dann committen und auf main pushen.
4. Workflow „Instagram-Warteschlange“ (stündlich um :07 und sofort beim Push) nimmt alle Einträge, die in den
   nächsten 5 Stunden fällig sind, wartet bis zum Termin (GitHubs Stundenplan läuft oft Stunden zu spät), liest
   main direkt davor neu (Absagen gelten also bis zuletzt) und veröffentlicht dann fällige Einträge,
   schreibt Link und Status in den Eintrag, nach `content/instagram/<datum-slug>.json` und `content/log.json`.
   Gibt es danach noch freigegebene Termine, startet der Lauf am Ende selbst den nächsten Lauf (Staffel per
   `workflow_dispatch`, `ig_queue.py relay`), rund 4 h 50 min vor dem nächsten Termin. Der Stundenplan ist nur noch Reserve.
- Zurückziehen vor dem Termin: `ig_queue.py cancel <datum-slug>`, committen, pushen.
- Übersicht: `ig_queue.py list`. Captions ohne KI-Hinweis werden abgelehnt.
- Das Video liegt 3 Tage öffentlich bereit; bei späterer Freigabe die Prüfung wiederholen.

## Statistik
`instagram.py insights` (täglich im Trend-Radar) schreibt `content/instagram/insights.json`: pro Reel Aufrufe,
Reichweite, Likes, Kommentare, Teilen, Speichern, durchschnittliche Wiedergabezeit (ms). Berechtigung
`instagram_manage_insights` ist seit 20.12. im Token. Posts von vor der Umstellung auf ein Business-Konto haben
keine Statistik (`insights_error`, z. B. die beiden Bremsen-Reels).

## Zugang (Token)
Beide Token-Arten von Meta funktionieren; `pipeline/instagram.py` erkennt sie am Anfang:
- **EAA…** (aktuell bei uns): „API-Einrichtung mit Unified Login“, die Meta neuen Apps mit
  Business-Portfolio anbietet. Ein System-User-Token des Portfolios, läuft normalerweise nie ab.
  Aufrufe gehen an graph.facebook.com; `/me` ist der System-User, deshalb steht die
  Instagram-Konto-ID in `config.json` unter `instagram.user_id` (oder Actions-Variable `IG_USER_ID`;
  ohne beides sucht das Skript sie über `me/assigned_instagram_accounts`). Ablaufdatum und
  Berechtigungen zeigt `whoami` (über `debug_token`).
- **IG…**: Instagram-Login (ältere Apps). Gilt 60 Tage; der Workflow erneuert ihn dienstags bzw. wenn
  die letzte Erneuerung über 6 Tage her ist, und legt ihn verschlüsselt in `secrets/ig_token.enc` ab
  (AES-256, Schlüssel = Secret `IG_ACCESS_TOKEN`; `secrets/ig_token.refreshed` = Zeitpunkt).
- Wird der Token ungültig: im Meta-Dashboard beim Konto „Token generieren“ und das Secret
  `IG_ACCESS_TOKEN` ersetzen. Das Protokoll nennt nur den Typ des Tokens, nie den Wert.
- Den Token nie in Chat, Code oder Dateien im Klartext ablegen.

## Grenzen und Hinweise
- Instagram begrenzt API-Posts pro 24 Stunden; das aktuelle Kontingent steht in jedem Ergebnis (`quota`).
- Reels: MP4 (H.264, AAC), 9:16, 3 s bis 15 min; unsere Videos (1080x1920, 30 fps, ~40 s) passen.
- KI-Hinweis steht in der Caption. Ob sich Instagrams eigenes KI-Label über die API setzen lässt,
  ist nicht geprüft.
- Solange dieses Repo öffentlich ist, sind auch die Workflow-Protokolle öffentlich (sie enthalten keine
  Geheimnisse, aber den Instagram-Benutzernamen).
