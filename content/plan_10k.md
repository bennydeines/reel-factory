# Plan: 10.000 Aufrufe im Schnitt bis 15. Januar 2027

Wunsch des Besitzers vom 26.12.2026. **Ziel, kein Versprechen.** Gemessen wird der Schnitt der letzten 10 Reels, jedes mindestens 24 h alt: `python3 pipeline/ziel.py`.

## Ausgangslage (26.12., 10:13 UTC)
Schnitt 614 (mit dem Wasserkocher ab heute Abend rund 900), Median 374, bestes Reel 3.392, 4 Follower. Es fehlt also rund das Elffache.
Fast alle Aufrufe kommen am ersten Tag, danach steht die Zahl. Entscheidend ist, ob die erste Testgruppe dranbleibt.

| Einstieg | Reels | Aufrufe | gesehen |
|---|---|---|---|
| **Rätsel am Alltagsding** („Klack. Woher weiß er das?“) | Wasserkocher, Zapfpistole | 3.392 / 1.618 | 47–49 % |
| **Problemkette** („Auto bauen: Also brauchst du …“) | Teil 1, 2, 3 | 374 / 976 / 1.649 (steigend) | 36–44 % |
| Erklärung („Wie funktioniert …“) | Turbo, Airbag | 591 / 156 | 26–29 % |
| Zahl oder Statistik | Gehirn, Viertakt, Batterie | 349 / 375 / 114 | 12–32 % |
| Behauptung | Notbremse, Wankel | 151 / 134 | 19–36 % |

**Neue Messgröße seit 26.12., 14:42 UTC: Skip-Rate** (Anteil, der gleich weiterwischt, Spalte „weg“ in `ziel.py`):

| | sofort weg | gesehen |
|---|---|---|
| alle Reels über 900 Aufrufe (Wasserkocher 4.382, Lenkung, Zapfpistole, Bremsen) | **31–36 %** | **43–50 %** |
| alle Reels unter 600 (außer Rentier) | 41–73 % | 12–36 % |
| Rentier (erst 4 h alt, 216) | 34 % | 33 % |

Es braucht also **beides**: ein erstes Bild, das hält (weg ≤ 36 %), und eine Mitte, die trägt (gesehen ≥ 43 %). Beim Rentier stimmt der Einstieg, aber die Leute gehen danach.
Diagnose nach 24 h: weg zu hoch → Bild 0 und erster Satz falsch. Gesehen zu niedrig → Antwort kam zu früh oder Mittelteil zu lang.

Zwölf Reels sind wenig, der Abstand ist aber groß (Faktor 5 bis 10) und passt zum Anteil, den die Leute ansehen.

## Regeln ab 28.12. 18 Uhr
1. **Nur noch Rätsel und Problemkette.** Keine Zahl, keine Statistik, keine Behauptung, kein „Wie funktioniert“ als erster Satz. Ein gutes Thema mit falschem Einstieg wird umgebaut.
2. **Einstiegs-Tor vor dem Rendern** (alles ja, sonst nicht rendern): (a) Hat fast jeder den Gegenstand zu Hause oder täglich vor sich? (b) Ist er in Bild 0 groß und sofort erkennbar, mitten in der Bewegung?
   (c) Höchstens 8 Wörter bis zur offenen Frage? (d) Kommt die Antwort erst nach der Hälfte, mit einer falschen Fährte davor? (e) Fällt jedem sofort eine Person ein, der man es schickt?
3. **20–26 s.** Länger nur bei „Auto bauen“ (bis 30 s). Ziel: mindestens 50 % gesehen (bisher nur der Wasserkocher) und höchstens 30 % sofort weg (das hat noch keins geschafft).
4. **Zweitschuss:** Jedes Reel über dem doppelten Median bekommt innerhalb von 3 Tagen einen Nachfolger mit gleichem Aufbau und neuem Gegenstand (`ziel.py` nennt die Kandidaten).
   Der Nachfolger ändert nur **eine** Sache.
5. **Notbremse:** Zwei Reels hintereinander unter 500 → nächstes Reel exakt nach dem Muster des Wasserkochers, keine Experimente.
6. **Grund zum Folgen:** Caption endet mit der nächsten Folge („Morgen: Woher weiß der Toaster …?“), aber nur, wenn sie wirklich eingeplant ist. Kein Betteln um Follower.
7. Wird es knapp: **ein** starkes Reel statt zwei halber. Schwache Reels drücken den Schnitt.

