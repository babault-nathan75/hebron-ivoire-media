import { useEffect, useRef, useState } from "react";
import { useCloudinaryUpload } from "@/lib/cloudinary";
import { ArticleBody } from "@/components/site/ArticleBody";
import { Bold, Heading2, Heading3, Image as ImageIcon, Italic, Link2, List, ListOrdered, LoaderCircle, Paperclip, Quote } from "lucide-react";
import { toast } from "sonner";
import { editorHtmlToMarkdown, markdownToEditorHtml } from "./richTextMarkup";

type Props = { label: string; value: string; onChange: (value: string) => void; rows?: number; placeholder?: string; footer?: React.ReactNode; required?: boolean };
type Tab = "write" | "preview";

const SAFE_URL = /^(https?:\/\/|mailto:|\/|#)/i;
const escapeHtml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

/** Visual rich-text editor that stores the article's existing Markdown format. */
export function RichTextField({ label, value, onChange, rows = 16, placeholder, footer, required = true }: Props) {
  const editor = useRef<HTMLDivElement>(null);
  const files = useRef<HTMLInputElement>(null);
  const savedRange = useRef<Range | null>(null);
  const syncedValue = useRef<string | null>(null);
  const lastTab = useRef<Tab>("preview");
  const [tab, setTab] = useState<Tab>("write");
  const [busy, setBusy] = useState(false);
  const [activeFormats, setActiveFormats] = useState({ bold: false, italic: false });
  const uploadFile = useCloudinaryUpload();

  useEffect(() => {
    if (tab === "write" && editor.current && (lastTab.current !== "write" || syncedValue.current !== value)) {
      editor.current.innerHTML = markdownToEditorHtml(value);
      syncedValue.current = value;
    }
    lastTab.current = tab;
  }, [tab, value]);

  useEffect(() => {
    const updateFormats = () => {
      const selection = window.getSelection();
      const inEditor = Boolean(selection?.anchorNode && editor.current?.contains(selection.anchorNode));
      setActiveFormats({
        bold: inEditor && document.queryCommandState("bold"),
        italic: inEditor && document.queryCommandState("italic"),
      });
    };
    document.addEventListener("selectionchange", updateFormats);
    return () => document.removeEventListener("selectionchange", updateFormats);
  }, []);

  function rememberSelection() {
    const selection = window.getSelection();
    const range = selection?.rangeCount ? selection.getRangeAt(0) : null;
    savedRange.current = range && editor.current?.contains(range.commonAncestorContainer) ? range.cloneRange() : null;
  }

  function restoreSelection() {
    const el = editor.current;
    if (!el) return;
    el.focus();
    const range = savedRange.current;
    if (range && el.contains(range.commonAncestorContainer)) {
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
    }
    savedRange.current = null;
  }

  function syncBody() {
    const el = editor.current;
    if (!el) return;
    const body = editorHtmlToMarkdown(el.innerHTML);
    if (body.length > 100_000) {
      el.innerHTML = markdownToEditorHtml(syncedValue.current ?? "");
      toast.error("Le texte ne peut pas dépasser 100 000 caractères.");
      return;
    }
    if (body !== syncedValue.current) {
      syncedValue.current = body;
      onChange(body);
    }
  }

  function runCommand(command: string, commandValue?: string) {
    restoreSelection();
    if (!document.execCommand(command, false, commandValue)) {
      toast.error("La mise en forme n’a pas pu être appliquée.");
      return;
    }
    setActiveFormats({
      bold: document.queryCommandState("bold"),
      italic: document.queryCommandState("italic"),
    });
    syncBody();
  }

  function runInlineCommand(command: "bold" | "italic") {
    restoreSelection();
    const selection = window.getSelection();
    if (selection?.isCollapsed) {
      const anchor = selection.anchorNode;
      const element = anchor?.nodeType === Node.ELEMENT_NODE ? anchor as Element : anchor?.parentElement;
      const block = element?.closest("p, div, li, blockquote, h2, h3");
      if (block && editor.current?.contains(block) && block.textContent?.trim()) {
        const range = document.createRange();
        range.selectNodeContents(block);
        selection.removeAllRanges();
        selection.addRange(range);
      }
    }
    runCommand(command);
  }

  function insertHtml(html: string) {
    restoreSelection();
    if (!document.execCommand("insertHTML", false, html)) {
      toast.error("Le contenu n’a pas pu être inséré.");
      return false;
    }
    syncBody();
    return true;
  }

  function addLink() {
    const url = window.prompt("Adresse du lien (https://…)");
    if (!url) return;
    const safeUrl = url.trim();
    if (!SAFE_URL.test(safeUrl)) return void toast.error("Utilisez une adresse https:// ou mailto: valide.");

    const selectedText = Boolean(savedRange.current && !savedRange.current.collapsed && editor.current?.contains(savedRange.current.commonAncestorContainer));
    if (selectedText) runCommand("createLink", safeUrl);
    else insertHtml(`<a href="${escapeHtml(safeUrl)}">texte du lien</a>`);
  }

  function addEmbed() {
    const url = window.prompt("Adresse d’une vidéo YouTube, d’une vidéo ou d’un audio (https://…)");
    if (!url) return;
    const safeUrl = url.trim();
    if (!/^https:\/\//i.test(safeUrl)) return void toast.error("Utilisez une adresse https:// valide.");
    insertHtml(`<br><br>${escapeHtml(safeUrl)}<br><br>`);
  }

  async function upload(file?: File) {
    if (!file) return;
    setBusy(true);
    try {
      const { url, kind } = await uploadFile(file);
      const html = kind === "image"
        ? `<br><br><img src="${escapeHtml(url)}" alt="Légende de l’image"><br><br>`
        : `<br><br>${escapeHtml(url)}<br><br>`;
      if (insertHtml(html)) toast.success(kind === "image" ? "Image insérée." : kind === "video" ? "Vidéo insérée." : "Audio inséré.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Échec du téléversement.");
    } finally {
      setBusy(false);
      if (files.current) files.current.value = "";
    }
  }

  const Btn = ({ title, onClick, children, active = false }: { title: string; onClick: () => void; children: React.ReactNode; active?: boolean }) => (
    <button
      type="button"
      title={title}
      aria-label={title}
      aria-pressed={active}
      className={active ? "is-active" : ""}
      onMouseDown={(event) => { event.preventDefault(); rememberSelection(); }}
      onClick={onClick}
      disabled={tab === "preview"}
    >{children}</button>
  );

  return (
    <div className="adm-field">
      <span>{label}</span>
      <div className="rt">
        <div className="rt-bar">
          <Btn title="Intertitre" onClick={() => runCommand("formatBlock", "<h2>")}><Heading2 size={16} /></Btn>
          <Btn title="Sous-titre" onClick={() => runCommand("formatBlock", "<h3>")}><Heading3 size={16} /></Btn>
          <Btn title="Gras" active={activeFormats.bold} onClick={() => runInlineCommand("bold")}><Bold size={16} /></Btn>
          <Btn title="Italique" active={activeFormats.italic} onClick={() => runInlineCommand("italic")}><Italic size={16} /></Btn>
          <Btn title="Citation" onClick={() => runCommand("formatBlock", "<blockquote>")}><Quote size={16} /></Btn>
          <Btn title="Liste à puces" onClick={() => runCommand("insertUnorderedList")}><List size={16} /></Btn>
          <Btn title="Liste numérotée" onClick={() => runCommand("insertOrderedList")}><ListOrdered size={16} /></Btn>
          <Btn title="Lien" onClick={addLink}><Link2 size={16} /></Btn>
          <span className="rt-sep" />
          <Btn title="Téléverser une image, une vidéo ou un audio" onClick={() => files.current?.click()}>{busy ? <LoaderCircle className="spin" size={16} /> : <ImageIcon size={16} />}</Btn>
          <Btn title="Intégrer YouTube / un lien vidéo ou audio" onClick={addEmbed}><Paperclip size={16} /></Btn>
          <div className="rt-tabs">
            <button type="button" className={tab === "write" ? "on" : ""} onClick={() => setTab("write")}>Écrire</button>
            <button type="button" className={tab === "preview" ? "on" : ""} onClick={() => setTab("preview")}>Aperçu</button>
          </div>
        </div>
        {tab === "write"
          ? <div
              key="write"
              ref={editor}
              className="rt-editor adm-body"
              contentEditable
              suppressContentEditableWarning
              role="textbox"
              aria-label={label}
              aria-multiline="true"
              aria-required={required}
              aria-invalid={required && value.trim().length < 10}
              data-placeholder={placeholder}
              style={{ minHeight: `${Math.max(320, rows * 24)}px` }}
              onInput={syncBody}
            />
          : <div key="preview" className="rt-preview">{value.trim() ? <ArticleBody source={value} /> : <p className="adm-muted">Rien à prévisualiser pour l’instant.</p>}</div>}
        <input ref={files} type="file" accept="image/*,video/*,audio/*" hidden onChange={(e) => void upload(e.target.files?.[0])} />
      </div>
      {footer}
    </div>
  );
}
