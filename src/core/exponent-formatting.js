const raised = { "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹", "-": "⁻", "−": "⁻", "+": "⁺", "(": "⁽", ")": "⁾" };
const lowered = { "0": "₀", "1": "₁", "2": "₂", "3": "₃", "4": "₄", "5": "₅", "6": "₆", "7": "₇", "8": "₈", "9": "₉", "-": "₋", "−": "₋", "+": "₊", "(": "₍", ")": "₎" };

function clipboardDocument(html, Parser) {
  return new Parser().parseFromString(/<html\b/i.test(html) ? html : `<html><body>${html}</body></html>`, "text/html");
}

// This is a warning, not a rewrite: the exact same text can mean subtraction.
export function possibleLostExponents(text) {
  return [...String(text).matchAll(/\b\d+(?:\.\d+)?[ \t]*[×x][ \t]*10[-−]\d+\b/gu)]
    .map(match => ({ text: match[0], start: match.index, end: match.index + match[0].length }));
}

// HTML-only clipboard fallback. Read inert nodes; never insert clipboard HTML.
export function plainTextFromClipboardHtml(html, Parser = globalThis.DOMParser) {
  if (!html || !Parser) return "";
  const doc = clipboardDocument(html, Parser);
  function read(node) {
    if (node.nodeType === 3) return node.textContent;
    const tag = node.nodeName?.toLowerCase();
    if (["script", "style", "head", "iframe", "object", "embed"].includes(tag)) return "";
    if (tag === "br") return "\n";
    const text = [...node.childNodes].map(read).join("");
    return text + (/^(?:p|div|li|h[1-6]|tr)$/.test(tag) ? "\n" : /^(?:td|th)$/.test(tag) ? "\t" : "");
  }
  return read(doc.body?.childNodes.length ? doc.body : doc.documentElement).replace(/[\n\t]+$/, "");
}

// Preserve plain-text spacing and only change characters whose numeric
// superscript formatting is explicitly present in matching clipboard HTML.
export function numericSuperscriptsFromClipboard(plain, html, Parser = globalThis.DOMParser) {
  return numericScriptsFromClipboard(plain, html, { Parser });
}

export function numericScriptsFromClipboard(plain, html, { Parser = globalThis.DOMParser, includeSubscripts = false, includeLetters = false } = {}) {
  if (!plain || !html || !Parser) return null;
  const doc = clipboardDocument(html, Parser);
  const htmlCharacters = [];
  let nextRun = 0;
  function visit(node, script = "", run = 0) {
    if (node.nodeType === 3) {
      for (const char of node.textContent) if (!/\s/u.test(char)) htmlCharacters.push({ char, script, run });
      return;
    }
    const tag = node.nodeName?.toLowerCase();
    if (["script", "style", "head", "iframe", "object", "embed"].includes(tag)) return;
    const style = node.getAttribute?.("style") || "";
    const vertical = /vertical-align\s*:\s*(super|sub|baseline)\b/i.exec(style)?.[1]?.toLowerCase();
    const ownScript = vertical || (tag === "sup" ? "super" : tag === "sub" ? "sub" : "");
    const active = ownScript === "baseline" ? "" : ownScript || script;
    const activeRun = active && ownScript ? ++nextRun : run;
    for (const child of node.childNodes || []) visit(child, active, activeRun);
  }
  visit(doc.body?.childNodes.length ? doc.body : doc.documentElement);
  const characters = [...plain], positions = [];
  characters.forEach((char, index) => { if (!/\s/u.test(char)) positions.push(index); });
  if (positions.length !== htmlCharacters.length) return null;
  if (positions.some((position, index) => characters[position] !== htmlCharacters[index].char)) return null;
  let preserved = 0;
  for (let index = 0; index < positions.length;) {
    const start = index;
    const { script, run } = htmlCharacters[start];
    const map = script === "super" ? raised : includeSubscripts && script === "sub" ? lowered : null;
    index++;
    if (!map) continue;
    while (index < positions.length && htmlCharacters[index].script === script && htmlCharacters[index].run === run) index++;
    const offset = positions[start];
    const end = positions[index - 1] + 1;
    const scriptText = characters.slice(offset, end).join("");
    const hasLetters = /\p{L}/u.test(scriptText);
    if (includeLetters && hasLetters && /^[\p{L}\p{M}\d+−() -]+$/u.test(scriptText)) {
      characters.fill("", offset, end);
      characters[offset] = (script === "super" ? "^{" : "_{") + scriptText + "}";
      preserved += index - start;
    } else if (!includeLetters || !hasLetters) {
      for (let position = offset; position < end; position++) {
        const converted = map[characters[position]];
        if (converted) { characters[position] = converted; preserved++; }
      }
    }
  }
  return preserved ? { text: characters.join(""), preserved } : null;
}
