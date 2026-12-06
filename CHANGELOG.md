# Changelog

Alle wichtigen Änderungen an **AI Prompt Queue** werden in dieser Datei dokumentiert.

## [1.0.5] - 2026-12-06
### Hinzugefügt
- Hybrid-Submit-Engine mit nativem Browser-Input (`isTrusted: true` via `chrome.debugger`) als Fallback für Oberflächen wie Google Flow.
- Exakte Unterstützung für den Google-Flow-Button `aria-label="Generierung starten"`.
- Automatisches Trennen der Debugger-Sitzung bei Abschluss, Stopp oder Fehler.

## [1.0.4] - 2026-12-06
### Behoben
- Shadow-DOM-sichere Koordinatensuche für Eingabefelder und Aktionsbuttons.
- Diagnoseausgabe mit Tag und Label, falls ein Senden-Button nicht reagiert.

## [1.0.3] - 2026-12-06
### Behoben
- Container-begrenzte Suche nach dem Senden-Button verhindert Fehlklicks auf globale Kopfzeilen-Buttons.

## [1.0.2] - 2026-12-06
### Geändert
- Verbesserte Unterstützung für Google Flow (`labs.google` / `flow.google`) inkl. längerem Stillstandsfenster (`quietWindowMs`).

## [1.0.0] - 2026-12-06
### Hinzugefügt
- Erstveröffentlichung als Chrome Extension (Manifest V3) mit Side Panel, `MutationObserver`, Datei-Import, Jitter-Pausen und lokaler Fortschrittsspeicherung.
