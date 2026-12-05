import { useState } from "react";
import { colours, nearestColour, nice, validHex } from "./domain";
export function ColourChoices({
  value,
  onChange,
  multiple = false,
  label = "Primary colour",
  compact = false,
}: {
  value: string;
  onChange: (value: string) => void;
  multiple?: boolean;
  label?: string;
  compact?: boolean;
}) {
  const selected = value.split(/[,\s]+/).filter(Boolean);
  return (
    <div
      role="group"
      aria-label={label}
      className={`choice-chips colour-chips${compact ? " compact" : ""}`}
    >
      {Object.entries(colours)
        .filter(([key]) => !multiple || key !== "unknown")
        .map(([key, fill]) => (
          <button
            key={key}
            type="button"
            title={key === "unknown" ? "Not sure" : nice(key)}
            aria-label={
              compact ? (key === "unknown" ? "Not sure" : nice(key)) : undefined
            }
            aria-pressed={multiple ? selected.includes(key) : value === key}
            className={
              (multiple ? selected.includes(key) : value === key)
                ? "choice-chip chosen"
                : "choice-chip"
            }
            onClick={() =>
              onChange(
                multiple
                  ? (selected.includes(key)
                      ? selected.filter((v) => v !== key)
                      : [...selected, key]
                    ).join(", ")
                  : key,
              )
            }
          >
            <span style={{ background: fill }} />
            {!compact && (key === "unknown" ? "Not sure" : nice(key))}
          </button>
        ))}
    </div>
  );
}
export function FitChoices({
  value,
  onChange,
  optional = false,
}: {
  value: string;
  onChange: (value: string) => void;
  optional?: boolean;
}) {
  const values = [
    optional ? "" : "unknown",
    "regular",
    "relaxed",
    "slim",
    "straight",
    "oversized",
  ];
  if (value && !values.includes(value)) values.push(value);
  return (
    <div
      role="group"
      aria-label={optional ? "Preferred fit" : "Fit"}
      className="choice-chips"
    >
      {values.map((v) => (
        <button
          type="button"
          key={v}
          aria-pressed={value === v}
          className={value === v ? "choice-chip chosen" : "choice-chip"}
          onClick={() => onChange(v)}
        >
          {v === "unknown" ? "Not sure" : v ? nice(v) : "No preference"}
        </button>
      ))}
    </div>
  );
}
export type ChipOption = string | { value: string; label: string };
/** Single-choice chip group; replaces native selects for short option lists. */
export function Chips({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: ChipOption[];
  onChange: (value: string) => void;
}) {
  const list = options.map((o) =>
    typeof o === "string"
      ? { value: o, label: o === "unknown" ? "Not sure" : nice(o) }
      : o,
  );
  if (value && !list.some((o) => o.value === value))
    list.push({ value, label: nice(value) });
  return (
    <div role="group" aria-label={label} className="choice-chips">
      {list.map((o) => (
        <button
          type="button"
          key={o.value}
          aria-pressed={value === o.value}
          className={value === o.value ? "choice-chip chosen" : "choice-chip"}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Common colours first, a full colour picker for anything else, and the full named list on request. */
export function ColourPicker({
  value,
  hex,
  common,
  onPick,
}: {
  value: string;
  hex?: string | null;
  common: string[];
  onPick: (named: string, hex: string | null) => void;
}) {
  const custom = validHex(hex) ? hex.toLowerCase() : null;
  const [more, setMore] = useState(false);
  const shown = [...common];
  if (!custom && value && value !== "unknown" && !shown.includes(value)) shown.push(value);
  const swatch = (key: string) => (
    <button
      key={key}
      type="button"
      title={key === "unknown" ? "Not sure" : nice(key)}
      aria-label={key === "unknown" ? "Not sure" : nice(key)}
      aria-pressed={!custom && value === key}
      className={!custom && value === key ? "choice-chip chosen" : "choice-chip"}
      onClick={() => onPick(key, null)}
    >
      <span style={{ background: colours[key] }} />
    </button>
  );
  return (
    <div className="colour-picker">
      <div role="group" aria-label="Common colours" className="choice-chips colour-chips compact">
        {shown.map(swatch)}
        <label
          className={custom ? "choice-chip custom-colour chosen" : "choice-chip custom-colour"}
          title="Pick any colour"
        >
          <span style={custom ? { background: custom } : undefined} />
          <input
            type="color"
            aria-label="Pick any colour"
            value={custom || colours[value] || colours.unknown}
            onChange={(e) => onPick(nearestColour(e.target.value), e.target.value.toLowerCase())}
          />
        </label>
      </div>
      <div className="colour-picker-foot">
        <button type="button" className="link" aria-expanded={more} onClick={() => setMore(!more)}>
          {more ? "Fewer colours" : "More colours"}
        </button>
        <span className="muted small">
          {custom ? `Your colour, closest to ${nice(value).toLowerCase()}` : value !== "unknown" ? nice(value) : ""}
        </span>
      </div>
      {more && (
        <div role="group" aria-label="All colours" className="choice-chips colour-chips compact">
          {Object.keys(colours)
            .filter((k) => !shown.includes(k))
            .map(swatch)}
        </div>
      )}
    </div>
  );
}
