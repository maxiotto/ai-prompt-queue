# Mitwirken (Contributing)

Beiträge, Fehlerberichte und neue Plattform-Adapter sind herzlich willkommen!

## Neue Plattform-Adapter beisteuern

1. Repository forken und einen neuen Branch erstellen (`git checkout -b feat/adapter-plattformname`).
2. In `adapters.js` einen neuen Eintrag vor dem `generic`-Adapter hinzufügen:
   - `id`: Eindeutiger Bezeichner (Kleinbuchstaben, Unterstriche)
   - `name`: Anzeigename im Side Panel
   - `match`: URL-Prüfung (`(url) => url.includes(...)`)
   - `inputSelectors`: CSS-Selektoren für das Eingabefeld
   - `submitSelectors`: CSS-Selektoren für den aktiven Senden-Button
   - `stopSelectors`: CSS-Selektoren für aktive Lade-/Stopp-Elemente
   - `quietWindowMs`: Wartezeit in Millisekunden nach der letzten DOM-Änderung
3. Erweiterung unter `chrome://extensions` neu laden und mit mindestens 3 aufeinanderfolgenden Prompts testen.
4. Pull Request mit kurzer Beschreibung der getesteten URL einreichen.
