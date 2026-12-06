# GitHub Repository-Vorlage (Copy & Paste)

Diese Datei enthält alle Texte für das Anlegen und Veröffentlichen des Repositories auf GitHub.

---

## 1. Repository-Name
```text
ai-prompt-queue
```

## 2. Kurzbeschreibung (GitHub "Description" / About)
```text
Chrome Extension (Manifest V3) zum sequenziellen Abarbeiten von Prompt-Listen in Gemini, ChatGPT, Claude & Google Flow mit automatischer Fertig-Erkennung.
```

## 3. Topics / Tags (unter "About" -> Zahnrad)
```text
chrome-extension, manifest-v3, gemini, chatgpt, claude, google-flow, prompt-automation, side-panel, javascript
```

---

## 4. Dateien per Git hochladen (Terminal / PowerShell)

1. Entpacke den Inhalt dieses ZIP-Archivs in deinen Projektordner (sodass `manifest.json`, `README.md` und `.gitignore` direkt im Hauptordner liegen).
2. Führe im Projektordner folgende Befehle aus:

```bash
git init
git add .
git commit -m "feat: initial release v1.0.5 of AI Prompt Queue"
git branch -M main
git remote add origin https://github.com/<DEIN-USERNAME>/ai-prompt-queue.git
git push -u origin main
```

---

## 5. GitHub Release (`v1.0.5`) erstellen

1. Öffne auf GitHub dein Repository und klicke rechts auf **Releases** -> **Create a new release**.
2. **Tag:** `v1.0.5`
3. **Release Title:** `AI Prompt Queue v1.0.5`
4. **Beschreibung:**
```markdown
### Highlights in v1.0.5
- Sequenzielle Prompt-Warteschlange im Chrome Side Panel (Manifest V3)
- Unterstützung für Google Gemini, ChatGPT, Claude und Google Flow
- Automatische Antwort- und Bildgenerierungs-Erkennung via MutationObserver
- Hybrid-Submit-Engine mit nativen Trusted-Events (`isTrusted: true`) für Google Flow
- Import von `.txt`- und `.md`-Dateien, Jitter-Pausen und lokaler Fortschrittsspeicher

### Installation
1. ZIP-Archiv herunterladen und entpacken.
2. In Chrome `chrome://extensions` öffnen und den **Entwicklermodus** aktivieren.
3. Über **Entpackte Erweiterung laden** den entpackten Ordner auswählen.
```
5. Optional: Hänge zusätzlich ein gepacktes ZIP der Extension als Release-Asset an.
