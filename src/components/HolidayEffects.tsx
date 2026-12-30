import "./holiday-effects.css";
import type { CSSProperties } from "react";

const snowflakes = Array.from({ length: 56 }, (_, index) => ({
  key: index,
  style: {
    "--flake-left": `${(index * 61 + 7) % 101}%`,
    "--flake-delay": `${-((index * 11) % 29)}s`,
    "--flake-duration": `${16 + (index % 11)}s`,
    "--flake-size": `${10 + (index % 9)}px`,
    "--flake-drift": `${((index % 9) - 4) * 11}px`,
  } as CSSProperties & {
    "--flake-left": string;
    "--flake-delay": string;
    "--flake-duration": string;
    "--flake-size": string;
    "--flake-drift": string;
  },
}));

export function HolidayEffects() {
  return (
    <div className="holiday-effects" aria-hidden="true">
      <div className="holiday-snowfall">
        {snowflakes.map((flake) => (
          <span className="holiday-snowflake" key={flake.key} style={flake.style}>
            ❄
          </span>
        ))}
      </div>
      <div className="holiday-sleigh">
        <svg viewBox="0 0 420 100" role="presentation">
          <g fill="#e8c873">
            <path d="m14 46 2 4 4 2-4 2-2 4-2-4-4-2 4-2z" />
            <circle cx="124" cy="17" r="1.6" />
            <circle cx="224" cy="35" r="1.5" />
            <circle cx="316" cy="15" r="1.8" />
            <path d="m396 29 1.5 3 3 1.5-3 1.5-1.5 3-1.5-3-3-1.5 3-1.5z" />
          </g>

          <g fill="none" stroke="#b58b42" strokeWidth="1.8">
            <path d="M99 39c27 3 46 12 72 24M98 43c31 8 49 17 75 25M100 47c28 12 47 18 70 24" />
          </g>

          <g stroke="#352b2a" strokeLinecap="round" strokeLinejoin="round">
            <g transform="translate(0 0)">
              <path d="m158 56 6-16 11 6-4 13" fill="#70534b" strokeWidth="3" />
              <ellipse cx="153" cy="66" rx="28" ry="12" fill="#73584e" strokeWidth="2" />
              <path d="m169 60 12-10 9 2 5 9-10 4-11-3" fill="#70534b" strokeWidth="2" />
              <path d="m187 53 5-5 7 1-3 6-8 1" fill="#76594f" strokeWidth="2" />
              <path d="m190 49-2-10 5 6 1-10 3 9 8-7-5 10 6 2-9 1" fill="none" stroke="#a88753" strokeWidth="2" />
              <path d="m138 75-4 10m14-8 1 10m18-10 5 9m10-17 8 8" fill="none" strokeWidth="3" />
            </g>
            <g transform="translate(83 -2)">
              <path d="m158 56 6-16 11 6-4 13" fill="#70534b" strokeWidth="3" />
              <ellipse cx="153" cy="66" rx="28" ry="12" fill="#73584e" strokeWidth="2" />
              <path d="m169 60 12-10 9 2 5 9-10 4-11-3" fill="#70534b" strokeWidth="2" />
              <path d="m187 53 5-5 7 1-3 6-8 1" fill="#76594f" strokeWidth="2" />
              <path d="m190 49-2-10 5 6 1-10 3 9 8-7-5 10 6 2-9 1" fill="none" stroke="#a88753" strokeWidth="2" />
              <path d="m138 75-4 10m14-8 1 10m18-10 5 9m10-17 8 8" fill="none" strokeWidth="3" />
            </g>
            <g transform="translate(166 -7)">
              <path d="m158 56 6-16 11 6-4 13" fill="#70534b" strokeWidth="3" />
              <ellipse cx="153" cy="66" rx="28" ry="12" fill="#73584e" strokeWidth="2" />
              <path d="m169 60 12-10 9 2 5 9-10 4-11-3" fill="#70534b" strokeWidth="2" />
              <path d="m187 53 5-5 7 1-3 6-8 1" fill="#76594f" strokeWidth="2" />
              <path d="m190 49-2-10 5 6 1-10 3 9 8-7-5 10 6 2-9 1" fill="none" stroke="#a88753" strokeWidth="2" />
              <circle cx="201" cy="53" r="2.2" fill="#ed4b55" stroke="none" />
              <path d="m138 75-4 10m14-8 1 10m18-10 5 9m10-17 8 8" fill="none" strokeWidth="3" />
            </g>
          </g>

          <g>
            <path d="M30 62c-7 8-5 17 8 19h49c11 0 18-5 18-12 0-5-4-8-9-10l-7-15H47c-10 0-16 7-17 18Z" fill="#c83443" stroke="#e2ba55" strokeWidth="3" />
            <path d="M43 57c1-8 7-12 15-12h26l7 12c-4-2-8-3-13-3H48c-3 0-5 1-5 3Z" fill="#7c2633" />
            <path d="M24 76c17 8 47 7 76 2 7-1 11-5 13-10" fill="none" stroke="#e2ba55" strokeLinecap="round" strokeWidth="3" />
            <path d="M53 42c0-9 6-16 15-16 8 0 14 6 14 15" fill="#9a7049" stroke="#765336" strokeWidth="2" />
            <path d="M68 31c2-7 7-12 14-12l8 17-17 1Z" fill="#f0d6bd" />
            <path d="m72 20 8-13 10 14-2 10c-6 1-12-2-16-6Z" fill="#c83443" />
            <path d="m78 12 3-8 4 8Z" fill="#fff4e8" />
            <circle cx="82" cy="32" r="2" fill="#3f322d" />
            <path d="M67 38h22" stroke="#e7bf61" strokeLinecap="round" strokeWidth="3" />
          </g>
        </svg>
      </div>
    </div>
  );
}
