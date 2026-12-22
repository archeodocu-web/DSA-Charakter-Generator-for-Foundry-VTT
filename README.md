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


## Händler generieren

Als Spielleitung im Charaktergenerator „Händler generieren“ wählen. Name,
Region, Händlerart, Warenset und AP-Budget eingeben. Anschließend Spezies,
Kultur und Profession aus den geladenen DSA5-Daten prüfen. Der Generator legt
einen neuen Charakter an und verwendet die DSA5-Core-Wizards für die
Charaktererschaffung. Bestehende Charaktere bleiben erhalten.

Die Region priorisiert Kulturvorschläge und Warenquellen mit passenden
Texttreffern. Die Zuordnung ist eine Suchhilfe. Voraussetzungen und regionale
Herkunft bitte prüfen. Händlerprofessionen werden anhand ihrer Namen
vorgeschlagen. Fehlt ein passender Eintrag, müssen die entsprechenden
DSA5-Inhalte installiert und freigegeben sein.

Nach der Erstellung Warenquellen und Mengen bestätigen. Bei Abbruch bleibt
der neue Charakter erhalten. Das Händlermodus- und Waren-Setup kann später
über „Händler einrichten“ im Fenstermenü des Charakterbogens erfolgen.

Eigene Warensets lassen sich in den Modul-Einstellungen als JSON-Liste
hinterlegen, beispielsweise

```json
[
  {
    "id": "mittelreich-reise",
    "label": "Mittelreich · Reisebedarf",
    "items": [["Wasserschlauch", 4], ["Wolldecke", 3]]
  }
]
```

Die Namen dienen zur Suche in Weltitems und sichtbaren Item-Kompendien.
Bei mehreren Treffern kann die Quelle ausgewählt werden. Die drei
Startsets bleiben verfügbar. Eigene IDs können Startsets überschreiben.

Der Fenstermenüpunkt „Händler einrichten“ arbeitet mit einem vorhandenen
Charakter. Er setzt das DSA5-Händlerblatt und ergänzt Waren. Über
„Vorheriges Blatt“ kann der frühere Modus wiederhergestellt werden.
Ergänzte Waren bleiben erhalten. Spielerrechte werden nicht geändert.

Lokale Tests mit Node.js 24

```sh
node --test tests/*.mjs
```

Die Tests simulieren Foundry-Dokumente. Ein Live-Test in Foundry steht aus.
Das Manifest lädt `scripts/main.js` und `styles/main.css`. Die Verzeichnisse
`js/` und `src/` enthalten bisher Adventure-Packager-Code.
