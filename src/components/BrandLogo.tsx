"use client";

interface BrandLogoProps {
  slug: string;
  name: string;
}

export function BrandLogo({ slug, name }: BrandLogoProps) {
  switch (slug) {
    case "zara":
      return (
        <div
          aria-label={name}
          className="flex h-9 w-16 shrink-0 items-center justify-center border border-[var(--border-hairline)] bg-[var(--bg-sheet)] px-1.5"
        >
          <svg
            viewBox="0 0 88 26"
            className="h-4 w-full text-[var(--ink-primary)]"
            fill="currentColor"
            aria-hidden="true"
          >
            <text
              x="44"
              y="20"
              textAnchor="middle"
              fontFamily="Georgia, 'Times New Roman', serif"
              fontWeight="700"
              fontSize="21"
              letterSpacing="-1.5"
            >
              ZARA
            </text>
          </svg>
        </div>
      );

    case "hm":
      return (
        <div
          aria-label={name}
          className="flex h-9 w-16 shrink-0 items-center justify-center border border-[var(--border-hairline)] bg-[var(--bg-sheet)] px-1.5"
        >
          <svg
            viewBox="0 0 76 28"
            className="h-5 w-full text-[var(--ink-primary)]"
            fill="currentColor"
            aria-hidden="true"
          >
            <text
              x="38"
              y="21"
              textAnchor="middle"
              fontFamily="Georgia, serif"
              fontStyle="italic"
              fontWeight="700"
              fontSize="20"
              letterSpacing="-0.5"
            >
              H&amp;M
            </text>
          </svg>
        </div>
      );

    case "uniqlo":
      return (
        <div
          aria-label={name}
          className="flex h-9 w-16 shrink-0 items-center justify-center gap-1 border border-[var(--border-hairline)] bg-[var(--bg-sheet)] px-1"
        >
          <svg
            viewBox="0 0 64 28"
            className="h-6 w-full"
            aria-hidden="true"
          >
            <rect
              x="2"
              y="2"
              width="24"
              height="24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              className="text-[var(--ink-primary)]"
            />
            <text
              x="14"
              y="12.5"
              textAnchor="middle"
              fontFamily="monospace"
              fontWeight="700"
              fontSize="8"
              fill="currentColor"
              className="text-[var(--ink-primary)]"
            >
              UNI
            </text>
            <text
              x="14"
              y="22.5"
              textAnchor="middle"
              fontFamily="monospace"
              fontWeight="700"
              fontSize="8"
              fill="currentColor"
              className="text-[var(--ink-primary)]"
            >
              QLO
            </text>
            <rect
              x="31"
              y="2"
              width="31"
              height="24"
              className="fill-[var(--ink-primary)]"
            />
            <text
              x="46.5"
              y="12.5"
              textAnchor="middle"
              fontFamily="sans-serif"
              fontWeight="700"
              fontSize="7"
              className="fill-[var(--bg-card)]"
            >
              ユニ
            </text>
            <text
              x="46.5"
              y="22"
              textAnchor="middle"
              fontFamily="sans-serif"
              fontWeight="700"
              fontSize="7"
              className="fill-[var(--bg-card)]"
            >
              クロ
            </text>
          </svg>
        </div>
      );

    case "levis":
      return (
        <div
          aria-label={name}
          className="flex h-9 w-16 shrink-0 items-center justify-center border border-[var(--border-hairline)] bg-[var(--bg-sheet)] px-1.5"
        >
          <svg viewBox="0 0 80 30" className="h-6 w-full" aria-hidden="true">
            {/* Classic Batwing silhouette */}
            <path
              d="M6 4 H74 L69 24 Q55 19 40 26 Q25 19 11 24 Z"
              className="fill-[var(--ink-primary)]"
            />
            <text
              x="40"
              y="16.5"
              textAnchor="middle"
              fontFamily="sans-serif"
              fontWeight="800"
              fontSize="11.5"
              letterSpacing="0.5"
              className="fill-[var(--bg-card)]"
            >
              Levi&apos;s
            </text>
          </svg>
        </div>
      );

    case "nike":
      return (
        <div
          aria-label={name}
          className="flex h-9 w-16 shrink-0 items-center justify-center border border-[var(--border-hairline)] bg-[var(--bg-sheet)] px-2"
        >
          <svg
            viewBox="0 0 64 24"
            className="h-4 w-full text-[var(--ink-primary)]"
            fill="currentColor"
            aria-hidden="true"
          >
            <path d="M58.5 3.5 C41 11.5 22 15.8 14.2 14.5 C9.8 13.8 8.3 10.6 10.7 6.5 C12 4.3 14.1 2.2 15.8 0.8 C10.4 3.4 4.8 7.5 3.5 11.8 C2.1 16.4 5.5 20.6 12.2 20.8 C19.5 21 36.2 15.2 58.5 3.5 Z" />
          </svg>
        </div>
      );

    case "marks-and-spencer":
      return (
        <div
          aria-label={name}
          className="flex h-9 w-16 shrink-0 items-center justify-center border border-[var(--border-hairline)] bg-[var(--bg-sheet)] px-1.5"
        >
          <svg
            viewBox="0 0 74 26"
            className="h-4 w-full text-[var(--ink-primary)]"
            fill="currentColor"
            aria-hidden="true"
          >
            <text
              x="37"
              y="19"
              textAnchor="middle"
              fontFamily="sans-serif"
              fontWeight="700"
              fontSize="15"
              letterSpacing="1.5"
            >
              M&amp;S
            </text>
          </svg>
        </div>
      );

    default:
      return (
        <div className="flex h-9 w-16 shrink-0 items-center justify-center border border-[var(--border-hairline)] bg-[var(--bg-sheet)] font-mono text-xs font-semibold text-[var(--ink-primary)]">
          {name.slice(0, 3).toUpperCase()}
        </div>
      );
  }
}
