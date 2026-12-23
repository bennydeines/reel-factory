**Erledigt:** Reel vom 24.12.2026 (`content/2026-12-24-lenkung`). Übrig als eigenes Kurz-Reel: „Warum dreht das Lenkrad von selbst zurück?“ (Nachlauf).

# Vorarbeit: „Auto bauen, Teil 3: Lenkung“ (in Teil 2 versprochen)
Stand 22.12.2026, nur Suchergebnisse gelesen. **Vor dem Text jede Aussage an der Quelle prüfen.**

**Einstieg:** Das Auto aus Teil 2 fährt auf eine Kurve zu und fährt geradeaus weiter. „Dein Auto fährt. Es bremst. Aber lenken kann es nicht.“
Wiederkehrender Gag: dreimal dieselbe Kurve, erst beim dritten Mal klappt sie.

| Problem | Bauteil | Bild | Quelle |
|---|---|---|---|
| Drehen am Lenkrad soll Räder seitlich schwenken | Ritzel + Zahnstange + Spurstangen | Fahrt die Lenksäule hinunter in den Zahneingriff | autobild.de/artikel/lenkgetriebe-symptome-reparatur-kosten-16113557.html |
| Inneres Rad fährt den engeren Kreis, bei gleichem Winkel radiert der Reifen | schräge Spurstangenhebel (Lenktrapez) | Draufsicht: Radachsen als Linien treffen sich in einem Punkt | en.wikipedia.org/wiki/Ackermann_steering_geometry, gunt.de (KI 160) |
| Im Stand viel zu schwer | elektrische Servolenkung: Sensor misst, wie stark du drehst, Motor hilft | Motor an der Zahnstange, Kraftbalken Hand/Motor | volkswagen.at/modelle/technologie/servolenkung, Bosch Aftermarket |

**Überraschung am Schluss:** Lenkrad loslassen, es dreht von selbst zurück (Nachlauf: Seitenkraft greift hinter der Lenkachse an).
**Eigene Rechnung** für unser Auto (Radstand 2,6 m, Spur 1,5 m, Hinterachsmitte auf 5 m Radius): innen 31,5°, außen 24,3°.
**Nicht verwenden:** Lenkübersetzung 14–20:1 (nur eine Quelle); Zahnstangenkraft in kN (keine Zahl gefunden); „exakt“ beim Lenktrapez
(es ist eine Näherung, moderne Autos weichen bewusst ab).
**Neue Baugruppe:** `parts/steering.js` (Lenkrad, Säule, Ritzel, Zahnstange, Spurstangen, Servomotor), dazu lenkbare Vorderräder in `car.js`.
