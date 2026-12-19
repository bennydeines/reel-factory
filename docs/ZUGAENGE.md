# Zugänge

| Dienst | Host | Status | Hinweis |
|---|---|---|---|
| ElevenLabs | api.elevenlabs.io | eingerichtet (Gratis) | Header `xi-api-key`. Gratis: nur Standardstimmen per API, keine kommerzielle Nutzung, Nennung nötig. Deutsche Bibliotheksstimmen (Otto, Lea, …) erst ab Starter. |
| Google Gemini (Stimme, Bilder) | generativelanguage.googleapis.com | eingerichtet (Gratis) | Secret mit eigenem Header `x-goog-api-key` (nur so geht die native API; Bearer nur am OpenAI-kompatiblen Endpunkt). Gratis-Limit für `gemini-3.8-flash-tts`: **10 Anfragen pro Tag** – reicht für 2 Videos, aber kein großes Durchprobieren. |
| TikTok Content Posting API | open.tiktokapis.com | offen | Ohne Audit nur private Posts, max. 5 Nutzer/24 h. |

Schlüssel liegen nur als Netzwerk-Secrets der Cloud-Umgebung „Reels (ElevenLabs)“, nie im Repo.
