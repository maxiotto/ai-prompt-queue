// AI Prompt Queue - Side Panel Controller

const state = {
  items: [], // { text: string, status: 'pending' | 'running' | 'done' | 'error', error?: string }
  currentIndex: 0,
  isRunning: false,
  isPaused: false,
  delimiter: "---",
  rawText: "",
  minDelay: 3,
  maxDelay: 7,
  timeoutSec: 180
};

const els = {
  platformStatus: document.getElementById("platformStatus"),
  refreshPlatformBtn: document.getElementById("refreshPlatformBtn"),
  fileInput: document.getElementById("fileInput"),
  delimiterSelect: document.getElementById("delimiterSelect"),
  rawPromptsInput: document.getElementById("rawPromptsInput"),
  parseBtn: document.getElementById("parseBtn"),
  minDelayInput: document.getElementById("minDelayInput"),
  maxDelayInput: document.getElementById("maxDelayInput"),
  timeoutInput: document.getElementById("timeoutInput"),
  startBtn: document.getElementById("startBtn"),
  pauseBtn: document.getElementById("pauseBtn"),
  stopBtn: document.getElementById("stopBtn"),
  resetBtn: document.getElementById("resetBtn"),
  clearQueueBtn: document.getElementById("clearQueueBtn"),
  progressFill: document.getElementById("progressFill"),
  statusText: document.getElementById("statusText"),
  counterText: document.getElementById("counterText"),
  queueList: document.getElementById("queueList")
};

function saveState() {
  chrome.storage.local.set({
    aiPromptQueueState: {
      items: state.items,
      currentIndex: state.currentIndex,
      delimiter: state.delimiter,
      rawText: state.rawText,
      minDelay: state.minDelay,
      maxDelay: state.maxDelay,
      timeoutSec: state.timeoutSec
    }
  });
}

async function loadState() {
  const data = await chrome.storage.local.get("aiPromptQueueState");
  const saved = data.aiPromptQueueState;
  if (!saved) return;

  state.items = Array.isArray(saved.items) ? saved.items : [];
  state.currentIndex = Number.isInteger(saved.currentIndex) ? saved.currentIndex : 0;
  state.delimiter = saved.delimiter || "---";
  state.rawText = saved.rawText || "";
  state.minDelay = saved.minDelay ?? 3;
  state.maxDelay = saved.maxDelay ?? 7;
  state.timeoutSec = saved.timeoutSec ?? 180;

  state.items.forEach((item) => {
    if (item.status === "running") item.status = "pending";
  });

  els.delimiterSelect.value = state.delimiter;
  els.rawPromptsInput.value = state.rawText;
  els.minDelayInput.value = state.minDelay;
  els.maxDelayInput.value = state.maxDelay;
  els.timeoutInput.value = state.timeoutSec;
}

async function detachActiveTabDebugger() {
  try {
    const tab = await getActiveTab();
    if (tab?.id) {
      await chrome.runtime.sendMessage({ type: "DETACH_DEBUGGER", tabId: tab.id });
    }
  } catch (_) {}
}

async function getActiveTab() {
  const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  return tabs[0] || null;
}

async function ensureContentScript(tabId) {
  try {
    const res = await chrome.tabs.sendMessage(tabId, { type: "PING_ADAPTER" });
    if (res?.ok) return res;
  } catch (_) {
    // Noch nicht injiziert -> dynamisch nachladen
  }

  await chrome.scripting.executeScript({
    target: { tabId },
    files: ["adapters.js", "content.js"]
  });

  return await chrome.tabs.sendMessage(tabId, { type: "PING_ADAPTER" });
}

async function detectPlatform() {
  try {
    const tab = await getActiveTab();
    if (!tab || !tab.id || !tab.url || tab.url.startsWith("chrome://") || tab.url.startsWith("edge://")) {
      els.platformStatus.textContent = "Kein unterstützter Tab aktiv";
      els.platformStatus.className = "badge badge-warn";
      return;
    }
    const info = await ensureContentScript(tab.id);
    if (info?.hasInput) {
      els.platformStatus.textContent = `${info.adapterName} (Bereit)`;
      els.platformStatus.className = "badge badge-ok";
    } else {
      els.platformStatus.textContent = `${info.adapterName} (Kein Eingabefeld sichtbar)`;
      els.platformStatus.className = "badge badge-warn";
    }
  } catch (err) {
    els.platformStatus.textContent = "Tab nicht erreichbar – bitte Seite neu laden";
    els.platformStatus.className = "badge badge-warn";
  }
}

