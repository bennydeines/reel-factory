# Qualitätsstandard und ständige Verbesserung

Vorgabe des Besitzers (21.12.2026): *„Die Animation muss krass und detailreich sein. … Ich will, dass du dich stetig selber
verbesserst und nach Verbesserungen suchst. … Ab morgen machst du alles dementsprechend besser (viel besser).“*
Diese Datei gilt für **jedes** Reel ab dem 22.12.2026.

## 0. Look seit 25.12.2026: „Echt“ (gilt vor Abschnitt 1)
Besitzer am 25.12. zu den vier Stilproben: „Ne, lieber einen **realistischeren** Animationsstil, also nicht so krass fake Dinger … Bisher war es nicht so schlecht,
nur **leicht verbessern** bitte und **an den Markt anpassen**, was gefragt ist.“ → Entschieden, nicht wieder fragen.
- **Nicht mehr:** Knete, Papier, Comic, Crashlabor, Testpuppen, Pappe, Holzsockel, Bühnenlicht. `parts/stile.js` bleibt nur als Werkzeugkiste (`round`, `ribbon`, `rect` …).
- **Was gefragt ist** (Recherche 25.12.): Die größten „So funktioniert's“-Kurzvideos zeigen **einen echten Gegenstand**, öffnen ihn (Schnitt, Glasgehäuse, Explosion) und lassen den
  Mechanismus laufen. Aufbau: Alltagsgegenstand, den jeder kennt → hinein → das eine Teil → Auslöser → Wirkung, 18–30 s.
- **Baustein `templates/lehrmittel-3d/parts/echt.js` (`E`)**, Vorbildszene `content/stilproben/gurt_echt.js` mit Teilen aus `parts/gurt.js`:
  - `E.studio(szene, 'yaris'|'werkstatt'|'autoshop', {turn, blur})`: Licht, Spiegelungen und Hintergrund kommen aus **einem echten 360°-Foto** (Poly Haven, CC0). `blur: 0` = Raum
    erkennbar (nur mit scharfem Ausschnitt `assets/hdri/yaris_scharf.js`), `2.2`/`5` = Makro-Unschärfe. `turn` (0–1) dreht den Raum: **immer 4–8 Richtungen als Standbild vergleichen**,
    Licht von der Seite gewinnt fast immer, Licht von vorn wirkt flach.
  - `E.shot(ctx, w, sc, {...})` statt `P.shot`: weiche, farbige Schatten aus 2n echten Lichtrichtungen. `pose` + `shutter: 1/60` = Bewegungsunschärfe, `probe` = Kugel und Chrom spiegeln
    ihre Nachbarn, `bg` = Helligkeit nur des Hintergrunds, `defocus` = Unschärfe nur des Hintergrunds.
  - `E.mat({color, metal, rough, scr, smu, gr, dust})`: jedes Material hat Kratzer, Fingerabdrücke, ungleichen Glanz. Fertig in `E.M`: Zink, Stahl, Chrom, Sinter, POM (Zahnrad-Weiß),
    Gelb, Schwarz, genarbter Kunststoff, Rot. Gewebe: `E.webbing()`. Neue Räume: `python3 -I tools/hdri.py IN.hdr OUT.js NAME --wb 0.9` (Quelle: `api.polyhaven.com`, Dateien von `dl.polyhaven.org`).
  - Untertitel groß und klar: `window.CAP_STYLE = 'klar'` (weiß, Schlüsselwort gelb).
- **Regeln, damit es echt bleibt:** (1) Erstes Bild = der echte Gegenstand in seiner echten Umgebung, sofort erkennbar. (2) Berührungen **rechnen**, nicht schätzen (Kugel liegt auf, Zahn greift).
  (3) Schnittflächen in der Farbe des Materials, matt, kein Signalrot. (4) Eine Farbe führt das Auge (das Teil, um das es geht), der Rest bleibt materialfarben. (5) Keine fremden Marken oder Logos
  scharf im Bild. (6) Keine Fotos echter Menschen verändern. (7) Echte Unordnung: kleine Kratzer, Staub, Etikett, Schrauben, aber nie so stark, dass es nach Muster aussieht.
- Drei Einstellungen Nähe, eine Totale: Der Gegenstand füllt mindestens zwei Drittel der Breite.
- **Echte Gegenstände statt selbst gebauter** (seit 25.12.): `python3 -I tools/ph_model.py covered_car OUT.js` holt ein Poly-Haven-Modell (CC0, ohne Marken) → `E.model('covered_car')`;
  `… asphalt_02 OUT.js --texture` holt eine Oberfläche → `E.surface('asphalt_02', [20, 5])`. Liste: `api.polyhaven.com/assets?t=models` (Möbel, Werkzeug, Lampen, Kerzenhalter, Obst …). Erst dort suchen, dann bauen.
  Räume der ersten Reels neu holen (nicht im Repo, je 8 MB): Hang = `autumn_road`, Weihnachtszimmer = `christmas_photo_studio_01` (Lichterketten-Kreise bei `turn` .58–.66, `defocus: .010`).
- **Feuer, Rauch, Wachs: `parts/kerze.js` (`KZ`)**, Vorbild `content/2026-12-27-kerze/scenes.js`. Rauch = berechnete Strömung (`KZ.smoke`), keine Sprites; Flamme = Streifen an einer Kurve (`KZ.flame`, flackert,
  wird ausgepustet, läuft am Rauch hinunter); Wachs leuchtet von innen (`KZ.fire`); Docht geflochten mit Glut; Streichholz; `KZ.half()` = aufgeschnittene Kerze. `KZ.play(w, {lit0, blow, front, match, smoke}, t)` spielt
  den ganzen Ablauf. Auch brauchbar für Streichholz, Feuerwerk-Zündschnur, Räucherstäbchen, Dampf.
