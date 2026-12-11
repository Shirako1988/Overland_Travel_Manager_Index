# Rückkehr zur Version vor dem Update vom 11.12.2026

Der unveränderte vorherige Produktionsstand ist dauerhaft als eigener GitHub-Branch gesichert:

- Branch: [`backup/2026-12-11-vor-streckenregel`](https://github.com/Shirako1988/Overland_Travel_Manager_Index/tree/backup/2026-12-11-vor-streckenregel)
- Commit: `a280b6e0c493c51cf2ca776e849ca495d8a38c84`
- Git-Blob der damaligen `index.html`: `e9207079451d3aaefb1c3c9a2ac6656d21c32589`

Vor jeder späteren Veröffentlichung einen **neuen** datierten Backup-Branch erzeugen; diesen Branch nicht weiterschieben oder überschreiben. Auch vor einem Rollback den dann aktuellen Stand sichern.

## Rollback ohne Umschreiben der Historie

Im aktuellen Checkout zunächst die aktuellen Änderungen und browserlokalen Spielstände sichern. Anschließend auf dem aktuellen `main` den Commit des Updates mit `git revert <Update-Commit>` rückgängig machen und den neuen Commit normal mit `git push origin main` veröffentlichen. Der Update-Commit trägt die Nachricht `Publish tested distance-based travel update`.

GitHub Pages veröffentlicht anschließend den Wiederherstellungscommit. Die Website und das Laden der Spielstände danach erneut prüfen. Keine Force-Pushes und keinen Reset des veröffentlichten Branches verwenden.

## Spielstände sind eine getrennte Sicherung

Die App verwendet weiterhin die bestehenden Speicher-Schlüssel. Die neue Fassung ergänzt Felder und speichert sie automatisch. Der Quellcode-Branch enthält keine privaten browserlokalen Spielstände. Vor dem ersten Einsatz beziehungsweise vor einer Rückkehr den aktuellen Stand als JSON exportieren und die Datei aufbewahren. Exportdateien nicht in das öffentliche Repository hochladen.

Bei einer Rückkehr zu einer älteren Fassung werden neue Felder wie Begegnungsrest, Versorgungsmarkierung und laufender Ablauf dort möglicherweise nicht ausgewertet. Das JSON der neueren Fassung deshalb aufbewahren; für eine vollständige Rückkehr gegebenenfalls den vor dem Update exportierten Spielstand verwenden.
