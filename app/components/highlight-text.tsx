"use client";

import React from "react";

interface HighlightTextProps {
  text: string;
  query?: string;
}

/** Highlights matching search tokens safely using React elements (no dangerouslySetInnerHTML). */
export function HighlightText({ text, query }: HighlightTextProps) {
  const trimmed = (query ?? "").trim();
  if (!trimmed || !text) {
    return <>{text}</>;
  }

  const tokens = Array.from(
    new Set(
      trimmed
        .split(/\s+/)
        .map((t) => t.trim())
        .filter((t) => t.length >= 2)
    )
  );
  if (tokens.length === 0) {
    return <>{text}</>;
  }

  const escaped = tokens.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const regex = new RegExp(`(${escaped.join("|")})`, "gi");
  const parts = text.split(regex);

  return (
    <>
      {parts.map((part, idx) =>
        idx % 2 === 1 ? (
          <mark
            key={idx}
            className="rounded bg-amber-200/80 px-0.5 text-slate-900"
          >
            {part}
          </mark>
        ) : (
          <React.Fragment key={idx}>{part}</React.Fragment>
        )
      )}
    </>
  );
}
