# AI Prompt Queue

Eine schlanke Chrome-Erweiterung (**Manifest V3**, Side Panel), die eine Liste von Prompts **sequenziell** an die geöffnete KI-Weboberfläche übergibt und automatisch wartet, bis die jeweilige Antwort oder Bildgenerierung vollständig abgeschlossen ist.

---

## Unterstützte Plattformen

| Plattform | URL-Muster | Besonderheiten |
| :--- | :--- | :--- |
| **Google Gemini** | `gemini.google.com` | Rich-Text-Editor & Stopp-Button-Überwachung |
| **ChatGPT** | `chatgpt.com` | Prompt-Textarea & `stop-button`-Erkennung |
| **Claude** | `claude.ai` | ProseMirror-Editor & Antwort-Status-Erkennung |
| **Google Flow / Labs** | `labs.google`, `flow.google` | Shadow-DOM-Suche & nativer Trusted-Input (`isTrusted: true`) |
| **Generischer Fallback** | Alle übrigen Webseiten | Automatische Erkennung von `textarea` / `contenteditable` |

---

## Hauptfunktionen

- **Sequenzielle Abarbeitung (`MutationObserver`):** Erkennt aktive Ladeindikatoren (Stopp-Buttons, Spinner, Progressbars) sowie ein konfigurierbares DOM-Stillstandsfenster, bevor der nächste Prompt gesendet wird.
- **Hybrid-Submit (DOM + Trusted Input):** Nutzt standardmäßig schnelle DOM-Events und wechselt bei Web-Apps mit Schutz gegen synthetische Klicks (wie Google Flow) automatisch auf native Browser-Events (`chrome.debugger` Input-API).
- **Flexible Trennzeichen & Datei-Import:** Prompts direkt einfügen oder als `.txt` / `.md` importieren – trennbar per `---`, Leerzeile (`\n\n`) oder Einzelzeile (`\n`).
- **Zufällige Pausenzeit (Jitter):** Einstellbare **Pause Min (s)** und **Pause Max (s)** wählen zwischen zwei Prompts einen zufälligen Puffer zum Schutz vor Rate-Limits.
- **Fortschrittsspeicherung & Startpunkt-Wahl:** Speichert Warteschlange und Status lokal (`chrome.storage.local`). Ein Klick auf einen Eintrag setzt den Startpunkt neu.
- **Steuerung & Benachrichtigungen:** Start, Pause/Weiter, Stopp, Reset, konfigurierbares Timeout und Desktop-Benachrichtigung bei Abschluss oder Fehler.

---

## Installation (Chrome Entwicklermodus)

1. Repository klonen oder das Release-ZIP herunterladen und entpacken.
2. In Google Chrome die Adresse `chrome://extensions` öffnen.
3. Oben rechts den **Entwicklermodus** aktivieren.
4. Auf **Entpackte Erweiterung laden** klicken und den Projektordner auswählen.
5. Das **AI Prompt Queue**-Symbol in der Chrome-Symbolleiste anklicken, um das Side Panel zu öffnen.

---

## Bedienung

1. Eine unterstützte KI-Webseite öffnen (z. B. Gemini, ChatGPT, Claude oder Google Flow).
2. Im Side Panel prüfen, ob oben links **`<Plattform> (Bereit)`** angezeigt wird (bei Bedarf `↻` klicken oder Tab neu laden).
3. Prompts einfügen oder über **`📄 .txt / .md laden`** importieren und **`In Warteschlange übernehmen`** klicken.
4. **Pause Min (s)**, **Pause Max (s)** und **Timeout (s)** festlegen.
5. Mit **`▶ Start`** die automatische Abarbeitung starten.

> **Hinweis zu Google Flow:** Während eines Durchlaufs blendet Chrome oben kurz die Infoleiste *„AI Prompt Queue hat das Debugging dieses Browsers gestartet“* ein. Dies ist technisch erforderlich, damit Google Flow die automatischen Klicks als echte Benutzereingabe akzeptiert. Nach Abschluss oder Stopp wird die Verbindung automatisch wieder getrennt.

---

## Projektstruktur

```text
├── manifest.json        # Extension-Konfiguration (Manifest V3)
├── background.js        # Service Worker, Notifications & Trusted-Input-Engine
├── adapters.js          # Plattform-Selektoren und Wartezeit-Profile
├── content.js           # DOM-Interaktion, Shadow-DOM-Traversal & MutationObserver
├── sidepanel.html       # Benutzeroberfläche des Chrome Side Panels
├── sidepanel.css        # Styling (Dark Theme)
├── sidepanel.js         # Warteschlangen-Logik, Persistenz & Steuerung
├── icons/               # Erweiterungs-Icons (16, 48, 128 px)
└── examples/            # Beispiel-Promptliste zum Testen
```

---

## Eigene Plattformen hinzufügen

Neue KI-Oberflächen lassen sich in `adapters.js` im Array `window.AI_PROMPT_ADAPTERS` ergänzen:

```javascript
{
  id: "meine_ki",
  name: "Meine KI-Plattform",
  match: (url) => url.includes("meine-ki.example.com"),
  inputSelectors: ['textarea'],
  submitSelectors: ['button[type="submit"]:not([disabled])'],
  stopSelectors: ['button[aria-label*="Stop" i]'],
  quietWindowMs: 3000
}
```

---

## Lizenz

Veröffentlicht unter der [MIT License](LICENSE).