- **Gas, Glas, Flaschen, Lichterketten: `parts/sekt.js` (`SK`)** (26.12.), Vorbild `content/2026-12-27-sekt/scenes.js`. `SK.gas` = Strahl als berechnetes Volumen (Überschall-Stoß, Mach-Scheibe, blau oder weiß), `SK.flute`/
  `SK.bottle` = klares und grünes Glas (klares Glas = schwarze Farbe + additive Mischung, zeigt nur Spiegelungen), `SK.fairy` = Lichterkette mit echten Unschärfekreisen, `SK.crystals`, `SK.ring` (Stoßwelle), `SK.gauge` (Manometer).
  **`SK.tag(material, key, code, uniforms)`** hängt eigenen Shader-Code an jedes Material (Rauschen `n3`, Höhen `bumpH`, Glut über `totalEmissiveRadiance`), pro Material nur einmal aufrufen.
- **Autos, Räder, Schnee: `parts/allrad.js` (`CAR`)** (26.12., nach `sekt.js` laden), Vorbild `content/2026-12-28-auto-allrad/scenes.js`. `CAR.car('hatchback', {snow, hero: 1, ghost})`: echtes Auto ohne Marke, vier drehbare Räder
  (`userData.set({f, r, fl, st, p, hot})`), `ghost: 1` = Glaskarosse (vor dunklem Boden, `bg` ≤ .1). Dazu `CAR.wheel` (Reifen-Scan, Felge, Bremse), `CAR.driveline`, `CAR.clutch`, `CAR.tube` (verdrehbare Welle), `CAR.ecu` (Steuergerät),
  `CAR.snow` (Höhenfeld mit Spurrillen), `CAR.spray` (Klumpen und Pulverschnee), `CAR.flakes`, `CAR.ice`, `CAR.snowman`, `CAR.splat` (Schnee auf der Linse). Mitfahrende Kamera: Auto stehen lassen und den Boden bewegen, sonst verwischt alles.
  Neue Autos: `python3 -I tools/glb_model.py IN.glb OUT.js NAME --body "…"`. Der Autosatz ist **CC BY 4.0: in der Caption nennen** (Text in `LICENSES.md` der Vorlage).
- **Druck-Feuerzeug, außen und aufgeschnitten: `parts/feuerzeug.js` (`FZ`)** (28.12., nach `parts/kerze.js` laden), Vorbild `content/2026-12-29-feuerzeug/scenes.js`. `FZ.pose(t, {down, rel, up, slow})` rechnet aus den Druckzeiten Taste, Hammer, Raste und Aufprall; `slow: 31` streckt nur den Schlag. `cut: 1` = Rückhälfte, `cut: 'vorn'` = Vorderhälfte, die wegfliegt. Dazu `FZ.spark` (gezackter Funke), `FZ.shower` (Funkenregen vom Reibrad), `FZ.jet` (Gas), `FZ.fire`, `FZ.lattice` (Ionengitter, das gestaucht wird), `FZ.disc` (Piezoscheibe mit hüpfenden Körnern). `FZ.crease(geo)` glättet gezogene Rundungen, sonst sieht man Facetten.
- **Rauchmelder, außen, offen und Messkammer, echter Volumenrauch: `parts/rauchmelder.js` (`RM`)** (28.12.), Vorbild `content/2026-12-29-rauchmelder/scenes.js`. `RM.smoke('raum'|'kammer')`: Rauch wird im Shader durchlaufen, in der Kammer trägt er auch den Lichtstrahl. Vor hellen Wänden den Rauch **dunkler** machen (`L: .4–.6`), sonst wird er Nebel; für Nahaufnahmen feinere Schwaden (`f: 2`). `RM.iris()` = Auge mit Pupille, die sich öffnet und schließt.
- **Blick aus der Sicht des Bauteils** (Kamera im „Auge“, runder schwarzer Rand, Blinzeln): vorher dunkel, nachher rot. Erklärt ohne Worte und deckt Denkfehler im Modell auf (die Trennwand war zu kurz, das Auge sah die Lampe direkt).
- **Röntgenbild in Bewegung: `parts/roentgen.js` (`XR`)** (29.12.), Vorbild `content/2026-12-30-fingerknacken/scenes.js`. Echtes Prinzip statt Filter: Jede Fläche zählt die durchstrahlte Dicke, daraus entsteht der Film (`XR.shot(ctx, w, sc, {pose})`).
  `XR.hand({left})` = rechte oder linke Hand mit Haut (`assets/hand.js`, MIT, **in der Caption nennen**), Fingerknochen, Handwurzel, Elle und Speiche; `userData.pose({curl, spread, pull})` beugt und zieht, `userData.joint('middle', 1)` gibt den Ort für Blitz oder Text,
  `userData.gas(finger, i)` = dunkler Gasspalt. `XR.bone`/`XR.blob` für weitere Knochen. Sehr schnell (Sekundenbruchteile je Bild), wirkt sofort echt: **erste Wahl für alles im Körper mit Knochen.** Immer dazuschreiben, dass es kein echtes Röntgenbild ist.
- **Gelenk im Schnitt: `parts/gelenk.js` (`GE`)** (29.12., nach `sekt.js` laden): Schnittfläche als Formel im Shader (Schwammknochen, Knorpel, Kapsel), dahinter echte Tiefe, Flüssigkeit leuchtet von innen. `GE.joint().userData.set({g: Spalt in mm, gas, sw, b: Blase, t})`.
  Muster für jeden Querschnitt durch Gewebe oder Material: eine Ebene, Abstandsformeln, `discard` für Hohlräume. Dunkel halten (`dim: .25`), sonst wird es blass.
