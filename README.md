# Overland Travel Manager – geprüfte Fassung vom 11.12.2026

Diese lokale Fassung basiert auf dem GitHub-Blob `e9207079451d3aaefb1c3c9a2ac6656d21c32589` von `Shirako1988/Overland_Travel_Manager_Index`. Der vorherige Produktionsstand ist auf dem Branch `backup/2026-12-11-vor-streckenregel` gesichert. Hinweise zur Rückkehr stehen in [ROLLBACK.md](ROLLBACK.md).

## Reisen und Begegnungen

- Ein automatischer Begegnungswurf pro **25 Meilen**, einstellbar von 1 bis 1000 Meilen.
- Restmeilen werden über Rasten, neue Strecken, Speichern und Laden hinweg übernommen.
- Bei einer tatsächlichen Begegnung endet die gebuchte Bewegung genau an der Wurfstelle. Den Begegnungsablauf abschließen oder abbrechen, danach weiterreisen.
- Mehrere fällige Würfe werden berücksichtigt, solange keine Begegnung die Reise anhält.
- Unterhalb des ersten Intervalls gibt es keinen automatischen Wurf. Manuelle Würfe sind jederzeit ohne offenen Begegnungsablauf möglich und ändern den Zähler nicht.
- Bei deaktivierter Automatik pausiert der Zähler. Eine Änderung des Intervalls beginnt einen neuen Zähler.
- Nachtwürfe bleiben von Restdauer und Licht abhängig. Schnellere Reisen können weiterhin Übernachtungen sparen.
- „Neue Reise starten“ erhält Tageszeit und Restmeilen. „Reise zurücksetzen“ ist der ausdrücklich bestätigte vollständige Reset der Reise einschließlich Tages- und Versorgungsmarkierung.
- Alte Spielstände übernehmen den Reisefortschritt und beginnen den neuen Begegnungszähler bei 0. Es werden keine Würfe rückwirkend erzeugt.

## Zuverlässigkeit

- Tagesration und Long Rest rechnen Vorräte und Erschöpfung pro Reisetag nur einmal ab. Ein Widerruf ist nur möglich, solange die betroffenen Vorräte und Kreaturen seither unverändert sind.
- Tagesstunden enden vor Forced March exakt bei 8. CON-Saves erfolgen nach einer vollständig zurückgelegten zusätzlichen Stunde; Abbruch des Dialogs bucht nichts.
- Entwürfe werden auch ohne benannten Spielstand automatisch im Browser gespeichert. Log und laufender Begegnungsablauf werden mitgesichert; das Log enthält höchstens 500 Einträge.
- Der Import prüft alle Einträge vor der Übernahme. Schreibfehler werden angezeigt; Import und neue Spielstände nutzen eine rückrollbare Speichertransaktion.
- „Aktuellen Stand exportieren“ funktioniert unabhängig von einem erfolgreichen Schreiben in den Browser-Speicher.
- React 18.3.1 und das erzeugte CSS liegen lokal bei. Für den Betrieb ist kein CDN und kein Build-Schritt erforderlich.

## Lokal starten und prüfen

```powershell
node scripts/serve.cjs 8768
```

Danach `http://127.0.0.1:8768/` öffnen. Die Entwicklungsvorschau bindet ausschließlich an den eigenen Computer.

```powershell
npm test
```

Die 69 Prüfungen kombinieren Berechnungstests mit einem React-Hook-Testadapter für Anwendungsaktionen. Ergänzend wurde die App mit echtem React im internen ChatGPT-Browser geprüft. Neue Testergebnisse werden unter `test-results/` abgelegt. Das Original ist über den Backup-Branch verfügbar. Die zusammengefasste Freigabeprüfung steht unter `docs/verification-results.json`.

Bei CSS-Änderungen:

```powershell
npm ci
npm run build
```

Der ausgelieferte CSS-Stand wurde mit Tailwind 3.4.17 gebaut. Für die Prüfung wurden bereits lokal vorhandene Build-Abhängigkeiten benutzt; eine frische Paketinstallation wurde nicht ausgeführt.

## Veröffentlichen

Das Updatepaket enthält `index.html`, `styles.css` und `vendor/` mit React und Lizenzdateien. **Alle diese Dateien gemeinsam** im Stamm des vorhandenen GitHub-Pages-Projekts veröffentlichen. Die HTML-Datei allein reicht nicht mehr aus.

Vor dem Wechsel Spielstände aus der bisherigen Online-App als JSON exportieren. Auf derselben Domain und demselben Ursprung bleiben die bisherigen Speicher-Schlüssel erhalten. Die lokale Vorschau hat einen eigenen Browser-Speicher. Eine Synchronisation zwischen Geräten oder gleichzeitigen Tabs ist nicht Bestandteil der App.

Die Fassung ist ein geprüfter Kandidat für einen begleiteten Spieleinsatz. Echte Mobilgeräte, Firefox, Safari, gleichzeitige Bearbeitung und ein mehrwöchiger realer Dauerbetrieb wurden nicht geprüft. Die vorhandenen Hausregeln wurden beibehalten, etwa +5 Passive Perception bei langsamem Tempo und der vereinfachte Stealth-Ablauf.