## Zwischenziele
| Datum | Schnitt der letzten 10 | wenn verfehlt |
|---|---|---|
| 31.12. | 2.000 | Problemkette aussetzen, nur noch Rätsel |
| 5.1. | 4.000 und ein Reel über 10.000 | Länge auf 15–18 s, zwei neue Einstiege testen |
| 10.1. | 7.000 | die drei besten Reels neu erzählen (neuer Gegenstand, gleiche Dramaturgie) |
| 15.1. | **10.000** | ehrlich berichten, was fehlt, neuer Plan |

Rechnung dahinter: 10.000 im Schnitt braucht nicht zehn gleich gute Reels. Ein Ausreißer mit 60.000 und neun mit 4.500 reichen. Deshalb viele Versuche mit dem besten Muster und schnelles Nachlegen.

## Themen (Reihenfolge; Radar, Anlass und Zahlen dürfen tauschen)
| Termin | Thema (id) | Einstieg (Entwurf) | Wem schickt man das? | Fakten |
|---|---|---|---|---|
| 28.12. 18:00 | `thermostat` | „Dir ist kalt. Du drehst auf 5. Wird's schneller warm?“ | wer immer auf 5 dreht | Verbraucherzentrale (Stufe 3 ≈ 20 °C, 5 heizt nicht schneller), Jade Hochschule (Fühler dehnt sich aus) |
| 29.12. 12:00 | `feuerzeug` | „Klick. Keine Batterie. Woher kommt der Funke?“ | Raucher, Grillmeister | Entwurf und Belege in `content/ideen/feuerzeug.md` |
| 29.12. 18:00 | `rauchmelder` | „Er hat keine Nase. Wie riecht er Rauch?“ | wer den piependen Melder abmontiert | Baunetz Wissen, HaustechnikDialog, Lehrerfortbildung BW (Streulicht), Carskadon & Herz 2004 (Geruch weckt kaum) |
| 30.12. 12:00 | `toaster` | „Klack. Fertig. Woher weiß der Toaster das?“ | Frühstücksrunde | iFixit, HowStuffWorks, Stiftung Warentest (zweite Runde dunkler) |
| 30.12. 18:00 | `fingerknacken` (Körper) | „Knack. Machst du dir damit die Finger kaputt?“ | wer ständig neben dir knackt | Kawchuk 2015, Unger 1998, deWeber 2011 (PubMed) |
| 31.12. 12:00 | `blinker` (Zweitschuss zum Gurt, Auto) | „Klick, klack. Was klickt da eigentlich beim Blinken?“ | wer nie blinkt | Wikipedia (Fahrtrichtungsanzeiger, Blinkgeber), taz, Volvo Cars, Jalopnik; „oft“, nicht jedes Auto |
| 31.12. 18:00 | `sektloeffel` (Zweitschuss zum Sekt, Mythos) | „Löffel in die Sektflasche. Prickelt er dann morgen noch?“ | wer auf den Löffel schwört | Zare/McGee 1994, Champagnerverband, Liger-Belair 2010/2012 (PubMed) |
| 1.1. 12:00 | `personenwaage` | „Neues Jahr. Ab auf die Waage. Woher weiß sie, was du wiegst?“ | wer Vorsätze hat | Wikipedia (Personenwaage, Dehnungsmessstreifen), PhyDid, Beckhoff, NASA; „viele digitale Waagen“, nie „keine Feder“ sagen |
| 1.1. 18:00 | `waermekissen` | „Klick. Und das Kissen wird heiß. Ohne Strom. Wo kommt die Wärme her?“ | wer immer friert | Sandnes 2008, CrystEngComm 2021/2024 (Kristalle in Rissen), Wikipedia; ältere Erklärungen in der Caption erwähnt |
| 2.1. 12:00 | `abs` (Rätsel statt „Auto bauen, Teil 5“) | „Vollbremsung. Und das Pedal tritt zurück! Warum?“ | wer gerade den Führerschein macht | Wikipedia, HUK, Tesla-Anleitung, Patentanmeldung |
| 2.1. 18:00 | `kassenbon` (vorgezogen, statt `drucker-punkte`) | „Im Kassendrucker ist keine Tinte. Woher kommt dann die Schrift?“ | wer alle Bons sammelt | Wikipedia, UBA, Spektrum, ChemistryViews |
| 3.1. 12:00 | `flugzeugfenster` | „Da ist ein Loch im Flugzeugfenster! Warum saugt es dich nicht raus?“ | wer immer ans Fenster will | Travelbook, The Flying Engineer, Aerocorner, Fortune, Gizmodo, Aero International, IFLScience, Afar; „die meisten Passagierflugzeuge“ |
| 3.1. 18:00 | `kuehlschrank-tuer` (statt Zweitschuss) | „Kühlschrank zu. Milch vergessen. Jetzt klemmt die Tür! Wer hält da fest?“ | wer immer zweimal an den Kühlschrank geht | Electrolux, Whirlpool, GE, Sub-Zero, LG, Naked Scientists, UBA; Dauer je nach Gerät 10 s bis Minuten |
| 4.1. 12:00 | `wasserhahn-sensor` | „Du hältst die Hand hin. Woher weiß er das?“ | wer am Bahnhofsklo vergeblich wedelt | offen (Infrarot) |
| 4.1. 18:00 | `geldschein` | „Der Kopierer streikt. Woher weiß er, dass das Geld ist?“ | | ULD-Bericht 2019, Kuhn 2002. Erkennung nur teils geklärt: nichts behaupten, was geheim ist. **Eigenen Fantasieschein zeigen**, keinen echten |
| 5.1. 12:00 | `fi-schalter` | „Klack. Strom weg. Er hat dir das Leben gerettet.“ | wer den Sicherungskasten verflucht | offen |
| 5.1. 18:00 | Zweitschuss | | | |
| offen | `tank-pfeil` (Auto) | „Links oder rechts? Dein Auto verrät es dir.“ | wer an der Zapfsäule falsch steht | Auto Bild u. a.; **nicht jedes Auto** hat den Pfeil |
| offen | `drucker-punkte` | „Halt dein Blatt unter blaues Licht. Was ist das?“ | wer im Büro druckt | TU Dresden 2018, EFF; „viele Farblaserdrucker“, nicht Tinte, nicht alle Marken |
| ab 6.1. | nach Zahlen aus: `schiebetuer`, `bewegungsmelder`, `stiftkappe-loch`, `schloss-loch`, `jeans-tasche`, `streusalz`, `schnellkochtopf`, `aufzug`, Auto bauen 6 | | | |

