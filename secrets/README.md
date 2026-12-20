# secrets/

`tiktok_token.enc` wird nur von den GitHub-Workflows geschrieben: der TikTok-Zugang (Access- und Refresh-Token),
AES-256-verschlüsselt mit dem Repository-Secret `TIKTOK_TOKEN_KEY`. Ohne dieses Secret ist die Datei nutzlos.
Zugang widerrufen: TikTok-App → Einstellungen → Sicherheit → Apps verwalten → Reel Factory entfernen.

## Instagram
- `ig_token.enc`: erneuerter Instagram-Zugang, verschlüsselt (AES-256-CBC, PBKDF2 200 000 Runden),
  Schlüssel = GitHub-Secret `IG_ACCESS_TOKEN`. Wird vom Workflow „Instagram Reel“ geschrieben.
- `ig_token.refreshed`: Unix-Zeit der letzten Erneuerung (kein Geheimnis).
