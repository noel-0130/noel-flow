import { BadRequestException } from "@nestjs/common";
import { Schema } from "@tiptap/pm/model";
import type { Prisma } from "@prisma/client";

function choice(values: readonly (string | number | null)[]) {
  return (value: unknown) => {
    if (!values.some((option) => option === value))
      throw new RangeError("Invalid formatting");
  };
}

const alignment = {
  default: null,
  validate: choice([null, "left", "center", "right", "justify"]),
};

// Only document features supported by the issue editor may be persisted.
const schema = new Schema({
  nodes: {
    doc: { content: "block+" },
    paragraph: {
      group: "block",
      content: "inline*",
      attrs: { textAlign: alignment },
    },
    heading: {
      group: "block",
      content: "inline*",
      attrs: { level: { validate: choice([1, 2, 3]) }, textAlign: alignment },
    },
    blockquote: { group: "block", content: "block+" },
    codeBlock: {
      group: "block",
      content: "text*",
      marks: "",
      attrs: {
        language: {
          default: null,
          validate(value: unknown) {
            if (
              value !== null &&
              (typeof value !== "string" || !/^[a-z0-9_+-]{1,30}$/i.test(value))
            )
              throw new RangeError("Invalid code language");
          },
        },
      },
    },
    horizontalRule: { group: "block" },
    bulletList: { group: "block", content: "listItem+" },
    orderedList: {
      group: "block",
      content: "listItem+",
      attrs: {
        start: {
          default: 1,
          validate(value: number) {
            if (!Number.isSafeInteger(value) || value < 1 || value > 1_000_000)
              throw new RangeError("Invalid list start");
          },
        },
        type: {
          default: null,
          validate: choice([null, "1", "a", "A", "i", "I"]),
        },
      },
    },
    listItem: { content: "paragraph block*" },
    text: { group: "inline" },
    hardBreak: { inline: true, group: "inline" },
  },
  marks: {
    bold: {},
    italic: {},
    underline: {},
    strike: {},
    code: { excludes: "_" },
    textStyle: {
      attrs: {
        fontFamily: {
          default: null,
          validate: choice([null, "Arial", "Georgia", "monospace"]),
        },
        fontSize: {
          default: null,
          validate: choice([null, "12px", "14px", "16px", "18px", "24px"]),
        },
      },
    },
  },
});

export function readDescriptionDoc(value: Record<string, unknown>) {
  try {
    const pending: { node: unknown; depth: number }[] = [
      { node: value, depth: 0 },
    ];
    let count = 0;
    while (pending.length) {
      const { node, depth } = pending.pop()!;
      if (++count > 12000 || depth > 24)
        throw new RangeError("Document too complex");
      if (!node || typeof node !== "object" || Array.isArray(node))
        throw new RangeError("Invalid node");
      const content = (node as { content?: unknown }).content;
      if (content !== undefined) {
        if (!Array.isArray(content) || content.length > 12000)
          throw new RangeError("Invalid content");
        for (const child of content)
          pending.push({ node: child, depth: depth + 1 });
      }
    }
    const doc = schema.nodeFromJSON(value);
    if (doc.type !== schema.topNodeType || doc.marks.length)
      throw new RangeError("Invalid document root");
    doc.check();
    const text = doc.textBetween(0, doc.content.size, "\n", "\n");
    if (text.length > 5000) throw new RangeError("Description too long");
    return {
      description: text.trim() || null,
      descriptionDoc: JSON.parse(
        JSON.stringify(doc.toJSON()),
      ) as Prisma.InputJsonObject,
    };
  } catch {
    throw new BadRequestException(
      "Invalid description formatting or description exceeds 5000 characters",
    );
  }
}
