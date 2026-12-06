// AI Prompt Queue - Background Service Worker (Manifest V3 + Trusted Input Fallback)

const attachedTabs = new Set();

chrome.runtime.onInstalled.addListener(() => {
  if (chrome.sidePanel && chrome.sidePanel.setPanelBehavior) {
    chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(console.error);
  }
});

if (chrome.debugger && chrome.debugger.onDetach) {
  chrome.debugger.onDetach.addListener((source) => {
    if (source && typeof source.tabId === "number") {
      attachedTabs.delete(source.tabId);
    }
  });
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function ensureDebuggerAttached(tabId) {
  if (attachedTabs.has(tabId)) return;
  try {
    await chrome.debugger.attach({ tabId }, "1.3");
    attachedTabs.add(tabId);
  } catch (err) {
    const msg = err?.message || String(err);
    if (msg.includes("Another debugger") || msg.includes("already attached")) {
      attachedTabs.add(tabId);
    } else {
      throw err;
    }
  }
}

async function detachDebuggerSafe(tabId) {
  if (typeof tabId !== "number" || !attachedTabs.has(tabId)) return;
  try {
    await chrome.debugger.detach({ tabId });
  } catch (_) {
    // Bereits getrennt
  } finally {
    attachedTabs.delete(tabId);
  }
}

async function sendTrustedClick(tabId, x, y) {
  const cx = Math.round(x);
  const cy = Math.round(y);
  await chrome.debugger.sendCommand({ tabId }, "Input.dispatchMouseEvent", {
    type: "mouseMoved",
    x: cx,
    y: cy,
    button: "none",
    clickCount: 0
  });
  await sleep(40);
  await chrome.debugger.sendCommand({ tabId }, "Input.dispatchMouseEvent", {
    type: "mousePressed",
    x: cx,
    y: cy,
    button: "left",
    buttons: 1,
    clickCount: 1
  });
  await sleep(50);
  await chrome.debugger.sendCommand({ tabId }, "Input.dispatchMouseEvent", {
    type: "mouseReleased",
    x: cx,
    y: cy,
    button: "left",
    buttons: 0,
    clickCount: 1
  });
}

async function executeTrustedFillAndSubmit(tabId, promptText) {
  await ensureDebuggerAttached(tabId);

  // 1. Aktuelle Koordinaten von Eingabefeld und Senden-Button abfragen
  const targetInfo = await chrome.tabs.sendMessage(tabId, { type: "GET_TARGET_COORDS" });
  if (!targetInfo || !targetInfo.ok || !targetInfo.input) {
    throw new Error("Zielkoordinaten für Eingabefeld nicht gefunden.");
  }

  // 2. Nativ ins Eingabefeld klicken (isTrusted: true)
  await sendTrustedClick(tabId, targetInfo.input.x, targetInfo.input.y);
  await sleep(100);

  // 3. Vorhandenen Text markieren & löschen (Ctrl+A + Backspace)
  await chrome.debugger.sendCommand({ tabId }, "Input.dispatchKeyEvent", {
    type: "keyDown",
    modifiers: 2,
    windowsVirtualKeyCode: 65,
    code: "KeyA",
    key: "a",
    commands: ["selectAll"]
  });
  await chrome.debugger.sendCommand({ tabId }, "Input.dispatchKeyEvent", {
    type: "keyUp",
    modifiers: 2,
    windowsVirtualKeyCode: 65,
    code: "KeyA",
    key: "a"
  });
  await sleep(40);
  await chrome.debugger.sendCommand({ tabId }, "Input.dispatchKeyEvent", {
    type: "keyDown",
    windowsVirtualKeyCode: 8,
    code: "Backspace",
    key: "Backspace"
  });
  await chrome.debugger.sendCommand({ tabId }, "Input.dispatchKeyEvent", {
    type: "keyUp",
    windowsVirtualKeyCode: 8,
    code: "Backspace",
    key: "Backspace"
  });
  await sleep(60);

  // 4. Prompt-Text als natives Trusted-Textevent einfügen
  await chrome.debugger.sendCommand({ tabId }, "Input.insertText", {
    text: promptText
  });
  await sleep(250);

  // 5. Frische Koordinaten des nun aktiven Buttons ("Generierung starten") holen und nativ klicken
  const updatedTargets = await chrome.tabs.sendMessage(tabId, { type: "GET_TARGET_COORDS" });
  if (updatedTargets && updatedTargets.ok && updatedTargets.submit) {
    await sendTrustedClick(tabId, updatedTargets.submit.x, updatedTargets.submit.y);
  } else {
    // Fallback: Enter-Taste nativ senden
    await chrome.debugger.sendCommand({ tabId }, "Input.dispatchKeyEvent", {
      type: "keyDown",
      windowsVirtualKeyCode: 13,
      code: "Enter",
      key: "Enter"
    });
    await chrome.debugger.sendCommand({ tabId }, "Input.dispatchKeyEvent", {
      type: "keyUp",
      windowsVirtualKeyCode: 13,
      code: "Enter",
      key: "Enter"
    });
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === "NOTIFY") {
    chrome.notifications.create({
      type: "basic",
      iconUrl: "icons/icon128.png",
      title: message.title || "AI Prompt Queue",
      message: message.message || "Aktion abgeschlossen."
    });
    sendResponse({ ok: true });
    return false;
  }

  if (message?.type === "TRUSTED_FILL_AND_SUBMIT") {
    const tabId = sender?.tab?.id;
    if (typeof tabId !== "number") {
      sendResponse({ ok: false, error: "Keine gültige Tab-ID für Trusted Submit." });
      return false;
    }
    executeTrustedFillAndSubmit(tabId, message.prompt || "")
      .then(() => sendResponse({ ok: true }))
      .catch((err) => sendResponse({ ok: false, error: err?.message || String(err) }));
    return true;
  }

  if (message?.type === "DETACH_DEBUGGER") {
    detachDebuggerSafe(message.tabId)
      .then(() => sendResponse({ ok: true }))
      .catch(() => sendResponse({ ok: false }));
    return true;
  }

  return false;
});
