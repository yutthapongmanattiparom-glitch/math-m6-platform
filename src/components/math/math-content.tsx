import React from "react";
import katex from "katex";
import { cn } from "@/lib/utils";

interface MathContentProps {
  content: string;
  className?: string;
}

type TopSegment =
  | { type: "text"; value: string }
  | { type: "blockMath"; value: string };

function renderKatexHtml(latex: string, displayMode: boolean): string {
  return katex.renderToString(latex, {
    displayMode,
    throwOnError: false,
    strict: false,
    trust: false,
  });
}

/**
 * Splits content into top-level text and multi-line block math ($$...$$) segments
 * BEFORE line-by-line Markdown parsing so multi-line LaTeX blocks remain intact.
 */
function splitTopLevelBlocks(input: string): TopSegment[] {
  const normalized = input.replace(/\r\n/g, "\n");
  const segments: TopSegment[] = [];
  let cursor = 0;

  while (cursor < normalized.length) {
    const openIndex = normalized.indexOf("$$", cursor);
    if (openIndex === -1) {
      if (cursor < normalized.length) {
        segments.push({ type: "text", value: normalized.slice(cursor) });
      }
      break;
    }

    if (openIndex > cursor) {
      segments.push({ type: "text", value: normalized.slice(cursor, openIndex) });
    }

    const closeIndex = normalized.indexOf("$$", openIndex + 2);
    if (closeIndex === -1) {
      // Unclosed $$: treat as plain text rather than breaking rendering
      segments.push({ type: "text", value: normalized.slice(openIndex) });
      break;
    }

    const latex = normalized.slice(openIndex + 2, closeIndex).trim();
    if (latex.length > 0) {
      segments.push({ type: "blockMath", value: latex });
    }
    cursor = closeIndex + 2;
  }

  return segments;
}

/**
 * Renders inline text with $...$ KaTeX math and **bold** formatting.
 * Unmatched single $ signs are preserved safely as plain text.
 */
function renderInlineText(text: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  let i = 0;
  let buffer = "";
  let tokenIndex = 0;

  const flushBuffer = () => {
    if (buffer.length > 0) {
      nodes.push(
        renderBoldAndImageSegments(buffer, `${keyPrefix}-b-${tokenIndex++}`)
      );
      buffer = "";
    }
  };

  while (i < text.length) {
    const ch = text[i];

    // Escaped dollar sign \$
    if (ch === "\\" && text[i + 1] === "$") {
      buffer += "$";
      i += 2;
      continue;
    }

    // Inline math $...$ (single $ only)
    if (ch === "$" && text[i + 1] !== "$") {
      let closeIdx = -1;
      for (let j = i + 1; j < text.length; j += 1) {
        if (text[j] === "\\" && text[j + 1] === "$") {
          j += 1;
          continue;
        }
        if (text[j] === "$" && text[j + 1] !== "$") {
          closeIdx = j;
          break;
        }
      }

      if (closeIdx !== -1 && closeIdx > i + 1) {
        const latex = text.slice(i + 1, closeIdx).trim();
        if (latex.length > 0) {
          flushBuffer();
          const html = renderKatexHtml(latex, false);
          nodes.push(
            <span
              key={`${keyPrefix}-m-${tokenIndex++}`}
              className="inline-block align-middle"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
          i = closeIdx + 1;
          continue;
        }
      }
    }

    buffer += ch;
    i += 1;
  }

  flushBuffer();
  return nodes;
}

function isSafeImageSrc(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  if (
    trimmed.startsWith("/api/lessons/files/") ||
    trimmed.startsWith("/images/")
  ) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

const STANDALONE_IMAGE_RE = /^!\[([^\]]*)\]\(([^)\s]+)\)$/;

function renderBoldAndImageSegments(
  text: string,
  keyPrefix: string
): React.ReactNode {
  const parts = text.split(/(!\[[^\]]*\]\([^)\s]+\)|\*\*[^*]+\*\*)/g);
  if (parts.length === 1) {
    return text;
  }

  return parts.map((part, idx) => {
    const imgMatch = STANDALONE_IMAGE_RE.exec(part);
    if (imgMatch) {
      const alt = (imgMatch[1] ?? "").trim();
      const src = (imgMatch[2] ?? "").trim();
      if (isSafeImageSrc(src)) {
        return (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={`${keyPrefix}-img-${idx}`}
            src={src}
            alt={alt || "รูปภาพประกอบบทเรียน"}
            loading="lazy"
            className="my-2 inline-block max-h-[420px] max-w-full rounded-xl border border-border bg-white object-contain shadow-xs"
          />
        );
      }
      return <React.Fragment key={`${keyPrefix}-${idx}`}>{part}</React.Fragment>;
    }

    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={`${keyPrefix}-${idx}`} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={`${keyPrefix}-${idx}`}>{part}</React.Fragment>;
  });
}