**Aussortiert:** schwarze Punkte am Rand der Autoscheibe. Die Quellen widersprechen sich beim Zweck (Zierde oder Wärmeausgleich).
Feuerwerk (27.12.): Die Recherche dazu hat die Sitzung blockiert. Ersetzt durch Feuerzeug, Rauchmelder rückt nach. Keine Themen rund um Feuerwerk, Sprengstoff oder Waffen, auch nicht recherchieren.

## Weitere Reichweite
- **Test-Reels** (nur Nicht-Follower sehen sie, ideal zum Testen von Einstiegen): gehen über die API (`trial_params`), laut mehreren Fachseiten aber erst **ab 200 Followern** bei Business-Konten. Sobald 200 erreicht sind, einbauen.
- **Facebook:** In der Instagram-App (Kontenübersicht) lässt sich „künftige Reels automatisch teilen“ einschalten. Ob das auch für Reels gilt, die über die API kommen, ist nicht belegt: nach dem Einschalten am nächsten Reel prüfen.
  Facebook-Aufrufe zählen nicht zum Ziel, sie werden getrennt genannt.
- **YouTube Shorts:** Hochladen über die API braucht ein Google-Projekt des Besitzers; laut Googles Doku bleiben Videos ungeprüfter Projekte privat (eine Fachseite meldet eine Lockerung vom 2.11.2026, nicht bestätigt).
- **TikTok:** App-Prüfung offen (`docs/TIKTOK.md`).
- Neue Plattformen nur mit Ja des Besitzers.
- **Nicht:** gekaufte Aufrufe, Like-Gruppen, fremde Videos, irreführende Einstiege.
