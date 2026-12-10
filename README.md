<img src="assets/icon.png" alt="" width="64" height="64" align="left">

# Grundriss Card

Interaktive Grundrisse für Home Assistant: Räume, Lampen, Türen/Fenster, Sensor-Chips und Bewegungskegel als `picture-elements`-Karte – gebaut mit einem grafischen Editor.

<br clear="left">


Sprache: Deutsch und Englisch (folgt der HA-Sprache).

![Grundriss-Editor mit Beispielhaus](assets/editor-screenshot.png)

## Installation
1. HACS / Marketplace → Dashboard → „Add from link" → URL dieses Repos.
2. Herunterladen, Home Assistant neu laden.
3. Editor öffnen: `/hacsfiles/grundriss-card/grundriss-editor.html` (bzw. `/local/community/grundriss-card/editor.html`).

## Elemente
`custom:grundriss-chip`, `-icon`, `-open`, `-cone`, `-room`.

| Option | Element | Bedeutung |
|---|---|---|
| `entity` | alle | Entität |
| `limit` | open | Entität mit maximal erlaubter Öffnungsdauer; ohne sie keine Warnung |
| `tap_action`, `hold_action`, `double_tap_action` | alle | `toggle`, `more-info`, `popup`, `confirm`, `navigate` |

Theme-Variablen: `--grundriss-scale`, `--grundriss-door-color`.

## Entwicklung
```bash
npm ci
npm run check   # typecheck, lint, tests
npm run build   # schreibt dist/
```
`dist/` ist eingecheckt (HACS liest von dort).

## Datenschutz
Der Editor speichert das Token nur in `sessionStorage`. Das Repo enthält ein neutrales Demo-Haus, keine privaten Daten.

Lizenz: MIT
