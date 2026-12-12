const SAFE_URL = /^(https?:\/\/|mailto:|\/|#)/i;
const INLINE_MARKDOWN = /\*\*\*(.+?)\*\*\*|\*\*(.+?)\*\*|\*(.+?)\*|\[([^\]]+)\]\(([^)\s]+)\)/g;

const escapeHtml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

function inlineToHtml(text: string): string {
  let html = "";
  let cursor = 0;
  const pattern = new RegExp(INLINE_MARKDOWN);
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text))) {
    const index = match.index;
    html += escapeHtml(text.slice(cursor, index));
    if (match[1] !== undefined) html += `<strong><em>${inlineToHtml(match[1])}</em></strong>`;
    else if (match[2] !== undefined) html += `<strong>${inlineToHtml(match[2])}</strong>`;
    else if (match[3] !== undefined) html += `<em>${inlineToHtml(match[3])}</em>`;
    else if (match[5] && SAFE_URL.test(match[5])) html += `<a href="${escapeHtml(match[5])}">${inlineToHtml(match[4] ?? "")}</a>`;
    else html += escapeHtml(match[0]);
    cursor = index + match[0].length;
  }
  return html + escapeHtml(text.slice(cursor));
}

export function markdownToEditorHtml(source: string): string {
  return source.replace(/\r\n/g, "\n").split(/\n{2,}/).map((block) => block.trim()).filter(Boolean).map((block) => {
    const lines = block.split("\n");
    if (block.startsWith("### ")) return `<h3>${inlineToHtml(block.slice(4))}</h3>`;
    if (block.startsWith("## ")) return `<h2>${inlineToHtml(block.slice(3))}</h2>`;
    if (lines.every((line) => line.startsWith(">"))) {
      return `<blockquote>${inlineToHtml(lines.map((line) => line.replace(/^>\s?/, "")).join(" "))}</blockquote>`;
    }
    if (lines.every((line) => /^[-*]\s+/.test(line))) {
      return `<ul>${lines.map((line) => `<li>${inlineToHtml(line.replace(/^[-*]\s+/, ""))}</li>`).join("")}</ul>`;
    }
    if (lines.every((line) => /^\d+[.)]\s+/.test(line))) {
      return `<ol>${lines.map((line) => `<li>${inlineToHtml(line.replace(/^\d+[.)]\s+/, ""))}</li>`).join("")}</ol>`;
    }
    const image = /^!\[([^\]]*)\]\((\S+?)\)$/.exec(block);
    if (image && SAFE_URL.test(image[2])) return `<p><img src="${escapeHtml(image[2])}" alt="${escapeHtml(image[1])}"></p>`;
    return `<p>${lines.map(inlineToHtml).join("<br>")}</p>`;
  }).join("");
}

function serializeChildren(node: Node): string {
  return Array.from(node.childNodes, serializeNode).join("");
}

function serializeList(element: Element, marker: (index: number) => string): string {
  const items = Array.from(element.children)
    .filter((child) => child.tagName === "LI")
    .map((item, index) => `${marker(index)} ${serializeChildren(item).trim()}`);
  return items.length ? `\n\n${items.join("\n")}\n\n` : "";
}

function serializeNode(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent ?? "";
  if (node.nodeType !== Node.ELEMENT_NODE) return "";

  const element = node as HTMLElement;
  const content = serializeChildren(element);
  switch (element.tagName) {
    case "SCRIPT":
    case "STYLE":
      return "";
    case "BR":
      return "\n";
    case "STRONG":
    case "B":
      return `**${content}**`;
    case "EM":
    case "I":
      return `*${content}*`;
    case "A": {
      const href = element.getAttribute("href") ?? "";
      return SAFE_URL.test(href) ? `[${content}](${href})` : content;
    }
    case "IMG": {
      const src = element.getAttribute("src") ?? "";
      return SAFE_URL.test(src) ? `![${element.getAttribute("alt") ?? ""}](${src})` : "";
    }
    case "H2":
      return `\n\n## ${content.trim()}\n\n`;
    case "H3":
      return `\n\n### ${content.trim()}\n\n`;
    case "BLOCKQUOTE":
      return `\n\n${content.trim().split(/\n+/).map((line) => line.trim()).filter(Boolean).map((line) => `> ${line}`).join("\n")}\n\n`;
    case "UL":
      return serializeList(element, () => "-");
    case "OL":
      return serializeList(element, (index) => `${index + 1}.`);
    case "P":
    case "DIV":
      return `\n\n${content.trim()}\n\n`;
    case "LI":
      return content;
    default:
      return content;
  }
}

export function editorHtmlToMarkdown(html: string): string {
  const doc = new DOMParser().parseFromString(html, "text/html");
  return serializeChildren(doc.body)
    .replace(/\u00a0/g, " ")
    .replace(/\r\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
