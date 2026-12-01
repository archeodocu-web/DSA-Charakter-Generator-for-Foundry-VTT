DSA5 – Automatische Heldenerschaffung
Version 0.5.2

ZIEL
Diese Version erzeugt den Helden nicht mehr durch das Kopieren eines fertigen Actor-Archetyps. Sie erstellt den vorhandenen DSA5-Charakterbogen neu und wendet darauf nacheinander die originalen DSA5-Core-Wizards für Spezies, Kultur und Profession an.

DYNAMISCHE INHALTE / ERWEITERUNGEN
- Spezies, Kulturen und Professionen werden aus game.dsa5.itemLibrary.getCategoryItems(...) gelesen – derselben DSA5-API, die der DSA5-Core-Charakterbuilder nutzt.
- Als Ergänzung werden die Indizes aller geladenen Item-Kompendien durchsucht. Es gibt keine Filterung nach festem Modulpräfix wie "dsa5-*". Dadurch können auch korrekt definierte DSA5-Items aus anderen Erweiterungsmodulen erscheinen.
- Die Auswahl verwendet UUIDs und Quellenangaben. Spezies, Kulturen und Professionen werden nicht über fest eingetragene Namenslisten gepflegt.
- Die grobe Professionskategorie wird aus dem DSA5-Feld mageLevel (mundane, magical, clerical) gelesen. Wenn DSA5 für Untergruppen wie Jäger, Händler oder Handwerker kein einheitliches Datenfeld bereitstellt, bleiben alle passenden profanen Professionen verfügbar; die Beschreibung dient als Such-/Auswahlhinweis.
- Der automatische Modus berücksichtigt Professionsname und die in der Profession enthaltenen Beschreibungs-, Talent-, Kampf-, Traditions-, Zauber- und Liturgiedaten. Neue Professionen aus Erweiterungen können so ohne Modul-Update berücksichtigt werden.

REGELABWICKLUNG
- Für Spezies wird game.dsa5.wizards.SpeciesWizard verwendet.
- Für Kultur wird game.dsa5.wizards.CultureWizard verwendet.
- Für Profession wird game.dsa5.wizards.CareerWizard verwendet.
- Diese Core-Wizards übernehmen die in den DSA5-Datensätzen hinterlegten Voraussetzungen, Attributanforderungen, Vorteile/Nachteile, Talente, Kampftechniken, Sonderfertigkeiten, Traditionen, Zauber, Liturgien, Segnungen und AP-Kosten.
- Pflichtauswahlen in den Core-Wizards werden automatisch und zufällig aus den jeweils von DSA5 bereitgestellten Auswahlmöglichkeiten getroffen.
- Verbleibende AP können nach den Erstellungskappen und Steigerungskosten des DSA5-Core-Rechners in vorhandene profane Talente/Kampftechniken investiert werden. Wenn kein regelkonformer Steigerungsschritt mehr möglich ist, bleiben AP übrig.
- Vor dem Ersetzen des bestehenden Charakters ist eine ausdrückliche Bestätigung nötig. Bei einem Fehler versucht das Modul, Actor-Daten, Items und Active Effects aus einer Sicherung wiederherzustellen.

INSTALLATION
1. Foundry vollständig schließen.
2. Den bisherigen Ordner "dsa5-auto-character-generator" unter Data/modules sichern und ersetzen.
3. Das ZIP entpacken. Es enthält den Ordner "dsa5-auto-character-generator"; module.json muss direkt darin liegen.
4. Den Ordner in Data/modules/ ablegen.
5. Foundry starten und das Modul aktivieren.
6. In der Browser-Konsole (F12) sollte erscheinen:
   dsa5-auto-character-generator | Skript 0.5.2 geladen | Manifest 0.5.2

KOMPATIBILITÄT
- Foundry VTT 14+
- DSA5-System 8.2.1+
- DSA5-Core-Modul 8.2.2+

TESTSTATUS
Die JavaScript-Syntax, module.json und ZIP-Struktur wurden lokal geprüft. Die Wizard-Render- und Listener-Sequenz wurde an CharBuilderCore._renderWizardPreviewTemplate() aus DSA5-Core 8.2.2 angeglichen. Der Template-Loader nutzt die von DSA5-Core verwendete globale loadTemplates()-Funktion. Ein Live-Test in der Foundry-Installation des Anwenders konnte hier nicht ausgeführt werden. Bitte vor dem ersten produktiven Einsatz eine Sicherung des Foundry-Data-Ordners erstellen.


Version 0.5.2: Suchfeld in der Profession-Auswahl (Schritt 2). Die Suche filtert laufend nach Professionstitel und Modulquelle. Außerdem wird beim DSA5-Core-Wizard die vorhandene AP-Anzeige aktualisiert, statt ein zweites .apCost-Element anzuhängen.