- **Toaster, außen und aufgeschnitten: `parts/toaster.js` (`TO`)** (29.12., nach `sekt.js` und `feuerzeug.js` laden), Vorbild `content/2026-12-30-toaster/scenes.js`. `userData.set({c: Schlitten 0–1, I: Glut, led, coil})`; Hebel, Feder, Anker und Brot hängen alle an `c`. `cut: 1` = offen, `cut: 'vorn'` = Vorderhälfte, die wegfliegt.
- **Blinker, Relais, Lautsprecher, Zweig: `parts/blinker.js` (`BL`)** (30.12., nach `sekt.js`, `feuerzeug.js`, `allrad.js` laden), Vorbild `content/2026-12-31-blinker/scenes.js`. `BL.cockpit()` (Lenkrad, Hebel, Tacho mit grünem Pfeil, 1 Einheit = 1 cm, Kamera auf Augenhöhe: z ≈ 60, fov 40), `BL.lampe()`, `BL.relais()` (u: 0 los, 1 angezogen; `BL.stroke` = Schlag mit Prellen), `BL.speaker()` mit hüpfenden Körnern, `BL.zweig()` (`set({b: Biegung, br: s seit dem Bruch, slow})`), `BL.mikro()`, `BL.haufen(300)`.
- **Kühlschrank, Löffel, Blindtest: `parts/loeffel.js` (`LO`)** (30.12., nach `sekt.js` und `feuerzeug.js` laden), Vorbild `content/2026-12-31-sektloeffel/scenes.js`. `LO.fridge().userData.set({door: 0–1, light})` mit Milch, Gläsern, Käse, Eiern, Limetten; `LO.spoon()`, `LO.glass({n, v, m, tau, foam})` = Sektglas mit wählbar vielen Bläschen, CO₂-Molekülen darüber und Beschlag, `LO.gas()`, `LO.tau()` (Tropfen wachsen auf der Flasche), `LO.bag()`, `LO.card()`, `LO.stopper()`.
- **Strick, Handschuh, Socke: `parts/strick.js` (`STR`)** (31.12., nach `sekt.js` laden; Handschuh braucht `assets/hand.js` und `roentgen.js`). `STR.glove({left, color})` = Handmodell als Strickhandschuh, `userData.pose({curl, spread, palm})` wie bei `XR.hand`; `STR.sock()` = Fuß in Norwegersocke (Ferse z = 0, Zehen +z, Sohle y = 0); `STR.wool()` = Strickstoff für alles; `STR.net(formel, box, h)` macht aus einer Abstandsformel ein Netz.
- **Wärmekissen: `parts/waermekissen.js` (`WK`)** (31.12., nach `sekt.js`, `feuerzeug.js`, `strick.js` laden), Vorbild `content/2027-01-01-waermekissen/scenes.js`. `WK.pouch().userData.set({R: Kristallfront in cm, press, snap, jig: Wackeln, jt})`, dazu `WK.disc()`, `WK.crack()` (Riss im Metall), `WK.needles()`, `WK.mol()`, `WK.snow()` (schmilzt), `WK.pot()` (kochendes Wasser mit Platsch), `WK.steam()`, `WK.ir()` (Wärmebild).
- **Personenwaage, Bad, Mond: `parts/waage.js` (`WG`)** (31.12., nach `sekt.js` und `strick.js` laden), Vorbild `content/2027-01-01-personenwaage/scenes.js`. `WG.scale()` mit `userData.show(kg)`, Rückseite zum Abnehmen, Schrauben, vier Füße mit Wägezellen; `WG.cell().userData.set(Biegung)`, `WG.gauge()` (Dehnungsstreifen mit Ladungen), `WG.tiles()` (Badfliesen), `WG.bein({boot})` (Pyjama oder Raumanzug), `WG.moon()`, `WG.earth()`, `WG.seg()` (Sieben-Segment-Zahl).
- **ABS, Pedal, nasse Straße: `parts/abs.js` (`AB`)** (1.1., nach `sekt.js`, `strick.js`, `waage.js`, `allrad.js` laden), Vorbild `content/2027-01-02-abs/scenes.js`. `AB.shoe()` (roter Stoffschuh), `AB.pedals()`, `AB.well()` (Fußraum), `AB.hyd()` (Bremskraftverstärker, Zylinder und Rückförderpumpe aufgeschnitten), `AB.ring()` (Zahnring mit Sensor), `AB.road()` (nasser Asphalt mit Bremsspur), `AB.rain()`, `AB.duck(h)`. In `allrad.js` neu: `CAR.tyreSnow` (0 = Reifen ohne Schnee) und `CAR.spray({soft: 1, water: 1})` (Wasser statt Schnee).
- **Kassendrucker, Bon, Thermopapier: `parts/bon.js` (`BN`)** (1.1., nach `sekt.js`, `strick.js`, `roentgen.js` laden), Vorbild `content/2027-01-02-kassenbon/scenes.js`. `BN.strip()` = biegsamer Bon mit echtem 8-Punkte-Druckbild (`set({head, hot, fade, sm, back})`), `BN.printer()`, `BN.hand()` (rechte Hand mit Haut und rotem Nagel; Handfläche und Nagelseite immer in einem Standbild prüfen), `BN.head()` (Heizpunkte), `BN.layers()` (Papierschnitt), `BN.grains()` (Körner schmelzen und werden schwarz). Raum `cafe` (Poly Haven `comfy_cafe`).
- **Flugzeugfenster, Himmel, Ente: `parts/fenster.js` (`FE`)** (2.1., nach `sekt.js` und `strick.js` laden), Vorbild `content/2027-01-03-flugzeugfenster/scenes.js`. `FE.pane()` (Scheibe mit Loch), `FE.wall()` (Kabinenwand), `FE.frost()` (Eisblume), `FE.fog()` (Atem), `FE.cracks()` + `FE.shards()` (Scheibe reißt und platzt), `FE.air(n)` = Luftkügelchen mit `put(i, x, y, z, r)` und `done()`, `FE.arrows()` = Kraftpfeile, `FE.duck()`. Himmel `himmel` (Poly Haven `kloofendal_48d_partly_cloudy_puresky`). In einer Szene heißt das Feld `w.fl` schon „Blendenflecken“, nicht selbst benutzen.
- **Kühlschrank mit Hauptfigur: `parts/kuehlschrank.js` (`KS`)** (2.1., nach `loeffel.js`, `strick.js`, `bon.js`, `fenster.js` laden), Vorbild `content/2027-01-03-kuehlschrank-tuer/scenes.js`. `KS.fridge()` = ganzer Kühlschrank mit Gemüsefächern und Einkaufszettel, `side.visible = false` schneidet ihn auf; `KS.milk().userData.pose({L, R, look, lid, mouth, oh, brow, sq})` = Milchkarton mit Augen, Mund und Handschuhen; `KS.gauge()` (Druckmesser), `KS.seal()` (Türdichtung mit Magnet im Schnitt), `KS.air(n)` (Kügelchen werden von warm zu kalt).
  **Ein Gegenstand mit Gesicht trägt die Erklärung:** Augen, Mund und zwei Handschuhe reichen, und jede Einstellung hat eine Reaktion. Wände über 9 Einheiten werfen keinen Schatten (`castShadow = false`), sonst schneidet die Schattenkamera Dreiecke hinein.
