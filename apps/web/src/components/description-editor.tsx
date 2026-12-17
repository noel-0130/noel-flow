"use client";

import { useState } from "react";
import type { Editor, JSONContent } from "@tiptap/core";
import TextAlign from "@tiptap/extension-text-align";
import { FontFamily, FontSize, TextStyle } from "@tiptap/extension-text-style";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";

const fonts = ["Arial", "Georgia", "monospace"];
const sizes = ["12px", "14px", "16px", "18px", "24px"];
const extensions = [
  StarterKit.configure({
    heading: { levels: [1, 2, 3] },
    link: false,
    trailingNode: false,
  }),
  TextStyle,
  FontFamily,
  FontSize,
  TextAlign.configure({ types: ["heading", "paragraph"] }),
];

function plainDocument(text: string): JSONContent {
  return {
    type: "doc",
    content: text
      .split(/\r\n|\n|\r/)
      .map((line) =>
        line
          ? { type: "paragraph", content: [{ type: "text", text: line }] }
          : { type: "paragraph" },
      ),
  };
}

function formatState(editor: Editor) {
  return {
    heading: String(editor.getAttributes("heading").level ?? 0),
    font: String(editor.getAttributes("textStyle").fontFamily ?? ""),
    size: String(editor.getAttributes("textStyle").fontSize ?? ""),
    align: String(
      editor.getAttributes("heading").textAlign ??
        editor.getAttributes("paragraph").textAlign ??
        "left",
    ),
    underline: editor.isActive("underline"),
    strike: editor.isActive("strike"),
    quote: editor.isActive("blockquote"),
    code: editor.isActive("code"),
    canUndo: editor.can().undo(),
    canRedo: editor.can().redo(),
    bold: editor.isActive("bold"),
    italic: editor.isActive("italic"),
    bullets: editor.isActive("bulletList"),
    numbers: editor.isActive("orderedList"),
  };
}

export function DescriptionPreview({
  text,
  document,
}: {
  text: string;
  document: JSONContent | null;
}) {
  const editor = useEditor({
    immediatelyRender: false,
    editable: false,
    extensions,
    content: document ?? plainDocument(text),
    editorProps: { attributes: { class: "issue-description text-sm" } },
  });
  return editor ? (
    <EditorContent editor={editor} />
  ) : (
    <p className="whitespace-pre-wrap text-sm">{text}</p>
  );
}

type Props = {
  id: string;
  autoFocus?: boolean;
  text: string;
  document: JSONContent | null;
  onChange: (text: string, document: JSONContent) => void;
};

