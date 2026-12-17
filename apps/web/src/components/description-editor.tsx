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

const toolbarPaths = {
  undo: "M9 14 4 9l5-5M4 9h11a5 5 0 0 1 0 10h-2",
  redo: "m15 14 5-5-5-5m5 5H9a5 5 0 0 0 0 10h2",
  bold: "M7 4h6a4 4 0 0 1 0 8H7m0-8v16h7a4 4 0 0 0 0-8H7",
  italic: "M11 4h8M5 20h8m3-16L8 20",
  underline: "M6 4v7a6 6 0 0 0 12 0V4M5 21h14",
  strike:
    "M4 12h16M17 7c-.8-2-2.8-3-5-3-3 0-5 1.5-5 4 0 2 1.8 3 5 4s5 2 5 4c0 2.5-2 4-5 4-2.4 0-4.6-1-5.5-3",
  inlineCode: "m8 6-6 6 6 6m8-12 6 6-6 6m-2-14-4 16",
  bullets: "M9 6h11M9 12h11M9 18h11M4 6h.1M4 12h.1M4 18h.1",
  numbers:
    "M10 6h10M10 12h10M10 18h10M4 4h1v4m-2 3a2 2 0 0 1 3 1.5c0 1-1.5 2-3 3.5h3",
  quote: "M11 16H4v-5a5 5 0 0 1 5-5M20 16h-7v-5a5 5 0 0 1 5-5M4 11h7v5m2-5h7v5",
  codeBlock: "M3 5h18v14H3zM8 9l-3 3 3 3m8-6 3 3-3 3m-3-6-2 6",
  divider: "M4 12h16",
  clear:
    "m6 15 9-10a2 2 0 0 1 3 0l3 3a2 2 0 0 1 0 3l-9 9H9l-3-3a1.5 1.5 0 0 1 0-2Zm5-5 6 6m-5 4h9",
} as const;

type ToolbarControl = {
  label: string;
  icon: keyof typeof toolbarPaths;
  active?: boolean;
  disabled?: boolean;
  action: () => boolean;
};

function ToolbarButton({
  label,
  icon,
  active,
  disabled,
  action,
}: ToolbarControl) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      aria-pressed={active}
      disabled={disabled}
      onMouseDown={(event) => event.preventDefault()}
      onClick={action}
      className="inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-md text-zinc-600 transition-colors hover:bg-zinc-200/70 hover:text-zinc-950 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-indigo-600 disabled:cursor-not-allowed disabled:text-zinc-300 disabled:hover:bg-transparent aria-pressed:bg-indigo-100 aria-pressed:text-indigo-800 sm:size-8"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="size-4"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d={toolbarPaths[icon]} />
      </svg>
    </button>
  );
}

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
    codeBlock: editor.isActive("codeBlock"),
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
        class:
          "issue-description min-h-36 px-4 py-3 text-sm leading-relaxed outline-none",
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
  const groups: { label: string; controls: ToolbarControl[] }[] = [
    {
      label: "History",
      controls: [
        {
          label: "Undo",
          icon: "undo",
          disabled: !state.canUndo,
          action: () => editor.chain().focus().undo().run(),
        },
        {
          label: "Redo",
          icon: "redo",
          disabled: !state.canRedo,
          action: () => editor.chain().focus().redo().run(),
        },
      ],
    },
    {
      label: "Text formatting",
      controls: [
        {
          label: "Bold",
          icon: "bold",
          active: state.bold,
          action: () => editor.chain().focus().toggleBold().run(),
        },
        {
          label: "Italic",
          icon: "italic",
          active: state.italic,
          action: () => editor.chain().focus().toggleItalic().run(),
        },
        {
          label: "Underline",
          icon: "underline",
          active: state.underline,
          action: () => editor.chain().focus().toggleUnderline().run(),
        },
        {
          label: "Strikethrough",
          icon: "strike",
          active: state.strike,
          action: () => editor.chain().focus().toggleStrike().run(),
        },
        {
          label: "Inline code",
          icon: "inlineCode",
          active: state.code,
          action: () => editor.chain().focus().toggleCode().run(),
        },
      ],
    },
    {
      label: "Lists",
      controls: [
        {
          label: "Bulleted list",
          icon: "bullets",
          active: state.bullets,
          action: () => editor.chain().focus().toggleBulletList().run(),
        },
        {
          label: "Numbered list",
          icon: "numbers",
          active: state.numbers,
          action: () => editor.chain().focus().toggleOrderedList().run(),
        },
      ],
    },
    {
      label: "Blocks",
      controls: [
        {
          label: "Quote",
          icon: "quote",
          active: state.quote,
          action: () => editor.chain().focus().toggleBlockquote().run(),
        },
        {
          label: "Code block",
          icon: "codeBlock",
          active: state.codeBlock,
          action: () => editor.chain().focus().toggleCodeBlock().run(),
        },
        {
          label: "Divider",
          icon: "divider",
          action: () => editor.chain().focus().setHorizontalRule().run(),
        },
        {
          label: "Clear formatting",
          icon: "clear",
          action: () =>
            editor.chain().focus().unsetAllMarks().clearNodes().run(),
        },
      ],
    },
  ];
  return (
    <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm focus-within:border-indigo-400 focus-within:ring-2 focus-within:ring-indigo-100">
      <div
        role="group"
        aria-label="Description formatting"
        className="border-b border-zinc-200 bg-zinc-50/90 text-xs font-medium text-zinc-700 [&_select]:h-9 [&_select]:max-w-full [&_select]:rounded-md [&_select]:border [&_select]:border-zinc-200 [&_select]:bg-white [&_select]:px-2 [&_select]:hover:border-zinc-300 [&_select]:focus-visible:-outline-offset-2 sm:[&_select]:h-8"
      >
        <div className="flex min-w-0 flex-wrap items-center gap-1.5 px-2 py-1.5">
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
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-zinc-200/80 px-2 py-1.5">
          {groups.map((group) => (
            <div
              key={group.label}
              role="group"
              aria-label={group.label}
              className="flex items-center gap-0.5 border-r border-zinc-200 pr-2 last:border-r-0 last:pr-0"
            >
              {group.controls.map((control) => (
                <ToolbarButton key={control.label} {...control} />
              ))}
            </div>
          ))}
        </div>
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
