# Changelog

## 1.1.0
- Eigenes Projekt-Icon (README, `assets/icon.png`) sowie Favicon und Kopfzeilen-Logo im Editor
- Schriftart überall an Home Assistant angeglichen (`var(--ha-font-family-body)` statt fest verdrahtetem Roboto)
- Rollladen-Beschriftung (`grundriss-open`) skaliert jetzt automatisch mit dem Grundriss statt fest 11px zu bleiben – bleibt per `fu` weiterhin manuell änderbar
- Mehr Sensor-Typen in den automatischen Icon-/Farbzuordnungen (Druck, Feinstaub, Spannung, Niederschlag, Wind, u. a.)
- Sinnvollerer Standard-Icon-Fallback je Domain (Licht, Schalter, Lüfter, Rollladen, Klima, …) statt eines generischen Kreises
- "An"-Zustand von `grundriss-icon` folgt jetzt `--state-active-color` des Themes
- Manueller GitHub-Actions-Workflow `Build dist` zum Nachbauen von `dist/` ohne lokale Node-Installation

## 1.0.0
- Komplett in TypeScript (strict) neu geschrieben: `grundriss-chip`, `-icon`, `-open`, `-cone`, `-room`
- Konfigurationsprüfung mit verständlichen Fehlermeldungen
- Barrierefreiheit: Tastatur (Enter/Leertaste), `role`/`tabindex`, Dialoge mit Escape und Fokus-Rückgabe
- Übersetzungen Deutsch/Englisch (folgt der HA-Sprache)
- HTML-Ausgaben vollständig escaped; Farben/Icons werden validiert
- Fensterwarnung über `limit` konfigurierbar statt fest verdrahteter Entität
- Editor: Token nur noch in `sessionStorage`, 5 Dashboard-Backups, kein Standard-Dashboard hartkodiert, neutrales Demo-Haus
- 51 automatisierte Tests, Build mit esbuild, CI via GitHub Actions