- **Hintergrund ab 30.12.:** Stadtstraße am Abend (`modern_evening_street`), Herbstwald (`autumn_forest_04`, `--blur 0.8,2.2`: Bäume bleiben erkennbar), dazu `SK.fairy()` als Lichterkette. Der Tisch muss dafür vor den Lichtern enden (Mitte z = 58 bei 180 Kantenlänge).
  `TO.toast()` = Brotscheibe mit Bräunung von 0 (hell) bis 1 (verbrannt), `TO.crumbs`, `TO.plug`/`TO.socket` (Schuko). Raum `kueche` (Poly Haven `kiara_interior`, `--wb 1 --tint 1.10,1.0,0.84`), Modell `wooden_cutting_board` neu holen.
- **Farbe des Hauptdings gegen die Glut wählen:** Der cremefarbene Toaster wirkte grau, türkis gegen goldenes Brot und orange Drähte trägt das ganze Reel.
- **Heizung, Ventil im Schnitt, Wasser, Zimmer mit Fenster, Kochfeld: `parts/heizung.js` (`HZ`)** (27.12.), Vorbild `content/2026-12-28-thermostat/scenes.js`. `HZ.valve({cut, front})` mit `userData.set({d: Stufe, T: Grad, f: Fließweg, t})`:
  Fühler, Stift, Feder und Teller folgen **aus zwei Zahlen** (Stufe, Temperatur), nichts ist von Hand animiert. Dazu `HZ.room` (Wand, Kippfenster, Schnee, Pflanze), `HZ.radiator`, `HZ.hob` + `HZ.pot`.
  **Strömung im Rohr:** Verlauf als Kurve, Wasser läuft an ihr entlang (Fließweg = Integral der Öffnung), Umriss als Formel im Shader (gestochen scharf in jeder Nähe). **Vergleich im geteilten Bild:** beide Hälften aus derselben Uhr rechnen.
  Raum `hotel` (Poly Haven `hotel_room`, `--wb 0.9`; kühler für weiße Dinge: `hotelw`, `--wb 1 --tint 0.90,1,1.16`), Modelle `pot_enamel_01`, `potted_plant_04`, Oberflächen `painted_plaster_wall`, `laminate_floor_02` neu holen (nicht im Repo).
- **Schnitt auf das Wort** (26.12.): `reel.py voice` schreibt über `pipeline/words.py` die genauen Wortzeiten in die Timeline (`timeline.json` → `words`). Einstellungswechsel und Treffer (Einrasten, Aufprall) auf diese Zeiten legen, nicht schätzen.
- **Licht für dunkle Szenen:** `dim: .36` dreht das Raumlicht herunter (Flamme wird zur Hauptlampe), `bg` regelt nur den Hintergrund, `gap: .35` hält feinen Rauch vor fernem Hintergrund scharf,
  `lightTurn: .42` holt Licht von der Kameraseite, wenn Dinge ohne Flamme zu dunkel sind. Heller Bokeh-Hintergrund frisst Rauch und Flamme: dort `bg` ≤ .4.
- **Großer Titel:** `E.title(ctx, ['Kerze anzünden,', '*ohne* den Docht', 'zu berühren'], {y: 300})`, oben, solange der Hook läuft; Motiv in die untere Hälfte. Danach Untertitel bei y 1470; Hauptteil nie dahinter.
- Themen, zu denen kein passender Raum da ist (Körper, Tiere, Weltall): gleiches Verfahren mit neutralem Raum, **reale Vorbilder** ansehen, keine Modelle aus Pappe oder Holz.

## 1. Bisheriger Look (24.12.2026): „Lehrmittelsammlung“
Grund: Rückmeldung am 23.12., die Videos sähen „ein bisschen zu KI-mäßig“ aus. Typisch KI wirken: Neonleuchten auf Schwarz, Glas und Hochglanz,
Partikel überall, perfekte Glätte, Dauerschweben der Kamera. Deshalb das Gegenteil: **bemalte Schulmodelle auf einem echten Holztisch vor
einer Kreidetafel, im Fensterlicht, mit 24 Bildern pro Sekunde** (`--fps 12` gibt ruhigen Stop-Motion-Takt). Vorlage `templates/lehrmittel-3d` (`reel.py new` nimmt sie automatisch).