function renderMarkdownLines(text: string, blockKey: string): React.ReactNode[] {
  const lines = text.split("\n");
  const elements: React.ReactNode[] = [];
  let listItems: React.ReactNode[] = [];

  const flushList = (keySuffix: number) => {
    if (listItems.length > 0) {
      elements.push(
        <ul
          key={`${blockKey}-ul-${keySuffix}`}
          className="my-2 list-disc space-y-1 pl-6"
        >
          {listItems}
        </ul>
      );
      listItems = [];
    }
  };

  lines.forEach((rawLine, index) => {
    const line = rawLine.trimEnd();
    const trimmed = line.trim();

    if (trimmed === "") {
      flushList(index);
      return;
    }

    if (trimmed === "---") {
      flushList(index);
      elements.push(
        <hr key={`${blockKey}-hr-${index}`} className="my-4 border-border" />
      );
      return;
    }

    const standaloneImg = STANDALONE_IMAGE_RE.exec(trimmed);
    if (standaloneImg) {
      const alt = (standaloneImg[1] ?? "").trim();
      const src = (standaloneImg[2] ?? "").trim();
      if (isSafeImageSrc(src)) {
        flushList(index);
        elements.push(
          <figure
            key={`${blockKey}-fig-${index}`}
            className="my-4 flex flex-col items-center gap-2"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={src}
              alt={alt || "รูปภาพประกอบบทเรียน"}
              loading="lazy"
              className="max-h-[520px] w-auto max-w-full rounded-xl border border-border bg-white object-contain shadow-xs"
            />
            {alt ? (
              <figcaption className="text-center text-xs text-muted-foreground">
                {alt}
              </figcaption>
            ) : null}
          </figure>
        );
        return;
      }
    }

    if (trimmed.startsWith("### ")) {
      flushList(index);
      elements.push(
        <h3
          key={`${blockKey}-h3-${index}`}
          className="mt-4 mb-1.5 text-base font-semibold text-foreground"
        >
          {renderInlineText(trimmed.slice(4), `${blockKey}-h3-${index}`)}
        </h3>
      );
      return;
    }

    if (trimmed.startsWith("## ")) {
      flushList(index);
      elements.push(
        <h2
          key={`${blockKey}-h2-${index}`}
          className="mt-5 mb-2 text-lg font-semibold text-foreground"
        >
          {renderInlineText(trimmed.slice(3), `${blockKey}-h2-${index}`)}
        </h2>
      );
      return;
    }

    if (trimmed.startsWith("# ")) {
      flushList(index);
      elements.push(
        <h1
          key={`${blockKey}-h1-${index}`}
          className="mt-5 mb-2.5 text-xl font-bold text-foreground"
        >
          {renderInlineText(trimmed.slice(2), `${blockKey}-h1-${index}`)}
        </h1>
      );
      return;
    }

    if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
      listItems.push(
        <li key={`${blockKey}-li-${index}`} className="leading-relaxed">
          {renderInlineText(trimmed.slice(2), `${blockKey}-li-${index}`)}
        </li>
      );
      return;
    }

    flushList(index);
    elements.push(
      <p key={`${blockKey}-p-${index}`} className="my-2 leading-relaxed">
        {renderInlineText(line, `${blockKey}-p-${index}`)}
      </p>
    );
  });

  flushList(lines.length);
  return elements;
}

export function MathContent({ content, className }: MathContentProps) {
  if (!content.trim()) {
    return null;
  }

  const segments = splitTopLevelBlocks(content);

  return (
    <div className={cn("text-foreground", className)}>
      {segments.map((segment, index) => {
        if (segment.type === "blockMath") {
          const html = renderKatexHtml(segment.value, true);
          return (
            <div
              key={`block-${index}`}
              className="my-3 overflow-x-auto py-1"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          );
        }

        return (
          <React.Fragment key={`text-${index}`}>
            {renderMarkdownLines(segment.value, `seg-${index}`)}
          </React.Fragment>
        );
      })}
    </div>
  );
}
