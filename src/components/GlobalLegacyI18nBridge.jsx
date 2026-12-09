import { useEffect } from 'react';
import { lookupLegacyUiEnglish } from '../utils/globalI18n.js';

/*
 * Compatibility bridge for older React views without language props.
 * Primary UI should still use explicit locale-aware components. This bridge
 * translates ONLY known, exact-match UI strings in DOM labels/text/attributes.
 * Never send data to an API, never use machine-generated guesses, and never
 * modify input values, persisted data or rich/editor/user-generated content.
 *
 * New changes are incremental (MutationObserver + animation-frame batching),
 * avoiding recurring full-page sweeps on Android and low-power devices.
 */
const DO_NOT_TRANSLATE = [
  '[data-i18n-ignore]', '[translate="no"]', '.notranslate',
  '[contenteditable]', '[role="textbox"]', '.ql-editor', '.ProseMirror',
  '.tiptap', '.markdown-body', '.rich-text-content', '[data-user-content]',
  '.cm-editor', '.monaco-editor',
  // User-generated student names, question bodies, notices and documents.
  '.f4a-score-student', '.hrp-student-hero h2', '.hrp-notices article h3',
  '.hrp-notices article p', '.a4-activity-copy strong', '.lcs-arcade-title',
  '.qb-question-text', '.student-fullname', '.student-name',
  '.tc-paper', '.textcare-document', '.textcare-sheet', '.tc-preview-paper',
  '.document-preview',
].join(',');
const EXCLUDED_ELEMENTS = new Set([
  'SCRIPT','STYLE','NOSCRIPT','TEXTAREA','PRE','CODE','SVG','MATH','IFRAME',
  'CANVAS','VIDEO','AUDIO'
]);
const LABEL_ATTRIBUTES = ['placeholder','aria-label','title','alt'];
// Display-only migration: do not rename routes, CSS classes, storage keys,
// filenames, account identities, user content, URLs or original news text.
const BRAND_DATA_EXCLUSIONS = [
  'article', 'tbody', 'td', '[data-user-content]', '[data-student-id]',
  '.student-name', '.student-fullname', '.teacher-name', '.user-name',
  '.brian-newswire__story strong', '.news-g4-reader', '.newsroom-v824-reader-article',
  '.qb-question-text', '.document-preview', 'pre', 'code', 'script', 'style',
  '[contenteditable]', '[role="textbox"]', 'textarea', 'input'
].join(',');
const BRAND_UI = 'header, nav, footer, button, label, h1, h2, h3, h4, [role="button"], [role="menuitem"], [role="tab"], [role="status"], [role="alert"], .app-title, .app-name, .brian-newswire__label';
function displayBrand(value, element, knownLabel = false, attribute = false) {
  if (typeof value !== 'string' || !/brian/i.test(value)) return value;
  if (!attribute && element?.closest?.(BRAND_DATA_EXCLUSIONS)) return value;
  // Keep literal URLs and email addresses unchanged even in labels.
  const pieces = value.split(/((?:https?:\/\/|www\.)[^\s<>]+|[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}|\besl-brian\.vercel\.app\b)/gi);
  return pieces.map((part, index) => {
    if (index % 2) return part;
    let next = part.replace(/@brian(?:verse|\.universe)?\b/gi, '@augustverse')
      .replace(/\b(?:esl\s+brian|brian\s+english(?:\s+studio)?|brianverse)\b/gi, 'AUGUSTVERSE')
      .replace(/\brian\s+(?=newswire\b|newsroom\b|team\b|focus\b|board\b|textlab\b|attendance\b|gradebook\b|bomb\b|family\b|instant\b|classroom\b|question\b|resource\b|activity\b|studio\b|ai\b|hub\b|music\b|challenge\b)/gi, 'AUGUSTVERSE ');
    if (knownLabel || attribute || element?.closest?.(BRAND_UI) || element?.tagName === 'TITLE') {
      next = next.replace(/(?<![\w@-])brian(?![\w-])/gi, 'AUGUSTVERSE');
    }
    return next;
  }).join('');
}
const textMemory = new WeakMap();
const attributesMemory = new WeakMap();
function eligible(element) {
  if (!element || element.closest?.(DO_NOT_TRANSLATE)) return false;
  if (EXCLUDED_ELEMENTS.has(element.tagName)) return false;
  // Without an explicit value, <option>'s displayed text is its form value.
  // Changing it may corrupt class/subject/purpose selection and persistence.
  if (element.tagName === 'OPTION' && !element.hasAttribute('value')) return false;
  return true;
}