function parsePrompts() {
  const raw = els.rawPromptsInput.value;
  const selectedDelim = els.delimiterSelect.value;
  const delim = selectedDelim === "\\n\\n"
    ? "\n\n"
    : selectedDelim === "\\n"
      ? "\n"
      : selectedDelim;

  let parts;
  if (delim === "---") {
    parts = raw.split(/^\s*---\s*$/m);
  } else {
    parts = raw.split(delim);
  }

  const cleaned = parts.map((p) => p.trim()).filter(Boolean);
  state.rawText = raw;
  state.delimiter = selectedDelim;
  state.items = cleaned.map((text) => ({ text, status: "pending" }));
  state.currentIndex = 0;
  saveState();
  render();
  setStatus(`${state.items.length} Prompts geladen.`);
}

function setStatus(msg) {
  els.statusText.textContent = msg;
}

function render() {
  const total = state.items.length;
  const doneCount = state.items.filter((i) => i.status === "done").length;
  const pct = total > 0 ? Math.round((doneCount / total) * 100) : 0;
  const hasRawText = els.rawPromptsInput.value.trim().length > 0;

  els.progressFill.style.width = `${pct}%`;
  els.counterText.textContent = `${doneCount} / ${total}`;

  els.startBtn.disabled = state.isRunning || (total === 0 && !hasRawText) || (total > 0 && state.currentIndex >= total);
  els.pauseBtn.disabled = !state.isRunning;
  els.pauseBtn.textContent = state.isPaused ? "▶ Weiter" : "⏸ Pause";
  els.stopBtn.disabled = !state.isRunning;

  els.queueList.innerHTML = "";
  state.items.forEach((item, idx) => {
    const li = document.createElement("li");
    li.className = `queue-item ${item.status} ${idx === state.currentIndex ? "active" : ""}`;

    const iconMap = {
      pending: `${idx + 1}.`,
      running: "⏳",
      done: "✅",
      error: "❌"
    };

    const statusSpan = document.createElement("span");
    statusSpan.className = "item-status";
    statusSpan.textContent = iconMap[item.status] || `${idx + 1}.`;

    const textDiv = document.createElement("div");
    textDiv.className = "item-text";
    textDiv.textContent = item.text;
    textDiv.title = item.error ? `Fehler: ${item.error}` : item.text;

    li.appendChild(statusSpan);
    li.appendChild(textDiv);

    li.addEventListener("click", () => {
      if (state.isRunning) return;
      state.currentIndex = idx;
      saveState();
      render();
      setStatus(`Startpunkt auf Prompt #${idx + 1} gesetzt.`);
    });

    els.queueList.appendChild(li);
  });
}

function getRandomCooldownMs() {
  const min = Math.max(0, Number(els.minDelayInput.value) || 0);
  const max = Math.max(min, Number(els.maxDelayInput.value) || min);
  const sec = min + Math.random() * (max - min);
  return Math.round(sec * 1000);
}

async function sleepWithPauseCheck(ms) {
  const step = 250;
  let waited = 0;
  while (waited < ms) {
    if (!state.isRunning) return;
    while (state.isPaused && state.isRunning) {
      await new Promise((r) => setTimeout(r, 250));
    }
    await new Promise((r) => setTimeout(r, step));
    waited += step;
  }
}