export function DescriptionEditor({
  id,
  text,
  document,
  onChange,
  autoFocus = false,
}: Props) {
  const [content] = useState(() => document ?? plainDocument(text));
  const editor = useEditor({
    immediatelyRender: false,
    autofocus: autoFocus,
    extensions,
    content,
    editorProps: {
      attributes: {
        id,
        role: "textbox",
        "aria-label": "Description",
        "aria-multiline": "true",
        class: "issue-description min-h-32 px-3 py-2 text-sm outline-none",
      },
      transformPastedHTML(html) {
        const parsed = new DOMParser().parseFromString(html, "text/html");
        for (const el of parsed.querySelectorAll<HTMLElement>("[style]")) {
          if (!fonts.includes(el.style.fontFamily))
            el.style.removeProperty("font-family");
          if (!sizes.includes(el.style.fontSize))
            el.style.removeProperty("font-size");
        }
        return parsed.body.innerHTML;
      },
    },
    onUpdate: ({ editor: current }) =>
      onChange(current.getText({ blockSeparator: "\n" }), current.getJSON()),
  });
  const selectedFormatting = useEditorState({
    editor,
    selector: ({ editor: current }) => (current ? formatState(current) : null),
  });

  if (!editor)
    return (
      <div
        aria-busy="true"
        className="min-h-40 rounded-lg border border-zinc-200"
      />
    );
  const state = selectedFormatting ?? formatState(editor);
  const buttons: {
    label: string;
    active?: boolean;
    disabled?: boolean;
    display: React.ReactNode;
    action: () => boolean;
  }[] = [
    {
      label: "Undo",
      disabled: !state.canUndo,
      display: (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="size-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M9 14 4 9l5-5M4 9h11a5 5 0 0 1 0 10h-2" />
        </svg>
      ),
      action: () => editor.chain().focus().undo().run(),
    },
    {
      label: "Redo",
      disabled: !state.canRedo,
      display: (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="size-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="m15 14 5-5-5-5m5 5H9a5 5 0 0 0 0 10h2" />
        </svg>
      ),
      action: () => editor.chain().focus().redo().run(),
    },
    {
      label: "Underline",
      active: state.underline,
      display: <u>U</u>,
      action: () => editor.chain().focus().toggleUnderline().run(),
    },
    {
      label: "Strikethrough",
      active: state.strike,
      display: <s>S</s>,
      action: () => editor.chain().focus().toggleStrike().run(),
    },
    {
      label: "Inline code",
      active: state.code,
      display: "< >",
      action: () => editor.chain().focus().toggleCode().run(),
    },
    {
      label: "Code block",
      display: "Code",
      action: () => editor.chain().focus().toggleCodeBlock().run(),
    },
    {
      label: "Quote",
      active: state.quote,
      display: "Quote",
      action: () => editor.chain().focus().toggleBlockquote().run(),
    },
    {
      label: "Divider",
      display: (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="size-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M4 12h16" />
        </svg>
      ),
      action: () => editor.chain().focus().setHorizontalRule().run(),
    },
    {
      label: "Clear formatting",
      display: "Clear format",
      action: () => editor.chain().focus().unsetAllMarks().clearNodes().run(),
    },
    {
      label: "Bold",
      active: state.bold,
      display: <b>B</b>,
      action: () => editor.chain().focus().toggleBold().run(),
    },
    {
      label: "Italic",
      active: state.italic,
      display: <i>I</i>,
      action: () => editor.chain().focus().toggleItalic().run(),
    },
    {
      label: "Bulleted list",
      active: state.bullets,
      display: (
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="size-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M9 6h11M9 12h11M9 18h11M4 6h.1M4 12h.1M4 18h.1" />
        </svg>
      ),
      action: () => editor.chain().focus().toggleBulletList().run(),
    },
    {
      label: "Numbered list",
      active: state.numbers,
      display: "1. List",
      action: () => editor.chain().focus().toggleOrderedList().run(),
    },
  ];
  return (
    <div className="overflow-hidden rounded-lg border border-zinc-300 bg-white focus-within:border-indigo-500">
      <div
        role="group"
        aria-label="Description formatting"
        className="flex flex-wrap items-center gap-1 border-b border-zinc-200 bg-zinc-50 p-1.5 text-xs text-zinc-700 [&_select]:rounded [&_select]:p-1"
      >
        <select
          aria-label="Paragraph style"
          value={state.heading}
          onChange={(e) => {
            const level = Number(e.target.value) as 0 | 1 | 2 | 3;
            if (level) editor.chain().focus().setHeading({ level }).run();
            else editor.chain().focus().setParagraph().run();
          }}
        >
          <option value="0">Paragraph</option>
          {[1, 2, 3].map((v) => (
            <option key={v} value={v}>
              Heading {v}
            </option>
          ))}
        </select>
        <select
          aria-label="Font family"
          value={state.font}
          onChange={(e) => {
            if (e.target.value)
              editor.chain().focus().setFontFamily(e.target.value).run();
            else editor.chain().focus().unsetFontFamily().run();
          }}
        >
          <option value="">Default font</option>
          {fonts.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
        <select
          aria-label="Font size"
          value={state.size}
          onChange={(e) => {
            if (e.target.value)
              editor.chain().focus().setFontSize(e.target.value).run();
            else editor.chain().focus().unsetFontSize().run();
          }}
        >
          <option value="">Default size</option>
          {sizes.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
        {buttons.map(({ label, active, disabled, display, action }) => (
          <button
            key={label}
            type="button"
            aria-label={label}
            title={label}
            aria-pressed={active}
            disabled={disabled}
            className="min-w-7 rounded px-1.5 py-1 hover:bg-zinc-200 disabled:opacity-40 aria-pressed:bg-indigo-100 aria-pressed:text-indigo-800"
            onMouseDown={(event) => event.preventDefault()}
            onClick={action}
          >
            {display}
          </button>
        ))}
        <select
          aria-label="Text alignment"
          value={state.align}
          onChange={(e) =>
            editor.chain().focus().setTextAlign(e.target.value).run()
          }
        >
          <option value="left">Align left</option>
          <option value="center">Center</option>
          <option value="right">Align right</option>
          <option value="justify">Justify</option>
        </select>
      </div>
      <EditorContent editor={editor} />
      {text.length > 5000 && (
        <p role="alert" className="px-3 pb-2 text-xs text-red-600">
          Description exceeds 5,000 characters.
        </p>
      )}
    </div>
  );
}
