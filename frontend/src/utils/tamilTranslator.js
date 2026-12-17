import { v1Api } from "../api/v1Client";

const SUPPORTED_LANGS = new Set(["en", "ta", "te", "kn", "ml", "hi"]);
const originalTextMap = new WeakMap();
const originalAttrMap = new WeakMap();
const clientCache = new Map(); // key: `${lang}:${text}` -> translated

let currentLang = "en";
let observer = null;
let flushTimer = null;

function shouldSkipText(text) {
  const t = String(text || "").trim();
  if (!t || t.length > 500) return true;
  if (/^[\d\s.,:%₹$+\-/]+$/.test(t)) return true;
  if (/^[a-f0-9]{24}$/i.test(t)) return true;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t)) return true;
  if (/^https?:\/\//i.test(t)) return true;
  return false;
}

function collectNodes(root) {
  const textNodes = [];
  const attrElements = [];
  if (!root) return { textNodes, attrElements };
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  let node = walker.nextNode();
  while (node) {
    if (node.nodeType === Node.TEXT_NODE) {
      const parentTag = node.parentElement?.tagName;
      if (parentTag !== "SCRIPT" && parentTag !== "STYLE" && !node.parentElement?.closest("[data-no-translate='true']")) {
        if (!originalTextMap.has(node)) originalTextMap.set(node, node.nodeValue);
        textNodes.push(node);
      }
    } else if (node.nodeType === Node.ELEMENT_NODE && !node.closest("[data-no-translate='true']")) {
      if (!originalAttrMap.has(node)) {
        originalAttrMap.set(node, {
          placeholder: node.getAttribute("placeholder"),
          title: node.getAttribute("title"),
        });
      }
      attrElements.push(node);
    }
    node = walker.nextNode();
  }
  return { textNodes, attrElements };
}

async function translatePage(lang) {
  if (typeof document === "undefined") return;
  const { textNodes, attrElements } = collectNodes(document.body);

  if (lang === "en") {
    for (const n of textNodes) {
      const orig = originalTextMap.get(n);
      if (orig !== undefined && n.nodeValue !== orig) n.nodeValue = orig;
    }
    for (const el of attrElements) {
      const orig = originalAttrMap.get(el);
      if (!orig) continue;
      for (const attr of ["placeholder", "title"]) {
        if (orig[attr] && el.getAttribute(attr) !== orig[attr]) {
          el.setAttribute(attr, orig[attr]);
        }
      }
    }
    return;
  }

  const pendingTexts = new Set();
  for (const n of textNodes) {
    const orig = originalTextMap.get(n);
    const trimmed = String(orig || "").trim();
    if (shouldSkipText(trimmed)) continue;
    const key = `${lang}:${trimmed}`;
    if (clientCache.has(key)) {
      const translated = orig.replace(trimmed, clientCache.get(key));
      if (n.nodeValue !== translated) n.nodeValue = translated;
    } else {
      pendingTexts.add(trimmed);
    }
  }
  for (const el of attrElements) {
    const orig = originalAttrMap.get(el);
    if (!orig) continue;
    for (const attr of ["placeholder", "title"]) {
      const val = orig[attr];
      if (!val || shouldSkipText(val)) continue;
      const key = `${lang}:${val.trim()}`;
      if (clientCache.has(key)) {
        el.setAttribute(attr, clientCache.get(key));
      } else {
        pendingTexts.add(val.trim());
      }
    }
  }

  if (pendingTexts.size === 0) return;

  const list = Array.from(pendingTexts);
  for (let i = 0; i < list.length; i += 45) {
    const chunk = list.slice(i, i + 45);
    try {
      const res = await v1Api.translateTexts({ texts: chunk, sourceLang: "en", targetLang: lang });
      const translations = res?.translations || [];
      chunk.forEach((src, idx) => {
        if (translations[idx]) clientCache.set(`${lang}:${src}`, translations[idx]);
      });
    } catch {
      // Graceful fallback: leave original English text
    }
  }

  if (currentLang === lang) {
    for (const n of textNodes) {
      const orig = originalTextMap.get(n);
      const trimmed = String(orig || "").trim();
      const hit = clientCache.get(`${lang}:${trimmed}`);
      if (hit) {
        const translated = orig.replace(trimmed, hit);
        if (n.nodeValue !== translated) n.nodeValue = translated;
      }
    }
    for (const el of attrElements) {
      const orig = originalAttrMap.get(el);
      if (!orig) continue;
      for (const attr of ["placeholder", "title"]) {
        const val = orig[attr];
        const hit = val ? clientCache.get(`${lang}:${val.trim()}`) : null;
        if (hit) el.setAttribute(attr, hit);
      }
    }
  }
}

export function getSavedLanguage() {
  try {
    const saved = localStorage.getItem("gramya.lang");
    return SUPPORTED_LANGS.has(saved) ? saved : "en";
  } catch {
    return "en";
  }
}

export function applyLanguage(lang) {
  currentLang = SUPPORTED_LANGS.has(lang) ? lang : "en";
  try {
    localStorage.setItem("gramya.lang", currentLang);
  } catch {
    // ignore
  }
  if (typeof document === "undefined") return;
  document.documentElement.lang = currentLang;

  if (observer) observer.disconnect();
  translatePage(currentLang);

  if (currentLang !== "en") {
    observer = new MutationObserver(() => {
      clearTimeout(flushTimer);
      flushTimer = setTimeout(() => {
        if (currentLang !== "en") translatePage(currentLang);
      }, 120);
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }
}

export function getCurrentLanguage() {
  return currentLang;
}
