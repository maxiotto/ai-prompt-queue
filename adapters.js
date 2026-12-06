// AI Prompt Queue - Plattform-Adapter (Selektor-Profile)
// Neue Plattformen können hier einfach als Objekt ergänzt werden.

window.AI_PROMPT_ADAPTERS = [
  {
    id: "gemini",
    name: "Google Gemini",
    match: (url) => url.includes("gemini.google.com"),
    inputSelectors: [
      'div.ql-editor[contenteditable="true"]',
      'rich-textarea div[contenteditable="true"]',
      'div[contenteditable="true"][aria-label*="Prompt" i]',
      'div[contenteditable="true"][role="textbox"]'
    ],
    submitSelectors: [
      'button.send-button:not([disabled])',
      'button[aria-label*="Senden" i]:not([disabled])',
      'button[aria-label*="Send" i]:not([disabled])',
      'button[mattooltip*="Senden" i]:not([disabled])'
    ],
    stopSelectors: [
      'button[aria-label*="Stopp" i]',
      'button[aria-label*="Stop" i]',
      '.stop-icon',
      'mat-icon[fonticon="stop"]'
    ],
    quietWindowMs: 2500
  },
  {
    id: "chatgpt",
    name: "ChatGPT",
    match: (url) => url.includes("chatgpt.com"),
    inputSelectors: [
      '#prompt-textarea',
      'div#prompt-textarea[contenteditable="true"]',
      'textarea[data-id="root"]'
    ],
    submitSelectors: [
      'button[data-testid="send-button"]:not([disabled])',
      'button[aria-label*="Send prompt" i]:not([disabled])',
      'button[aria-label*="Prompt senden" i]:not([disabled])'
    ],
    stopSelectors: [
      'button[data-testid="stop-button"]',
      'button[aria-label*="Stop generating" i]',
      'button[aria-label*="Generierung stoppen" i]'
    ],
    quietWindowMs: 2500
  },
  {
    id: "claude",
    name: "Claude",
    match: (url) => url.includes("claude.ai"),
    inputSelectors: [
      'div.ProseMirror[contenteditable="true"]',
      'fieldset div[contenteditable="true"]',
      'div[contenteditable="true"][role="textbox"]'
    ],
    submitSelectors: [
      'button[aria-label="Send Message"]:not([disabled])',
      'button[aria-label="Nachricht senden"]:not([disabled])',
      'fieldset button[type="button"]:not([disabled])'
    ],
    stopSelectors: [
      'button[aria-label="Stop Response"]',
      'button[aria-label="Antwort stoppen"]'
    ],
    quietWindowMs: 2500
  },
  {
    id: "google_flow",
    name: "Google Flow",
    match: (url) => url.includes("labs.google") || url.includes("flow.google"),
    preferLocalBottomRightButton: true,
    inputSelectors: [
      'textarea[placeholder*="Wie geht es weiter" i]',
      'textarea[placeholder*="What\'s next" i]',
      'textarea[placeholder*="Describe" i]',
      'textarea[placeholder*="Beschreibe" i]',
      'div[contenteditable="true"][data-placeholder*="Wie geht es weiter" i]',
      'div[contenteditable="true"][aria-label*="Wie geht es weiter" i]',
      'div[contenteditable="true"][role="textbox"]',
      'div[contenteditable="true"]',
      'textarea'
    ],
    submitSelectors: [
      'button[aria-label*="Generierung starten" i]:not([disabled])',
      'button[aria-label*="Start generation" i]:not([disabled])',
      'button[aria-label*="Generate" i]:not([disabled])',
      'button[aria-label*="Generieren" i]:not([disabled])',
      'button[aria-label*="Erstellen" i]:not([disabled])',
      'button[aria-label*="Einreichen" i]:not([disabled])',
      'button[aria-label*="Absenden" i]:not([disabled])',
      'button[aria-label*="Senden" i]:not([disabled])',
      'button[aria-label*="Send" i]:not([disabled])',
      'button[aria-label*="Submit" i]:not([disabled])',
      'button[type="submit"]:not([disabled])'
    ],
    submitIconNames: [
      "arrow_forward",
      "send",
      "arrow_upward"
    ],
    stopSelectors: [
      'button[aria-label*="Generierung stoppen" i]',
      'button[aria-label*="Stop generation" i]',
      'button[aria-label*="Cancel" i]',
      'button[aria-label*="Abbrechen" i]',
      'button[aria-label*="Stop" i]',
      'button[aria-label*="Stopp" i]',
      '[role="progressbar"]',
      'mat-spinner',
      'mat-progress-bar',
      'mat-progress-spinner',
      '.mdc-linear-progress',
      '.mdc-circular-progress',
      '[aria-busy="true"]'
    ],
    generatingTextPatterns: [
      "generating...",
      "wird generiert",
      "wird erstellt",
      "creating...",
      "in progress",
      "queued",
      "in der warteschlange"
    ],
    quietWindowMs: 5500
  },
  {
    id: "generic",
    name: "Generische KI-Seite",
    match: () => true,
    preferLocalBottomRightButton: true,
    inputSelectors: [
      'textarea:not([disabled]):not([readonly])',
      'div[contenteditable="true"][role="textbox"]',
      'div[contenteditable="true"]'
    ],
    submitSelectors: [
      'button[type="submit"]:not([disabled])',
      'button[aria-label*="Send" i]:not([disabled])',
      'button[aria-label*="Senden" i]:not([disabled])',
      'button[aria-label*="Generate" i]:not([disabled])'
    ],
    stopSelectors: [
      'button[aria-label*="Stop" i]',
      'button[aria-label*="Cancel" i]',
      '[aria-busy="true"]',
      '[role="progressbar"]'
    ],
    quietWindowMs: 3500
  }
];

window.getActivePromptAdapter = function () {
  const url = window.location.href;
  return (
    window.AI_PROMPT_ADAPTERS.find((adapter) => adapter.id !== "generic" && adapter.match(url)) ||
    window.AI_PROMPT_ADAPTERS.find((adapter) => adapter.id === "generic")
  );
};