- `photo.js` (`P`) „fotografiert“: jedes Bild ist der Mittelwert aus 16 Belichtungen mit versetzter Sonne, Linse und Himmel. Das gibt weiche
  Schatten, echte Tiefenschärfe und Filmkorn, kein Bloom. Texte sind Papierstreifen (`P.label`), Fähnchen (`LM.flag`) oder Kreide (`B.chalk`).
- `parts/lehrmittel.js` (`LM`): Raum mit Tisch, Tafel, Kreideablage (`LM.room`), Gehirnmodell (echte Anatomie, HuBMAP CC BY 4.0, **in der Caption
  nennen**), Küchenwaage, Zucker, Fähnchen; `LM.rest` legt Modelle ohne Schweben ab. `parts/alltag.js` (`B`): Würfel mit Körnern, Sofa, Messgerät mit
  Zeiger, Kabel, Schlafmütze, Plätzchen mit Bissen (`B.biscuit('star', {bites})`), Teller, Krümel, Kreidezeichnungen, die sich selbst schreiben.
- `parts/figur.js` (`LM`): Holzgliederpuppe mit offenem Kopf und kleinem Gehirn (`LM.puppet()`, Posen `stand/star/lounge/think`, `LM.mixPose`), Laufrad, Schweißband,
  Lineal-Wippe, Gehirn in Einzelteilen (`LM.explode(gehirn, 0…1)`).
- `parts/kocher.js` (`LM`): Wasserkocher als aufgeschnittenes Werkstattmodell (Schnittflächen rot), kochendes Wasser mit Blasen, **Dampf aus Watte** (`LM.cotton`),
  Bimetall-Scheibe, Metallstäbe, die sich biegen (`LM.bar`), Spiritusbrenner, Thermometer, Becher, Bergrelief aus echten Höhendaten (`LM.relief`, `assets/relief.js`).
- `parts/tier.js` (`LM`): **Fell aus einzelnen Haaren auf jedem Modell** (`LM.fur(geo, {n, len, col, comb})`), Rentier mit drehbarem Kopf und leuchtenden Augen
  (`assets/tier.js`, Modell von redkaratz, CC BY 4.0, **in der Caption nennen**), Katze, Flaschenbürsten-Tannen, Schnee- und Wiesenhügel, Schneefall mit echter
  Bewegungsunschärfe (`shutter` + `pose` in `shot`), aufgeschnittenes Auge, Faserbündel, Lichthof (`LM.halo`), Taschenlampe (`LM.spot`). Nacht = `NIGHT` in
  `content/2026-12-26-rentier/scenes.js`.
- `parts/regie.js` (`RG`): Schnitt, Kamera, Gewicht, Tafelkoordinaten für alle Reels: `const { mk, at, look, orb, mix, shot, room, when, drift, … } = RG;` (nicht mehr je Reel neu schreiben).
- **Fertige 3D-Modelle:** Objaverse auf Hugging Face (`allenai/objaverse`, Lizenz je Modell in den Metadaten; nur CC0 oder CC BY). `tools/prep_mesh.py` zerlegt,
  verkleinert und schattiert sie. Organisches (Tiere, Körperteile) immer so, nie aus Kugeln zusammenbauen.
- **Echte Geräusche suchen:** `python3 pipeline/find_sfx.py kettle boil` (Freesound-Clips mit einzeln geprüfter CC0-Lizenz), schneiden, Hochpass, `assets/sfx` + `LICENSES.md`.
  Den Leitton des Reels zuerst suchen (Wasserkocher: das echte Klacken eines echten Schalters).
- Dinge, die fallen, rechnet Rapier vorher aus (`tools/sim_fall.mjs` → `anim/sim.js`), nicht schätzen.
- `window.SCENE_EVENTS()` listet alle Momente, die ein Geräusch machen; `sfx/make_sfx.py` liest sie (Beispiel: `content/2026-12-24-gehirn-zucker/`).
- `when(sc, 'Wort', ersatz)` löst Bewegungen genau beim gesprochenen Wort aus.

**Tempo-Regel (Rückmeldung des Besitzers am 23.12.: „da passiert zu wenig visuell, dann bleibt man nicht dran“):** alle 1–1,5 s eine neue Einstellung
(26 s = rund 18), nie zweimal derselbe Bildausschnitt hintereinander (weit → Makro → von oben → Schwenk); die Kamera bewegt sich in jeder Einstellung;
in jeder Einstellung **passiert** etwas (fällt, klappt auf, kippt, wird gegessen), nicht nur ein Standbild mit Schwenk; Einschläge lassen die Kamera
kurz wackeln und haben ein Geräusch; das erste Bild ist mitten in der Bewegung. Helfer in `anim/scenes.js`: `at(lt, [[zeit, bild], …])` schneidet,
`look(…, {hits})` wackelt, `spring`, `out`, `inn`, `io` geben Gewicht.
**Pflichtprüfung vor dem vollen Render:** `python3 pipeline/motion.py prev/video_noaudio.mp4 --sheet prev/blatt.jpg` auf die Bewegungsvorschau. Es darf keine
„quiet“-Stelle melden, im Schnitt höchstens 1,6 s pro Einstellung. Vergleich: Fassung 1 hatte 11 Einstellungen und 4 Stillstände, Fassung 2 hat 17 und keinen.

