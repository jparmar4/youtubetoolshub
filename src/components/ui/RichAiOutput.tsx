import React from "react";

function renderInlineEmphasis(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-bold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return part;
  });
}

const KNOWN_PLAIN_HEADINGS =
  /^(Executive Summary|Core Thesis|Key Takeaways|Key Figures & Benchmarks|Actionable Next Steps|Module Overview|Key Terminology Glossary|Review Questions|Chronological Study Notes)$/i;

/**
 * Safely renders plain/Markdown AI output into structured headings, bullet
 * rows, and bold inline emphasis without raw `**` or `#` artifacts.
 */
export default function RichAiOutput({
  content,
  className = "",
}: {
  content: string;
  className?: string;
}) {
  const lines = content.split(/\r?\n/);

  return (
    <div className={`space-y-2.5 text-sm leading-relaxed text-slate-800 ${className}`}>
      {lines.map((rawLine, idx) => {
        const line = rawLine.trim();
        if (!line) {
          return <div key={idx} className="h-1" aria-hidden="true" />;
        }

        const hashHeadingMatch = line.match(/^#{1,4}\s+(.+)$/);
        const boldLineMatch = line.match(/^\*\*([^*]+)\*\*:?$/);
        const plainKnownHeading =
          !line.startsWith("-") &&
          !line.startsWith("•") &&
          !line.startsWith("*") &&
          KNOWN_PLAIN_HEADINGS.test(line);

        if (hashHeadingMatch || boldLineMatch || plainKnownHeading) {
          const headingText = (
            hashHeadingMatch?.[1] ||
            boldLineMatch?.[1] ||
            line
          )
            .replace(/\*\*/g, "")
            .trim();
          return (
            <h4
              key={idx}
              className="text-sm sm:text-[15px] font-black text-slate-900 pt-2.5 first:pt-0 border-b border-slate-100 pb-1 font-outfit"
            >
              {headingText}
            </h4>
          );
        }

        const bulletMatch = line.match(/^(?:[-•*]|\d+\.)\s+(.+)$/);
        if (bulletMatch) {
          const isNumbered = /^\d+\.\s+/.test(line);
          const prefix = isNumbered ? line.match(/^(\d+\.)/)?.[1] : "•";
          return (
            <div key={idx} className="flex items-start gap-2.5 pl-1">
              <span
                className={`shrink-0 font-black ${
                  isNumbered ? "text-purple-700 text-xs mt-0.5 min-w-4" : "text-purple-600"
                }`}
                aria-hidden="true"
              >
                {prefix}
              </span>
              <div className="text-slate-700 leading-relaxed min-w-0">
                {renderInlineEmphasis(bulletMatch[1])}
              </div>
            </div>
          );
        }

        return (
          <p key={idx} className="text-slate-700 leading-relaxed">
            {renderInlineEmphasis(line)}
          </p>
        );
      })}
    </div>
  );
}
