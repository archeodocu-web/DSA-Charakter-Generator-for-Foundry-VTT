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


## Händler einrichten

Als Spielleitung im Charaktergenerator „Händler einrichten“ wählen.
Der Eintrag steht auch im Fenstermenü eines DSA5-Charakterbogens zur
Verfügung. Die vorhandenen Charakterwerte bleiben erhalten.

Ein Warenset auswählen und die gefundenen Quellen sowie Mengen prüfen.
Die Suche nutzt Weltitems und sichtbare Item-Kompendien der geladenen
Module. Sie vergleicht die Namen der Vorlage mit den Einträgen. Bei mehreren
Treffern die gewünschte Quelle auswählen. Einträge ohne Auswahl werden
ausgelassen. Bereits aus demselben Set ergänzte Items bleiben unverändert.

Der Generator setzt das DSA5-Charakterhändlerblatt und den Händlermodus.
Über denselben Menüpunkt kann „Vorheriges Blatt“ den vorherigen Modus
wiederherstellen. Ergänzte Waren bleiben im Charakter. Spielerrechte werden
nicht geändert. Für Spielerzugriff die Foundry-Berechtigungen prüfen.

Die drei Startsets stehen in `scripts/merchant.js`. Die Namen sind
Suchbegriffe und hängen von den installierten DSA5-Inhalten ab.
Die Integration wurde mit simulierten Foundry-Dokumenten geprüft.
Ein Test in einer laufenden Foundry-Welt steht aus.

Lokale Tests mit Node.js 24

```sh
node --test tests/*.mjs
```

Der Manifest-Eintrag lädt `scripts/main.js` und `styles/main.css`.
Die Dateien unter `js/` und `src/` enthalten im bisherigen Repository
Adventure-Packager-Code und sind nicht der Charaktergenerator.