async function runQueue() {
  if (state.isRunning) return;

  if (state.items.length === 0 && els.rawPromptsInput.value.trim().length > 0) {
    parsePrompts();
  }

  if (state.currentIndex >= state.items.length) return;

  state.minDelay = Number(els.minDelayInput.value) || 0;
  state.maxDelay = Number(els.maxDelayInput.value) || 0;
  state.timeoutSec = Number(els.timeoutInput.value) || 180;
  state.isRunning = true;
  state.isPaused = false;
  saveState();
  render();

  const tab = await getActiveTab();
  if (!tab?.id) {
    state.isRunning = false;
    setStatus("Fehler: Kein aktiver Tab gefunden.");
    render();
    return;
  }

  try {
    await ensureContentScript(tab.id);
  } catch (err) {
    state.isRunning = false;
    setStatus("Fehler beim Verbinden mit dem Tab – bitte Seite neu laden.");
    render();
    return;
  }

  while (state.isRunning && state.currentIndex < state.items.length) {
    while (state.isPaused && state.isRunning) {
      setStatus("Pausiert…");
      await new Promise((r) => setTimeout(r, 300));
    }
    if (!state.isRunning) break;

    const idx = state.currentIndex;
    const item = state.items[idx];
    item.status = "running";
    delete item.error;
    saveState();
    render();
    setStatus(`Sende & warte auf Prompt #${idx + 1} / ${state.items.length}…`);

    const response = await chrome.tabs.sendMessage(tab.id, {
      type: "RUN_PROMPT",
      prompt: item.text,
      timeoutMs: state.timeoutSec * 1000
    });

    if (!state.isRunning) {
      item.status = "pending";
      break;
    }

    if (response?.ok) {
      item.status = "done";
      state.currentIndex += 1;
      saveState();
      render();

      if (state.currentIndex < state.items.length && state.isRunning) {
        const cooldownMs = getRandomCooldownMs();
        setStatus(`Fertig. Cooldown (${(cooldownMs / 1000).toFixed(1)}s)…`);
        await sleepWithPauseCheck(cooldownMs);
      }
    } else {
      item.status = "error";
      item.error = response?.error || "Unbekannter Fehler";
      state.isRunning = false;
      saveState();
      render();
      setStatus(`Fehler bei #${idx + 1}: ${item.error}`);
      chrome.runtime.sendMessage({
        type: "NOTIFY",
        title: "AI Prompt Queue – Fehler",
        message: `Abbruch bei Prompt #${idx + 1}: ${item.error}`
      });
      return;
    }
  }

  const completedAll = state.currentIndex >= state.items.length && state.items.length > 0;
  state.isRunning = false;
  state.isPaused = false;
  await detachActiveTabDebugger();
  saveState();
  render();

  if (completedAll) {
    setStatus("Alle Prompts erfolgreich abgearbeitet!");
    chrome.runtime.sendMessage({
      type: "NOTIFY",
      title: "AI Prompt Queue – Fertig",
      message: `Alle ${state.items.length} Prompts wurden erfolgreich übergeben.`
    });
  } else {
    setStatus("Warteschlange gestoppt.");
  }
}

// Event-Listener
els.refreshPlatformBtn.addEventListener("click", detectPlatform);
els.parseBtn.addEventListener("click", parsePrompts);
els.rawPromptsInput.addEventListener("input", () => {
  state.rawText = els.rawPromptsInput.value;
  render();
});

els.fileInput.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const content = await file.text();
  els.rawPromptsInput.value = content;
  parsePrompts();
  e.target.value = "";
});

els.startBtn.addEventListener("click", runQueue);

els.pauseBtn.addEventListener("click", () => {
  if (!state.isRunning) return;
  state.isPaused = !state.isPaused;
  render();
  setStatus(state.isPaused ? "Pausiert…" : "Wird fortgesetzt…");
});

els.stopBtn.addEventListener("click", async () => {
  state.isRunning = false;
  state.isPaused = false;
  const tab = await getActiveTab();
  if (tab?.id) {
    chrome.tabs.sendMessage(tab.id, { type: "ABORT_PROMPT" }).catch(() => {});
  }
  await detachActiveTabDebugger();
  render();
  setStatus("Gestoppt.");
});

els.resetBtn.addEventListener("click", () => {
  if (state.isRunning) return;
  state.currentIndex = 0;
  state.items.forEach((i) => {
    i.status = "pending";
    delete i.error;
  });
  saveState();
  render();
  setStatus("Fortschritt zurückgesetzt.");
});

els.clearQueueBtn.addEventListener("click", () => {
  if (state.isRunning) return;
  state.items = [];
  state.currentIndex = 0;
  state.rawText = "";
  els.rawPromptsInput.value = "";
  saveState();
  render();
  setStatus("Warteschlange geleert.");
});

chrome.tabs.onActivated.addListener(detectPlatform);
chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.status === "complete") detectPlatform();
});

(async () => {
  await loadState();
  render();
  await detectPlatform();
})();
