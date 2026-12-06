// AI Prompt Queue - Content Script (Hybrid DOM + Trusted Input Submit & MutationObserver)

(() => {
  if (window.__AI_PROMPT_QUEUE_INITIALIZED__) return;
  window.__AI_PROMPT_QUEUE_INITIALIZED__ = true;

  let activeCancelFn = null;

  function getParentOrHost(node) {
    if (!node) return null;
    if (node.parentElement) return node.parentElement;
    const root = node.getRootNode && node.getRootNode();
    if (root && root instanceof ShadowRoot && root.host) {
      return root.host;
    }
    return null;
  }

  function querySelectorAllDeep(selector, root = document) {
    const results = [];
    try {
      results.push(...root.querySelectorAll(selector));
    } catch (_) {
      // Ungültigen Selektor überspringen
    }

    const allNodes = root.querySelectorAll("*");
    for (const node of allNodes) {
      if (node.shadowRoot) {
        results.push(...querySelectorAllDeep(selector, node.shadowRoot));
      }
    }
    return results;
  }

  function isElementVisible(el) {
    if (!el || !el.isConnected) return false;
    const style = window.getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") {
      return false;
    }
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function isButtonEnabled(btn) {
    if (!btn) return false;
    if (btn.disabled) return false;
    if (btn.getAttribute("aria-disabled") === "true") return false;
    const style = window.getComputedStyle(btn);
    if (style.pointerEvents === "none") return false;
    return true;
  }

  function findFirstVisible(selectors, root = document) {
    for (const selector of selectors) {
      const candidates = querySelectorAllDeep(selector, root);
      for (const el of candidates) {
        if (isElementVisible(el)) return el;
      }
    }
    return null;
  }

  function getInputText(el) {
    if (!el) return "";
    if (el.tagName === "TEXTAREA" || el.tagName === "INPUT") {
      return (el.value || "").trim();
    }
    return (el.innerText || el.textContent || "").trim();
  }

  function setInputValue(el, text) {
    el.focus();

    if (el.tagName === "TEXTAREA" || el.tagName === "INPUT") {
      const proto = el.tagName === "TEXTAREA"
        ? window.HTMLTextAreaElement.prototype
        : window.HTMLInputElement.prototype;
      const nativeSetter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
      if (nativeSetter) {
        nativeSetter.call(el, text);
      } else {
        el.value = text;
      }
      el.dispatchEvent(new InputEvent("input", {
        bubbles: true,
        composed: true,
        inputType: "insertText",
        data: text
      }));
      el.dispatchEvent(new Event("change", { bubbles: true, composed: true }));
      el.dispatchEvent(new KeyboardEvent("keyup", { key: " ", bubbles: true, composed: true }));
      return;
    }

    if (el.isContentEditable) {
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(el);
      selection.removeAllRanges();
      selection.addRange(range);

      const inserted = document.execCommand("insertText", false, text);
      if (!inserted) {
        el.textContent = text;
        el.dispatchEvent(new InputEvent("input", {
          bubbles: true,
          composed: true,
          cancelable: true,
          inputType: "insertText",
          data: text
        }));
      }
    }
  }

  function simulateHumanClick(btn) {
    if (!btn) return;
    if (typeof btn.focus === "function") {
      btn.focus();
    }
    const rect = btn.getBoundingClientRect();
    const clientX = rect.left + rect.width / 2;
    const clientY = rect.top + rect.height / 2;
    const commonOpts = {
      bubbles: true,
      cancelable: true,
      composed: true,
      view: window,
      clientX,
      clientY,
      button: 0,
      buttons: 1
    };

    try {
      btn.dispatchEvent(new PointerEvent("pointerdown", { ...commonOpts, pointerId: 1, pointerType: "mouse", isPrimary: true }));
    } catch (_) {}
    btn.dispatchEvent(new MouseEvent("mousedown", commonOpts));
    try {
      btn.dispatchEvent(new PointerEvent("pointerup", { ...commonOpts, pointerId: 1, pointerType: "mouse", isPrimary: true, buttons: 0 }));
    } catch (_) {}
    btn.dispatchEvent(new MouseEvent("mouseup", { ...commonOpts, buttons: 0 }));
    btn.dispatchEvent(new MouseEvent("click", { ...commonOpts, buttons: 0 }));
    if (typeof btn.click === "function") {
      btn.click();
    }
  }

  function simulateEnterKey(inputEl) {
    inputEl.focus();
    const enterOpts = {
      key: "Enter",
      code: "Enter",
      keyCode: 13,
      which: 13,
      bubbles: true,
      cancelable: true,
      composed: true
    };
    inputEl.dispatchEvent(new KeyboardEvent("keydown", enterOpts));
    inputEl.dispatchEvent(new KeyboardEvent("keypress", enterOpts));
    inputEl.dispatchEvent(new KeyboardEvent("keyup", enterOpts));
  }

  function isExcludedControlButton(btn) {
    const label = (
      (btn.getAttribute("aria-label") || "") + " " +
      (btn.getAttribute("title") || "") + " " +
      (btn.innerText || "")
    ).toLowerCase();

    if (btn.getAttribute("role") === "switch") return true;
    const badWords = [
      "clear", "löschen", "entfernen", "close", "schließen",
      "settings", "einstellungen", "add", "hinzufügen", "upload",
      "attach", "anhängen", "model", "modell", "aspect", "format"
    ];
    return badWords.some((w) => label.includes(w));
  }

  function findPromptContainer(inputEl) {
    let node = getParentOrHost(inputEl);
    let bestContainer = null;

    for (let depth = 0; depth < 12 && node && node !== document.body; depth++) {
      const rect = node.getBoundingClientRect();
      if (rect.height > window.innerHeight * 0.7) break;

      const interactive = querySelectorAllDeep('button, [role="button"]', node).filter(isElementVisible);
      if (interactive.length > 0) {
        bestContainer = node;
        if (interactive.length >= 2) {
          return node;
        }
      }
      node = getParentOrHost(node);
    }

    return bestContainer;
  }

  function findGeometricBottomRightButton(inputEl) {
    const inputRect = inputEl.getBoundingClientRect();
    if (inputRect.width === 0 || inputRect.height === 0) return null;

    const allInteractive = querySelectorAllDeep('button, [role="button"], [tabindex="0"]').filter((el) => {
      if (el === inputEl) return false;
      if (!isElementVisible(el)) return false;
      if (!isButtonEnabled(el)) return false;
      if (isExcludedControlButton(el)) return false;

      const r = el.getBoundingClientRect();
      if (r.width < 18 || r.width > 90 || r.height < 18 || r.height > 90) return false;

      const cx = r.left + r.width * 0.5;
      const cy = r.top + r.height * 0.5;

      if (cx < inputRect.left + inputRect.width * 0.55) return false;
      if (cx > inputRect.right + 48) return false;
      if (cy < inputRect.top + inputRect.height * 0.45) return false;
      if (cy > inputRect.bottom + 110) return false;

      return true;
    });

    if (allInteractive.length === 0) return null;

    allInteractive.sort((a, b) => {
      const ra = a.getBoundingClientRect();
      const rb = b.getBoundingClientRect();
      return (rb.bottom + rb.right) - (ra.bottom + ra.right);
    });

    return allInteractive[0];
  }

  function findSubmitButton(inputEl, adapter) {
    const container = findPromptContainer(inputEl);
    if (container) {
      const scopedBtn = findFirstVisible(adapter.submitSelectors, container);
      if (scopedBtn && isButtonEnabled(scopedBtn) && !isExcludedControlButton(scopedBtn)) {
        return scopedBtn;
      }
    }

    const directBtn = findFirstVisible(adapter.submitSelectors, document);
    if (directBtn && isButtonEnabled(directBtn) && !isExcludedControlButton(directBtn)) {
      return directBtn;
    }

    if (adapter.preferLocalBottomRightButton) {
      const geoBtn = findGeometricBottomRightButton(inputEl);
      if (geoBtn) return geoBtn;
    }

    return null;
  }

  function hasActiveGenerationIndicator(adapter) {
    if (findFirstVisible(adapter.stopSelectors)) {
      return true;
    }

    if (Array.isArray(adapter.generatingTextPatterns)) {
      const statusNodes = querySelectorAllDeep('[role="status"], [aria-live], p, span, div');
      for (const node of statusNodes) {
        if (node.children.length > 2) continue;
        if (!isElementVisible(node)) continue;
        const txt = (node.textContent || "").trim().toLowerCase();
        if (txt.length > 0 && txt.length < 90) {
          if (adapter.generatingTextPatterns.some((pat) => txt.includes(pat))) {
            return true;
          }
        }
      }
    }

    return false;
  }

  async function waitForSubmitButtonReady(inputEl, adapter, maxWaitMs = 1500) {
    const start = Date.now();
    while (Date.now() - start < maxWaitMs) {
      const btn = findSubmitButton(inputEl, adapter);
      if (btn && isButtonEnabled(btn)) return btn;
      await new Promise((r) => setTimeout(r, 150));
    }
    return findSubmitButton(inputEl, adapter);
  }

  function isPromptSubmitted(inputEl, adapter, cleanOrig) {
    if (!inputEl.isConnected) return true;
    const currentInput = getInputText(inputEl);
    if (currentInput.length === 0 || currentInput !== cleanOrig) return true;
    if (hasActiveGenerationIndicator(adapter)) return true;
    return false;
  }

  async function submitAndVerify(inputEl, adapter, originalPrompt) {
    const cleanOrig = originalPrompt.trim();

    // Stufe 1: Klassischer DOM-Klick (funktioniert direkt auf Gemini, ChatGPT, Claude)
    const btn = await waitForSubmitButtonReady(inputEl, adapter, 1500);
    if (btn) {
      simulateHumanClick(btn);
      const t1 = Date.now();
      while (Date.now() - t1 < 1400) {
        await new Promise((r) => setTimeout(r, 200));
        if (isPromptSubmitted(inputEl, adapter, cleanOrig)) {
          return { submitted: true, method: "dom-button" };
        }
      }
    } else {
      simulateEnterKey(inputEl);
      await new Promise((r) => setTimeout(r, 900));
      if (isPromptSubmitted(inputEl, adapter, cleanOrig)) {
        return { submitted: true, method: "dom-enter" };
      }
    }

    // Stufe 2: Echter Browser-Input (isTrusted: true) über Background-Worker für Google Flow / Wiz
    const trustedResp = await chrome.runtime.sendMessage({
      type: "TRUSTED_FILL_AND_SUBMIT",
      prompt: originalPrompt
    });

    if (trustedResp && trustedResp.ok) {
      const t2 = Date.now();
      while (Date.now() - t2 < 2500) {
        await new Promise((r) => setTimeout(r, 250));
        if (isPromptSubmitted(inputEl, adapter, cleanOrig)) {
          return { submitted: true, method: "trusted-cdp" };
        }
      }
    }

    const debugInfo = trustedResp?.error
      ? trustedResp.error
      : btn
        ? `Button "${btn.getAttribute("aria-label") || btn.innerText?.trim() || "ohne Label"}" reagierte nicht`
        : "Kein aktiver Senden-Button gefunden";

    return { submitted: false, debugInfo };
  }

  function waitForGenerationComplete(adapter, timeoutMs) {
    return new Promise((resolve, reject) => {
      const startTime = Date.now();
      let lastMutationTime = Date.now();
      let sawGenerationActivity = hasActiveGenerationIndicator(adapter);
      let settled = false;

      const observer = new MutationObserver((mutations) => {
        for (const m of mutations) {
          if (m.type === "childList" || m.type === "characterData" || m.type === "attributes") {
            lastMutationTime = Date.now();
            sawGenerationActivity = true;
            break;
          }
        }
      });

      observer.observe(document.body, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: ["disabled", "aria-disabled", "aria-busy", "aria-label", "class", "src"]
      });

      const cleanup = () => {
        settled = true;
        observer.disconnect();
        clearInterval(intervalId);
        activeCancelFn = null;
      };

      activeCancelFn = () => {
        if (!settled) {
          cleanup();
          reject(new Error("ABORTED_BY_USER"));
        }
      };

      const intervalId = setInterval(() => {
        if (settled) return;

        const now = Date.now();
        const elapsed = now - startTime;

        if (elapsed > timeoutMs) {
          cleanup();
          reject(new Error("TIMEOUT"));
          return;
        }

        const isGenerating = hasActiveGenerationIndicator(adapter);
        if (isGenerating) {
          sawGenerationActivity = true;
          lastMutationTime = now;
          return;
        }

        if (elapsed < 3500) return;

        const quietDuration = now - lastMutationTime;
        const requiredQuiet = sawGenerationActivity
          ? adapter.quietWindowMs
          : Math.max(adapter.quietWindowMs, 6500);

        if (quietDuration >= requiredQuiet) {
          cleanup();
          resolve({ elapsedMs: elapsed, sawGenerationActivity });
        }
      }, 450);
    });
  }

  async function executeSinglePrompt(promptText, timeoutMs) {
    if (activeCancelFn) {
      activeCancelFn();
    }

    const adapter = window.getActivePromptAdapter();
    const inputEl = findFirstVisible(adapter.inputSelectors);

    if (!inputEl) {
      throw new Error(`Kein Eingabefeld auf "${adapter.name}" gefunden.`);
    }

    setInputValue(inputEl, promptText);

    const submitCheck = await submitAndVerify(inputEl, adapter, promptText);
    if (!submitCheck.submitted) {
      throw new Error(`Prompt eingefügt, aber nicht abgeschickt (${submitCheck.debugInfo}).`);
    }

    const result = await waitForGenerationComplete(adapter, timeoutMs);
    return {
      adapterName: adapter.name,
      ...result
    };
  }

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message?.type === "PING_ADAPTER") {
      const adapter = window.getActivePromptAdapter();
      const inputEl = findFirstVisible(adapter.inputSelectors);
      const submitBtn = inputEl ? findSubmitButton(inputEl, adapter) : null;
      sendResponse({
        ok: true,
        adapterId: adapter.id,
        adapterName: adapter.name,
        hasInput: Boolean(inputEl),
        hasSubmit: Boolean(submitBtn)
      });
      return false;
    }

    if (message?.type === "GET_TARGET_COORDS") {
      const adapter = window.getActivePromptAdapter();
      const inputEl = findFirstVisible(adapter.inputSelectors);
      if (!inputEl) {
        sendResponse({ ok: false });
        return false;
      }
      inputEl.scrollIntoView({ block: "nearest", inline: "nearest" });
      const inRect = inputEl.getBoundingClientRect();
      const submitBtn = findSubmitButton(inputEl, adapter);
      let submitCoords = null;
      if (submitBtn) {
        submitBtn.scrollIntoView({ block: "nearest", inline: "nearest" });
        const bRect = submitBtn.getBoundingClientRect();
        submitCoords = {
          x: bRect.left + bRect.width * 0.5,
          y: bRect.top + bRect.height * 0.5
        };
      }
      sendResponse({
        ok: true,
        input: {
          x: inRect.left + Math.min(28, inRect.width * 0.25),
          y: inRect.top + Math.min(24, inRect.height * 0.5)
        },
        submit: submitCoords
      });
      return false;
    }

    if (message?.type === "RUN_PROMPT") {
      executeSinglePrompt(message.prompt, message.timeoutMs || 180000)
        .then((info) => sendResponse({ ok: true, info }))
        .catch((err) => sendResponse({ ok: false, error: err.message || String(err) }));
      return true;
    }

    if (message?.type === "ABORT_PROMPT") {
      if (activeCancelFn) {
        activeCancelFn();
      }
      sendResponse({ ok: true });
      return false;
    }

    return false;
  });
})();
