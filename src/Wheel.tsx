import { garmentFill } from "./Garment";
import { Icon } from "./Icon";
import type { Item } from "./domain";
import {
  families,
  familyByKey,
  familyGroups,
  familyOf,
  groupLabels,
  onWheel,
  pairingIdeas,
  type FamilyGroup,
  type FamilyKey,
  type Idea,
} from "./wheel";

const C = 170;
const R_OUT = 160;
const R_LABEL = 136;
const R_IN = 58;
const step = 360 / families.length;
const polar = (r: number, deg: number) => {
  const a = ((deg - 90) * Math.PI) / 180;
  return [C + r * Math.cos(a), C + r * Math.sin(a)] as const;
};
function sector(i: number) {
  const a0 = i * step;
  const a1 = a0 + step;
  const [x0, y0] = polar(R_OUT, a0);
  const [x1, y1] = polar(R_OUT, a1);
  const [x2, y2] = polar(R_IN, a1);
  const [x3, y3] = polar(R_IN, a0);
  return `M${x0} ${y0}A${R_OUT} ${R_OUT} 0 0 1 ${x1} ${y1}L${x2} ${y2}A${R_IN} ${R_IN} 0 0 0 ${x3} ${y3}Z`;
}

export function FragranceWheel({
  items,
  pairedKeys,
  onOpen,
  onTry,
}: {
  items: Item[];
  pairedKeys: Set<string>;
  onOpen: (item: Item) => void;
  onTry?: (idea: Idea) => void;
}) {
  const shelf = items.filter(onWheel).sort((a, b) => a.display_name.localeCompare(b.display_name));
  const placed = shelf.map((item) => ({ item, family: familyOf(item) }));
  const unplaced = placed.filter((p) => !p.family).map((p) => p.item);
  const byFamily = new Map<FamilyKey, { item: Item; estimated: boolean }[]>();
  for (const p of placed)
    if (p.family) byFamily.set(p.family.key, [...(byFamily.get(p.family.key) || []), { item: p.item, estimated: p.family.estimated }]);
  const ideas = pairingIdeas(items, pairedKeys);
  const groupCount = (g: FamilyGroup) =>
    placed.filter((p) => p.family && familyByKey[p.family.key].group === g).length;

  if (!shelf.length)
    return (
      <div className="empty small">
        <p className="muted">Add a perfume or attar to see where it sits on the wheel.</p>
      </div>
    );

  return (
    <div className="wheel-page">
      <div className="wheel-card">
        <svg className="wheel" viewBox="0 0 340 340" role="img" aria-label="Fragrance wheel with your perfumes">
          {families.map((f, i) => {
            const mid = i * step + step / 2;
            const [lx, ly] = polar(R_LABEL, mid);
            const flip = mid > 180;
            const count = byFamily.get(f.key)?.length || 0;
            return (
              <g key={f.key} className={`wheel-sector ${f.group}${count ? " filled" : ""}`}>
                <path d={sector(i)} />
                <text
                  x={lx}
                  y={ly}
                  transform={`rotate(${flip ? mid + 90 : mid - 90} ${lx} ${ly})`}
                  textAnchor="middle"
                  dominantBaseline="middle"
                >
                  {f.label}
                </text>
              </g>
            );
          })}
          {families.map((f, i) => {
            const here = byFamily.get(f.key) || [];
            return here.map(({ item, estimated }, n) => {
              // Spread several bottles across the sector, inner rows first.
              const row = Math.floor(n / 2);
              const col = here.length - row * 2 > 1 ? (n % 2 ? 0.7 : 0.3) : 0.5;
              const [x, y] = polar(98 - row * 24, i * step + step * col);
              return (
                <g
                  key={item.item_id}
                  className={estimated ? "wheel-dot estimated" : "wheel-dot"}
                  role="button"
                  tabIndex={0}
                  aria-label={`${item.display_name}: ${f.label}${estimated ? " (estimated)" : ""}. Open`}
                  onClick={() => onOpen(item)}
                  onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onOpen(item)}
                >
                  <title>{`${item.display_name} · ${f.label}`}</title>
                  <circle cx={x} cy={y} r={11} style={{ fill: garmentFill(item) }} />
                  <text x={x} y={y} textAnchor="middle" dominantBaseline="central">
                    {initials(item.display_name)}
                  </text>
                </g>
              );
            });
          })}
          <circle className="wheel-hub" cx={C} cy={C} r={R_IN - 6} />
          <text className="wheel-hub-count" x={C} y={C - 6} textAnchor="middle">
            {placed.filter((p) => p.family).length}
          </text>
          <text className="wheel-hub-label" x={C} y={C + 14} textAnchor="middle">
            on the wheel
          </text>
        </svg>
        <div className="wheel-legend" aria-label="Families">
          {familyGroups.map((g) => (
            <span key={g} className={`legend ${g}`}>
              <i /> {groupLabels[g]} <small>{groupCount(g)}</small>
            </span>
          ))}
        </div>
        <p className="muted small wheel-tip">
          Neighbours on the wheel blend. Across the wheel they contrast: a fresh scent sprayed over a warm one.
        </p>
      </div>

      {ideas.length > 0 && (
        <section className="group" aria-label="Pairings to try">
          <div className="group-head">
            <h2>Pairings to try</h2>
          </div>
          <p className="muted small group-hint">From where your bottles sit. Not tried yet.</p>
          <div className="idea-list">
            {ideas.map((idea) => (
              <article key={idea.base.item_id + idea.top.item_id} className="idea">
                <span className={`badge ${idea.kind === "contrast" ? "clone" : ""}`}>
                  {idea.kind === "contrast" ? "Contrast" : "Blend"}
                </span>
                <span className="perfume-name">
                  {idea.base.display_name} + {idea.top.display_name}
                </span>
                <span className="muted small">{idea.why}</span>
                {onTry && (
                  <button className="secondary" onClick={() => onTry(idea)}>
                    <Icon name="plus" /> Try this pairing
                  </button>
                )}
              </article>
            ))}
          </div>
        </section>
      )}

      <section className="group" aria-label="Where each perfume sits">
        <div className="group-head">
          <h2>Where each one sits</h2>
        </div>
        <div className="family-list">
          {families
            .filter((f) => byFamily.has(f.key))
            .map((f) => (
              <div key={f.key} className={`family-row ${f.group}`}>
                <div className="family-name">
                  <i />
                  <span>
                    <b>{f.label}</b>
                    <small className="muted">{f.blurb}</small>
                  </span>
                </div>
                <div className="family-bottles">
                  {byFamily.get(f.key)!.map(({ item, estimated }) => (
                    <button key={item.item_id} className="bottle-chip" onClick={() => onOpen(item)}>
                      {item.display_name}
                      {estimated && <small>estimated</small>}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          {unplaced.length > 0 && (
            <div className="family-row unplaced">
              <div className="family-name">
                <i />
                <span>
                  <b>Not placed yet</b>
                  <small className="muted">Open it and choose its family</small>
                </span>
              </div>
              <div className="family-bottles">
                {unplaced.map((item) => (
                  <button key={item.item_id} className="bottle-chip" onClick={() => onOpen(item)}>
                    {item.display_name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
        {placed.some((p) => p.family?.estimated) && (
          <p className="muted small">
            "Estimated" comes from the scent tags. Open the perfume and pick its family to fix it in place.
          </p>
        )}
      </section>
    </div>
  );
}

function initials(name: string) {
  const words = name.replace(/[^\p{L}\p{N} ]/gu, "").split(/\s+/).filter(Boolean);
  return (words.length > 1 ? words[0][0] + words[1][0] : (words[0] || "?").slice(0, 2)).toUpperCase();
}
