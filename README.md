# DSA5 Auto Character Creator – Foundry VTT

Ein Erweiterungsmodul für **Das Schwarze Auge 5 (DSA5)** in Foundry Virtual Tabletop.

Das Ziel dieses Projekts ist es, die Erstellung neuer DSA5-Helden zu vereinfachen und teilweise zu automatisieren.

Der Generator soll über einen geführten Fragebogen die wichtigsten Charaktereigenschaften abfragen, beispielsweise:

- Abenteuerpunkte (AP) und Erfahrungsstufe
- Spezies und Kultur
- Charakterart und Profession
- Geweihte Tradition, Kampfstil oder magische Tradition
- Persönliche Wünsche und Charakterkonzept

Auf Grundlage dieser Angaben soll automatisch ein passender Held mit geeigneten Attributen, Talenten, Kampftechniken, Sonderfertigkeiten und Ausrüstung erstellt werden.

Dabei sollen die offiziellen DSA5-Regeln, Voraussetzungen und verfügbaren Abenteuerpunkte berücksichtigt werden.

**Projektstatus:** Aktive Entwicklung. Der Generator befindet sich noch im Aufbau. Funktionen und Regelprüfungen werden schrittweise erweitert.

**Ziel:** Eine möglichst einfache und regelkonforme automatische Heldenerschaffung direkt in Foundry VTT – ohne jeden Charakter von Hand erstellen zu müssen.

<img width="3440" height="1440" alt="grafik" src="https://github.com/user-attachments/assets/588d6477-d157-4263-abe9-d720e748c1e7" />


## Händler generieren · 0.6.1

Den Ordner dsa5-auto-character-generator nach Data/modules/ entpacken, Foundry neu starten und das Modul in der DSA5-Welt aktivieren. Für die Charaktererschaffung werden der DSA5-Charakterbaukasten, die Core-Assistenten und passende Inhalte benötigt.

1. Als Spielleitung im Charakterbaukasten **Händler generieren** anklicken. NSC ist voreingestellt. Ein Spielercharakter ist ebenfalls möglich.
2. Name, Region, Geschäft, Warenset und AP wählen. Spezies, Kultur und Profession überprüfen. Berufe mit Handel werden vorgeschlagen. Andere profane Berufe bleiben wählbar.
3. Quellen und Mengen bestätigen. Fehlende Einträge werden ausgelassen. Mindestens eine verfügbare Ware ist erforderlich. Optional den Standardzugriff auf Eingeschränkt erhöhen. Persönliche Rechte bleiben erhalten.

Die fünf Sortimente umfassen Waffen, Rüstungen, Proviant, Speisen und Waren sowie Reisebedarf. Bei automatischer Auswahl ergänzen einzelne Kombinationen für Mittelreich, Horasreich, Thorwal und Bornland eigene regionale Vorschläge. Diese Beispiele sind keine offiziellen Verfügbarkeitstabellen. Manuell gewählte Sets bleiben unverändert.

Der Generator nutzt für die AP-Berechnung einen neuen Charakter. Für einen NSC übernimmt er die Daten in einen neuen NSC und entfernt den Entwurf. Die Rest-AP bevorzugen Handel, sofern der DSA5-Rechner verfügbar ist. Bei Abbruch vor der letzten Bestätigung entsteht kein Akteur. Bei Fehlern versucht das Modul, Entwürfe und neu eingefügte Waren zu entfernen. Meldungen zur Bereinigung beachten.

Bestehende Welt-NSC und Charaktere lassen sich über **Händler einrichten** im Fenstermenü ergänzen. **Vorheriges Blatt** setzt Blatt und Modus zurück. Waren und bewusst geänderte Zugriffsrechte bleiben erhalten. Vor Spielerfreigabe den Verkauf persönlicher Gegenstände prüfen.

Eigene Warensets in den Moduleinstellungen verwenden deutsche Itemnamen und Mengen. Beispiel

```json
[{"id":"reise","label":"Reisekrämer","items":[["Wolldecke",2],["Dolch",1]]}]
```

Die Suche berücksichtigt Weltitems und sichtbare Kompendien. Gleichnamige Quellen lassen sich vor der Übernahme wählen. Dieselbe vom Generator hinzugefügte UUID wird beim Ergänzen übersprungen.

Die Tests im Repository laufen mit Node.js 24 über `node --test tests/*.mjs`. Sie verwenden simulierte Foundry-Dokumente. Ein Live-Test in der eigenen Testwelt ist weiterhin erforderlich.
