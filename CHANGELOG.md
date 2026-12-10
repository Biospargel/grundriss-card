# Changelog

## 1.0.0
- Komplett in TypeScript (strict) neu geschrieben: `grundriss-chip`, `-icon`, `-open`, `-cone`, `-room`
- Konfigurationsprüfung mit verständlichen Fehlermeldungen
- Barrierefreiheit: Tastatur (Enter/Leertaste), `role`/`tabindex`, Dialoge mit Escape und Fokus-Rückgabe
- Übersetzungen Deutsch/Englisch (folgt der HA-Sprache)
- HTML-Ausgaben vollständig escaped; Farben/Icons werden validiert
- Fensterwarnung über `limit` konfigurierbar statt fest verdrahteter Entität
- Editor: Token nur noch in `sessionStorage`, 5 Dashboard-Backups, kein Standard-Dashboard hartkodiert, neutrales Demo-Haus
- 51 automatisierte Tests, Build mit esbuild, CI via GitHub Actions
