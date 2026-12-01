DSA5 – Automatische Heldenerschaffung
Version 0.4.3

DIESE VERSION ENTHÄLT EINEN EINZELNEN FRAGEBOGEN IN EINEM FENSTER.
Der Fragebogen ist eine Foundry-ApplicationV2. Die Schaltflächen „Weiter“, „Zurück“ und
„Held generieren“ sind native ApplicationV2-Aktionen (data-action). Das Fenster bleibt
beim Seitenwechsel geöffnet; es werden keine separaten Dialogfenster nacheinander geöffnet.

FUNKTIONEN
- Zwei Einstiege im DSA5-Core-Heldenerschaffungsbereich:
  „Held automatisch generieren“ und „Fragebogen ausfüllen“.
- Ein dreiseitiger Fragebogen in einem Fenster mit funktionierenden Weiter-/Zurück-Aktionen.
- Grunddaten: Abenteuerpunkte, Spezies, Kultur und Charakterart.
- Geweihte: Auswahl der Gottheit (u. a. Praios, Rondra, Efferd, Peraine, Kor, Swafnir).
- Kämpfer: konkrete Richtung (u. a. Elenviner Krieger, Gardist, Ritter, Söldner,
  Gladiator, Schwertgeselle) und Kampfstil.
- Magische Tradition: u. a. Gildenmagier, Kristallomant, Hexe, Druide, Elf, Geode.
- Magier: zusätzliche Auswahl für Weiße, Graue oder Schwarze Gilde bzw. ohne Gilde.
- Profane Berufe: Auswahl für Jäger, Händler, Handwerker und weitere Berufe.
- Persönliche Vorgaben: Name, Beschreibung und Gewichtung des Zufalls.
- Vor dem Ersetzen des aktuellen Actors wird eine ausdrückliche Bestätigung verlangt.
- Spezies und Kulturen werden aus der DSA5-Itembibliothek geladen; falls sie nicht
  verfügbar ist, wird als Fallback in den Item-Kompendien gesucht.

INSTALLATION
1. Foundry vollständig schließen.
2. Den Ordner „dsa5-auto-character-generator“ im Foundry-Verzeichnis Data/modules sichern
   und anschließend ersetzen.
3. Dieses ZIP entpacken. Im ZIP liegt ein Ordner „dsa5-auto-character-generator“.
4. Den Ordner in Data/modules/ ablegen. Die Datei module.json muss direkt darin liegen.
5. Foundry starten und sicherstellen, dass das Modul aktiviert ist.
6. In der Browser-Konsole (F12) muss beim Start stehen:
   „dsa5-auto-character-generator | 0.4.3 bereit …“

WICHTIG ZUR GENERIERUNG
Die Fragen und Filter geben die Auswahl an die vorhandenen DSA5-Archetypen aus den
aktivierten Kompendien weiter. Die Generierung verwendet weiterhin passende Vorlagen;
sie ist noch keine vollständige freie Neuverteilung sämtlicher AP auf alle Fähigkeiten.
Bei einer eng gefassten Auswahl muss ein passender Archetyp im aktivierten Kompendium
vorhanden sein. Andernfalls meldet das Modul, dass keine passende Vorlage gefunden wurde,
und lässt den aktuellen Actor unverändert.

KOMPATIBILITÄT
- Foundry VTT 14+
- DSA5-System 8.2.1+
- DSA5-Core-Modul 8.2.2+

TESTHINWEIS
Fehlerkorrektur 0.4.3: Die eigenen Formularantworten werden in formData gespeichert.
ApplicationV2.state ist eine schreibgeschützte Foundry-Eigenschaft und darf nicht
überschrieben werden. Die Korrektur wurde mit einem ApplicationV2-Testdouble geprüft,
das einen schreibgeschützten state-Getter bereitstellt. Ein Live-Test in Foundry bleibt nötig.


Fehlerkorrektur 0.4.3: Die Abschlussaktion des Fragebogens enthält nun die fehlende
`generateCharacter`-Funktion. Sie sucht eine passende DSA5-Archetyp-Vorlage in den
installierten DSA5-Actor-Kompendien und meldet klar, wenn keine passende Vorlage existiert.
