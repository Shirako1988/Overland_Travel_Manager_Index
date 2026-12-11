# Projektvorgaben

## Backup und Rückkehr

Der Nutzer verlangt seit 11.12.2026 bei jeder Änderung eine Sicherung des vorherigen Standes.

1. Vor Änderungen einen kontrollierten lokalen Snapshot mit Prüfsummen sowie den Ausgangscommit festhalten.
2. Vor jeder Veröffentlichung den aktuellen Produktionscommit auf einem neuen datierten `backup/`-Branch im GitHub-Repository sichern und die Referenz prüfen.
3. Bestehende Backups erhalten; keine Force-Pushes oder Umschreibung der Historie.
4. Rückkehr durch einen neuen Revert-Commit dokumentieren. Vor einem Rollback auch den dann aktuellen Produktionsstand sichern.
5. Nutzerdaten bei Migrationen erhalten. Ein Quellcode-Backup sichert keine browserlokalen Spielstände.

Die Regeln gelten auch für spätere Änderungen an diesem Projekt. Browsertests erfolgen im internen ChatGPT-Browser.