**Quellenangaben, die in die Caption müssen (vor dem Hochladen abgleichen, was im Bild ist):** Gehirn, auch im offenen Puppenkopf → „HuBMAP CCF 3D Reference Object
Library / Allen Institute, CC BY 4.0, bearbeitet“; Rentier → „Advent 2 : reindeer“ von redkaratz, Sketchfab, CC BY 4.0, bearbeitet; Zugspitze → „Mapzen Terrain Tiles; EU-DEM mit
Copernicus-Daten, finanziert von der EU; © offene Daten Österreichs, DGM; SRTM/USGS“.
**Gebürstetes Metall** kann die Linienprüfung auslösen (feine waagerechte Maserung). Erst ansehen; ist es nur Maserung, die betroffenen Einzelbilder glätten, nicht das ganze Video.

**Regeln für diesen Look:** ein Hauptgegenstand pro Bild; nichts schwebt ohne Grund; harte Schnitte; ein kleiner Witz pro
Reel, der etwas erklärt (Gehirn auf dem Sofa = Ruheverbrauch); Untertitel nie über den Schnitt; Schrift nie über der Sache, um die es geht.
Zeichnungen auf der Tafel sind unscharf im Hintergrund: höchstens zwei kurze Zeilen, groß.

**Dunkles Rechteck auf der Tafel:** Der Schatten wird nur im beleuchteten Bereich (`box`) berechnet. Ist mehr Tafel im Bild als dieser Bereich, erscheint sein Rand als kantiger dunkler Fleck. Dann `room({ by: 1.0, flat: 1 }, …)` nehmen: Tafel und Wand bekommen keinen Schatten. In der Vorschau mit wenigen Belichtungen fällt der Fleck kaum auf; nach dem Render ein Einzelbild je Einstellung in voller Größe ansehen.
Zeit: Standbilder 4–9 s pro Bild (halbe Größe, `--n 6`), Bewegungsvorschau `--preview --n 2` ~10 min, 26 s Reel in voller Größe = 634 Bilder
mit `--n 10` = rund 70 min. Während des Renders keine Stimme erzeugen.

## 1b. Zweiter Look: dunkles 3D-Studio (`--style studio`)
Nur noch für aufgeschnittene Maschinen (Motor, Getriebe). Vorlage `templates/explainer-3d` (three.js 0.188 im Headless-Chromium, Mesa-Softwaretreiber, alles kostenlos, MIT).
2D (`--flat`) nur noch für Dinge, die in 3D nicht besser werden (Karten, Diagramme),
gern gemischt: Alles aus `lib.js` lässt sich über das 3D-Bild zeichnen.

- Bausteine: `kit3d.js` (Materialien, Licht, Schnitte per `K.csg`, Kamerafahrten, Partikel, Tiefenschärfe, Bewegungsunschärfe),
  fertige Baugruppen in `parts/`:
  - `engine.js`: Vierzylinder, auch als Schnitt durch einen Zylinder.
  - `drivetrain.js`: Kupplung (zerlegbar, trennbar), Fünfganggetriebe mit echten Zähnezahlen, Differenzial (Seiten drehen
    verschieden schnell), Kardanwelle, Räder, Rahmen mit Federn, Glaskarosserie („Röntgenauto“), Ampel. Maße in `Drive.CAR`.
  - `car.js`: das ganze Röntgenauto als fertige Bühne (`Auto.shoot(ctx, t, kamera, zustand)`): fahren, bremsen (Nicken), Kurve,
    Ampel, Hütchen, Regen, Gischt, zerlegen und zusammensetzen. `Auto.opt = {brakes: 1}` baut die Bremsen ein.
  - `brake.js`: belüftete Bremsscheibe mit Kühlkanälen, Festsattel (auch im Schnitt), Beläge, Kolben, ABS-Ring mit Sensor, Glühfarbe
    nach Temperatur; dazu Bremskraftverstärker, Hauptzylinder, Pedal und Schuh.
  - `nozzle.js`: Zapfpistole im Schnitt mit Tank, Venturi, Fühlerrohr, Membran, Kugelsperre, Ventil; `Nozzle.half()` macht aus jeder
    Linie ein aufgeschnittenes Rohr, `hatch()` eine technische Schraffur auf Schnittflächen.
  - `steering.js` (`Steer`): Zahnstangenlenkung mit Lenkrad, Säule, Ritzel, Spurstangen, Lenktrapez und Servomotor. Beide Radwinkel
    kommen aus der echten Hebelgeometrie (`Steer.solve`). Im Röntgenauto mit `Auto.opt.steer`, dazu `dash` (Cockpit).
  - `track.js` (`Track`): Nachtstraße mit Linkskurve, Richtungstafeln und Aufprall (`Auto.opt.track`).
  - `wankel.js` (`Wankel`): Kreiskolbenmotor mit exakter Gehäusekurve (Epitrochoide), Verzahnung 3:2, Dichtleisten, drei Kammern mit
    Gas und Feuer, Ein- und Auslass. `Wankel.build().pose({th, ex, hl, oil, …})`, `phase(k)` sagt, was Kammer k gerade tut.
  - `overlay.js` (`OV`): Titel, Beschriftungen, Stempel, große Zahlen, Balken, Folgen- und Senden-Knopf.
  **Jede neue Baugruppe kommt nach `parts/`** (und als Script-Tag in `index.html`), damit die Sammlung wächst.
- Volle Beispiele: `content/2026-12-22-viertakt/` (eine Baugruppe im Detail) und `content/2026-12-22-auto-bauen/` (ganzes Auto,
  das zerlegt wird und sich zusammensetzt: Funktion `car()`/`poseCar()` übernehmen, statt das Auto neu zu bauen).

