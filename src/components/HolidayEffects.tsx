import type { CSSProperties } from "react";

const snowflakes = Array.from({ length: 36 }, (_, index) => ({
  key: index,
  style: {
    "--flake-left": `${(index * 37) % 100}%`,
    "--flake-delay": `${-((index * 13) % 18)}s`,
    "--flake-duration": `${10 + (index % 9)}s`,
    "--flake-size": `${12 + (index % 9)}px`,
    "--flake-drift": `${((index % 7) - 3) * 14}px`,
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
      <div className="holiday-sleigh" aria-hidden="true">
        🦌🦌🦌 🛷🎅
      </div>
    </div>
  );
}
