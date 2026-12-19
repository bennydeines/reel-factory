# TikTok-Anbindung (offizielle Content Posting API, kostenlos)

Ablauf im Betrieb: fertiges Video → `pipeline/outbox.py` pusht Zweig `outbox/<slug>` → GitHub-Workflow
**TikTok hochladen** lädt es als **Entwurf in die TikTok-Inbox** → du bekommst eine Benachrichtigung in der
TikTok-App, fügst die Caption ein (steht in der Workflow-Zusammenfassung), wählst ggf. einen Sound und tippst „Posten“.

Warum Inbox statt Direkt-Post: Direkt gepostete Videos sind bis zum TikTok-Audit nur privat sichtbar.
Über die Inbox postest du selbst – öffentlich, mit Trend-Sound, und die Freigabe bleibt bei dir.

## Einmalige Einrichtung

| # | Wer | Schritt |
|---|-----|---------|
| 1 | Du | Öffentliches Repo `reel-factory-site` anlegen (Formular von Claude) |
| 2 | Claude | Website (Start, Privacy Policy, Terms, Login-Rückleitung) hochladen, GitHub Pages einschalten → `https://bennydeines.github.io/reel-factory-site/` |
| 3 | Du | Name und Kontakt-E-Mail für Datenschutz/Nutzungsbedingungen nennen (stehen öffentlich auf der Seite) |
| 4 | Du | developers.tiktok.com → mit deinem TikTok-Konto anmelden → *Manage apps* → App anlegen (Felder unten) |
| 5 | Du | In der App: Produkte **Login Kit** und **Content Posting API** hinzufügen (Direct Post **aus**), Scopes `user.info.basic`, `video.upload` |
| 6 | Du + Claude | URL-Verifizierung: TikTok gibt eine Datei `tiktok….txt` aus → in Repo `reel-factory-site` hochladen (GitHub: *Add file → Upload files*) → in TikTok „Verify“ |
| 7 | Du | **Sandbox** anlegen, dein TikTok-Konto als *Target user* eintragen |
| 8 | Du | In GitHub `reel-factory` → Settings → Secrets and variables → Actions → *New repository secret*: `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET` (aus der TikTok-App), `TIKTOK_TOKEN_KEY` (langes Zufallspasswort aus deinem Passwort-Manager, nirgends sonst eintragen) |
| 9 | Du | Login-Link öffnen (Claude erzeugt ihn aus dem Client Key; der Client Key ist nicht geheim, das Client Secret schon) → Code von der Rückleitungs-Seite kopieren |
| 10 | Du | GitHub → Actions → **TikTok verbinden** → *Run workflow* → Code einfügen |
| 11 | Claude | Test-Upload (Turbo-Video) → Entwurf erscheint in deiner TikTok-Inbox |
| 12 | Du + Claude | App zur Prüfung einreichen (Bildschirmvideo vom Ablauf in der Sandbox; Claude schreibt die Beschreibung). Dauer laut TikTok: einige Tage bis zwei Wochen |

### Felder beim App-Anlegen
- **App name:** Reel Factory · **Icon:** `assets/app_icon.png` (1024×1024)
- **Category:** Education (oder Utilities)
- **Description:** „Personal tool that uploads short educational technology videos created by its owner to the owner's own TikTok inbox as drafts. The owner reviews and posts each video in the TikTok app.“
- **Terms of Service URL:** `https://bennydeines.github.io/reel-factory-site/terms.html`
- **Privacy Policy URL:** `https://bennydeines.github.io/reel-factory-site/privacy.html`
- **Platform:** Web · **Website URL:** `https://bennydeines.github.io/reel-factory-site/`
- **Login Kit Redirect URI:** `https://bennydeines.github.io/reel-factory-site/callback.html`

## Sicherheit
- Das Client Secret liegt nur in den GitHub-Secrets, nie im Code oder Chat.
- Der TikTok-Zugang liegt AES-256-verschlüsselt in `secrets/tiktok_token.enc`; Schlüssel nur im Secret `TIKTOK_TOKEN_KEY`.
- TikTok erneuert den Refresh-Token bei jeder Nutzung; der Workflow speichert ihn sofort neu und erneuert ihn montags automatisch.
- Widerrufen: TikTok-App → Einstellungen → Sicherheit → App-Berechtigungen → Reel Factory entfernen.

## Grenzen (Stand Dez. 2026, aus TikTok-Doku)
- Höchstens 5 offene (noch nicht geposteten) Entwürfe pro 24 h.
- Inbox-Upload setzt keine Caption: die fügst du in der App ein.
- Hinweis: Ob der Inbox-Upload schon in der Sandbox klappt, ist in der Doku nicht eindeutig – wird mit Schritt 11 getestet.