### Checkliste vor dem Vollrender (an Standbildern in voller Größe prüfen)
- [ ] **Bild 0** ist schon der stärkste Moment: Bewegung, Licht, Titel fertig, nichts baut sich erst auf.
- [ ] **Echte Mechanik:** Bewegungen aus der richtigen Formel (Kurbeltrieb, Übersetzung, Ventilhub), nicht „ungefähr“.
- [ ] **Detail:** Schrauben, Fasen, Dichtungen, Rippen, Kabel, Gussstruktur. Jede Großaufnahme hält stand, keine nackten Grundkörper.
- [ ] **Einblick:** Schnitt, Glas oder Fahrt ins Innere. Etwas zeigen, das man sonst nie sieht.
- [ ] **Licht:** Hauptlicht, Kantenlicht, Spiegelungen, Kontaktschatten; Leuchten nur an heißen Stellen (Bloom höchstens 0,2).
- [ ] **Neue Ansicht alle 2–4 s** (Totale → Detail → Schnitt), Kamera steht nie ganz still, Schnitt auf Wort oder Geräusch.
- [ ] **Stoffe sichtbar:** Luft, Kraftstoff, Rauch, Öl, Strom als Partikel oder Strömung.
- [ ] **Eine laufende Größe** (Zähler, Temperatur, Druck, Tempo) als offene Schleife, die erst am Ende aufgeht.
- [ ] **Text:** höchstens 1 Titel + 1 Beschriftung gleichzeitig, lesbar auf hellem Metall (dunkles Band), Schutzzone y 230–1440, x 60–850.
- [ ] **Ton passt zum Bild:** Treffer aus denselben Formeln wie die Animation, 1 Geräusch pro Ereignis, kurze Stille vor dem größten
      Moment, kein Dauerton. **Echte Aufnahmen** aus `assets/sfx` (`sample("hit-deep-1")`, `sample("bite-2")` …), geschichtet, links/rechts verteilt
      (`pan`, `pan_to`), Reihen steigen in der Tonhöhe (Würfelwand, Schlucken). `m.glue()` höchstens 3 dB: mehr klingt billig (gemessen 23.12.).
- [ ] **Nicht laut, nicht überladen** (Besitzer am 24.12.: „Sounds nicht so laut, sonst ist eine Reizüberflutung“): `mux` senkt Geräusche und Musik automatisch, bis
      das lauteste Geräusch 12 dB, der Großteil 16 dB und die Musik 10 dB unter der Stimme liegt (`pipeline/levels.py`, Werte stehen in der Ausgabe). Dazu weniger Ereignisse:
      höchstens ein Luftgeräusch (Wischen, Zischen) pro 2,5 s, höchstens ein Treffer pro Einstellung, jedes Reel hat **ein** Leitgeräusch, der Rest ist leise oder fehlt.
- [ ] **Musik:** echtes Stück aus `assets/music`, nie berechnet. Schnitte und Takteins fallen zusammen, und die Musik **macht an der Wendung etwas**
      (Plattenstopp vor der Pointe, dumpf in der Nacht, voller Einsatz beim Finale). Muster: `content/2026-12-24-gehirn-zucker/make_sfx.py`.
- [ ] **Loop:** letztes Bild = erstes Bild.
- [ ] **Vergleich:** Sieht es besser aus als das vorige Reel? Wenn nicht, wo ist die eine Szene, die es besser macht?

### Zeit- und Rechenplan (4 Kerne, 2 Render-Prozesse)
- Standbild ~1 s pro Bild, Vollrender 30 s Video ~25 min. Bewegungsunschärfe `mb: 4` kostet das Vierfache, also nur bei schnellen
  Fahrten. Zuerst Standbilder, bei schwierigen Bewegungen eine
  Vorschau in halber Größe (`cd WORK/anim && node render.mjs --timeline timeline.json --preview --from S4 --to S4 --out /tmp/x.mp4`),
  erst danach den Vollrender im Hintergrund.
- Standbilder laufen mit zwei Browsern gleichzeitig: `reel.py stills WORK --fast --times 0,2.5,4.5,…` (halbe Größe, 10 Bilder in ~15 s).
  Immer 10 bis 12 Zeitpunkte pro Runde, auch die Übergänge und das letzte Bild.
- Dünne Linie im Bild (1 Pixel, quer): Der Browser fasst Textbefehle zusammen; ein großer Titel mit Schatten plus weiterer Text ergibt
  manchmal eine Störlinie. `OV.head()` beendet den Stapel jetzt selbst (`OV.flush`). `reel.py verify` sucht solche Linien
  (`pipeline/check_lines.py`), `--fix` repariert ein fertiges Video ohne neuen Render (danach neu mischen).
  Der Detektor meldet nur Zeilen, deren Nachbarn ruhig sind; ab Stärke 4 ist es fast sicher eine Störlinie, darunter ansehen.
- Eine zweite Ursache für die Querlinie: große gezeichnete Formen mit `shadowBlur` (dicke Kreuze, Stempelrahmen). Leuchten dort aus mehreren
  breiten, durchsichtigen Strichen aufbauen statt mit Schatten (so macht es `OV.stamp` seit 23.12.).
- Partikel bekommen durch die Bewegungsunschärfe auch Zeiten knapp unter 0. Bruchteile deshalb mit `((x % 1) + 1) % 1` rechnen.
- Beschriftungslinien: `OV.call` braucht `{lx, ly, side, elbow}`. Mit `x`/`y` erscheint nur ein Punkt.
- Schnelle Drehung mit Löchern oder Schlitzen flimmert (Stroboskop-Effekt): langsamer drehen oder die Löcher ausblenden (`fast: 1`).
- Regen und Funken entlang ihrer Flugrichtung ausrichten, sonst macht die Bewegungsunschärfe drei Striche daraus.
- Licht auf dem Boden: Steht die Kamera gegenüber einem Kantenlicht, spiegelt es sich grell. Dann `rimB`, `rimBI`, `floorRough` in
  `K.stage` setzen.
