# secrets/

`tiktok_token.enc` wird nur von den GitHub-Workflows geschrieben: der TikTok-Zugang (Access- und Refresh-Token),
AES-256-verschlüsselt mit dem Repository-Secret `TIKTOK_TOKEN_KEY`. Ohne dieses Secret ist die Datei nutzlos.
Zugang widerrufen: TikTok-App → Einstellungen → Sicherheit → Apps verwalten → Reel Factory entfernen.