function localizedContent(original, translation) {
  const leading = original.match(/^\s*/)?.[0] || '';
  const trailing = original.match(/\s*$/)?.[0] || '';
  return leading + translation + trailing;
}

function updateText(node, language) {
  if (!node || !node.parentElement || !eligible(node.parentElement)) return;
  const visible = node.nodeValue || '';
  const previous = textMemory.get(node);
  let source = visible;
  if (previous && visible === previous.display) source = previous.source;
  const normalized = source.trim();
  if (!normalized) return;
  const english = lookupLegacyUiEnglish(normalized);
  const localized = language === 'en' && english != null ? localizedContent(source, english) : source;
  const next = displayBrand(localized, node.parentElement, english != null);
  if (visible !== next) node.nodeValue = next;
  if (next !== source) textMemory.set(node, { source, display: next });
  else textMemory.delete(node);
}

function updateAttribute(element, attr, language) {
  // Textarea content is user data, but its placeholder is static UI.
  if (!(element.tagName === 'TEXTAREA' && attr === 'placeholder') && !eligible(element)) return;
  if (!element.hasAttribute(attr) || element.closest?.(DO_NOT_TRANSLATE)) return;
  const value = element.getAttribute(attr) || '';
  const state = attributesMemory.get(element);
  const remembered = state?.get(attr);
  const source = remembered && remembered.display === value ? remembered.source : value;
  const english = lookupLegacyUiEnglish(source.trim());
  const localized = language === 'en' && english != null ? localizedContent(source, english) : source;
  const next = displayBrand(localized, element, english != null, true);
  if (value !== next) element.setAttribute(attr, next);
  if (next !== source) {
    const map = state || new Map();
    map.set(attr, { source, display: next });
    if (!state) attributesMemory.set(element, map);
  } else if (state) state.delete(attr);
}

function syncSubtree(root, language) {
  if (!root) return;
  if (root.nodeType === 3) { updateText(root, language); return; }
  if (root.nodeType !== 1 && root.nodeType !== 9) return;
  if (root.nodeType === 1) {
    if (!eligible(root)) {
      if (root.tagName === 'TEXTAREA') updateAttribute(root, 'placeholder', language);
      return;
    }
    LABEL_ATTRIBUTES.forEach(attr => updateAttribute(root, attr, language));
  }
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const item = walker.currentNode;
    if (item.nodeType === 3) updateText(item, language);
    else if (item.nodeType === 1) {
      if (item.tagName === 'TEXTAREA') updateAttribute(item, 'placeholder', language);
      else if (eligible(item)) LABEL_ATTRIBUTES.forEach(attr => updateAttribute(item, attr, language));
    }
  }
}

export default function GlobalLegacyI18nBridge({ language = 'vi' }) {
  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return undefined;
    let frame = 0;
    const pending = new Set();
    // Also covers portals outside .app-shell, such as drawers and dialogs.
    syncSubtree(document.body, language);
    const title = document.querySelector('head > title');
    if (title) syncSubtree(title, language);
    const schedule = node => {
      if (node) pending.add(node);
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        const candidates = [...pending];
        pending.clear();
        // Do not rescan a node already covered by a newly added ancestor.
        for (const item of candidates) {
          if (!item.isConnected) continue;
          if (candidates.some(other => other !== item && other.nodeType === 1 && other.contains?.(item))) continue;
          syncSubtree(item, language);
        }
      });
    };
    const observer = new MutationObserver(changes => {
      for (const change of changes) {
        if (change.type === 'characterData') schedule(change.target);
        else if (change.type === 'attributes') schedule(change.target);
        else if (change.type === 'childList') {
          for (const node of change.addedNodes) schedule(node);
        }
      }
    });
    observer.observe(document.body, {
      childList: true, characterData: true, subtree: true,
      attributes: true, attributeFilter: LABEL_ATTRIBUTES,
    });
    if (title) observer.observe(title, { childList: true, characterData: true, subtree: true });
    return () => {
      observer.disconnect();
      if (frame) window.cancelAnimationFrame(frame);
      pending.clear();
    };
  }, [language]);
  return null;
}