- Zwei Reels nacheinander rendern, nicht gleichzeitig. Während des Renders Ton, Caption und Texte machen, keine Standbilder:
  Am 22.12. dauerte „Bremsen“ (32 s) mit Standbildern nebenher 45 min, „Zapfpistole“ (22 s) allein 18 min. Mit `WORKERS=3`.
  Am 23.12.: „Lenkung“ (31 s, Nachtstraße, viele Partikel) 56 min, anfangs mit Standbildern nebenher; „Wankelmotor“ (22 s) allein 32 min.
- Nacheinander starten: im zweiten Auftrag auf die Prozessnummer des ersten warten (`while kill -0 PID`), nicht auf einen Namen.
- Ohne Mesa-Pakete nimmt das Skript SwiftShader: gleiches Bild, ungefähr doppelte Zeit.

## 2. Tägliche Verbesserungsrunde (15 min, vor der Themenwahl)
1. **Zahlen ansehen:** `content/instagram/insights.json`: Ø Wiedergabe in % der Länge, Weiterleitungen, Reichweite je Reel. 3D gegen 2D.
2. **Eine Schwachstelle benennen** (z. B. „Zuschauer springen bei 9 s ab“, „Ton dünn“, „Hintergrund leer“).
3. **Eine Sache neu lernen oder einbauen:** Technik, Skill, Bibliothek, Effekt oder Schnittidee aus der Liste unten oder frisch gesucht
   (GitHub, Fachartikel). Skills und Pakete erst ganz lesen, Lizenz prüfen, nichts Kostenpflichtiges ohne Frage.
4. **Im Reel des Tages anwenden** und in `content/learnings.md` festhalten: was, warum, Ergebnis nach 2–3 Tagen.
   Was nichts bringt, fliegt wieder raus. Pro Reel höchstens zwei Dinge ändern, sonst weiß man nicht, was gewirkt hat.

### Ideenliste (oben = als Nächstes)
- [ ] Baugruppen: **Turbolader**, **Allrad** (beide stehen als Vorschlag im Schluss von „Auto bauen, Teil 3“), E-Motor, Akku, Stoßdämpfer.
- [x] Lenkung mit echter Hebelgeometrie, Nachtstraße mit Aufprall, Wankelmotor (23.12., `steering.js`, `track.js`, `wankel.js`).
- [x] Bremse mit Hydraulik, Kühlkanälen, ABS (22.12., `brake.js`); Zapfpistole (22.12., `nozzle.js`).
- [x] Ganzes Auto als Glaskörper („Röntgenblick“) mit Baugruppen an der richtigen Stelle (22.12., `drivetrain.js`).
- [x] Explosionszeichnung als Einstieg und nahtlose Schleife (22.12., `auto-bauen`). Ergebnis nach 2–3 Tagen eintragen.
- [x] Echte 3D-Modelle aus freiem Katalog, Fell, Watte-Dampf, Schneesturm, Nachtlicht, Höhendaten (24.12., `kocher.js`, `tier.js`).
- [ ] Tier läuft wirklich (Beine mit Gelenken); Wasseroberfläche, in die etwas eintaucht (Spritzer als Körper).
- [ ] Vergleich nebeneinander (mit/ohne Bauteil), z. B. mit und ohne ABS.
- [x] Flüssigkeit im Schnitt: Strahl, Oberfläche mit Wellen, Blasen, Überlaufen (22.12., `nozzle.js`).
- [ ] Verformung (Reifen auf nasser Straße, Öl zwischen Lagerflächen).
- [x] Echte Musik statt synthetischem Beat (23.12., `assets/music`, `pipeline/music.py`), echte Geräusche (45 Aufnahmen), Stereo.
- [ ] Titelbild als Einzelbild in höherer Qualität (mehr Abtastungen, Tiefenschärfe).

## 3. Geprüfte Skills und Quellen (21.12.2026)
| Quelle | Lizenz | Wofür | Stand |
|---|---|---|---|
| [three.js](https://github.com/mrdoob/three.js), [three-bvh-csg](https://github.com/gkjohnson/three-bvh-csg) | MIT | 3D-Bild und echte Schnitte | **eingebaut** |
| [claude-animation-skills](https://github.com/artemnovitckii/claude-animation-skills) | MIT | Aufbau „reine Funktion der Zeit“, Schnittregeln | Regeln übernommen |
| [ai-3d-animator-skill](https://github.com/matinsizen/ai-3d-animator-skill) | MIT | Kamera- und Lichtregeln | Regeln übernommen |
| [agent-video-editor](https://github.com/kmilo93sd/agent-video-editor) | MIT, Audio CC0 | Schnitt- und Tonregeln, Effekte | 34 Effekte in `assets/sfx` |
| [wish-motion/skills](https://github.com/wish-motion/skills) `real-music` | MIT, Klänge CC0 | Musik mit echten Instrumenten | vorgemerkt |
| [viral-video-decomposer](https://github.com/sharon-laicc/viral-video-decomposer) | MIT | Analyseraster für Referenzvideos | Raster gelesen |
| [awesome-claude-video-skills](https://github.com/zhuyansen/awesome-claude-video-skills) | CC0 | Liste mit über 700 geprüften Video-Skills | Suchquelle |
| [papercut-explainer](https://github.com/0xs4n4tg/papercut-explainer) | MIT | Papier-Look für Hochkant-Reels, Einstiegs-Raster SAGEN/LESEN/SEHEN/PASST, höchstens ein Luftgeräusch pro 2,5 s | 24.12.: gelesen, Regeln übernommen, Code nicht benutzt |
| Blender 5.3 (`bpy`) | GPL | Einzelbilder in Studioqualität | getestet: 7–46 s pro Bild, zu langsam für Videos |

KI-Videogeneratoren (Kling, Runway, Veo …) kosten Guthaben und erfinden Technikdetails. Für Erklärvideos deshalb nicht im Einsatz.
