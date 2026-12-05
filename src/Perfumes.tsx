import { useEffect, useMemo, useState } from "react";
import { isActive, isArchived, layeringPartners, nice, type Item } from "./domain";
import { Garment } from "./Garment";
import { Icon } from "./Icon";
import {
  bottleSummary,
  climateOf,
  lastWornText,
  localDay,
  momentOf,
  purposeLabels,
  rankPerfumes,
  tagsOf,
  timesOf,
  wearTimeLabels,
  wearTimes,
  type ScentPurpose,
} from "./scent";
import { ChipRow, FavouriteButton, Stars, tint } from "./ui";
import { cachedTemp, fetchTemp, weatherOptedIn } from "./weather";

export function perfumeLineage(p: Item) {
  if (!p.inspired_by) return "";
  return p.is_clone ? `Clone of ${p.inspired_by}` : `Inspired by ${p.inspired_by}`;
}

export function Perfumes({
  items,
  notesEnabled,
  onOpen,
  onAdd,
  onFavourite,
  shelfEnabled = false,
  onWear,
  now: nowProp,
}: {
  items: Item[];
  notesEnabled: boolean;
  onOpen: (item: Item) => void;
  onAdd: () => void;
  onFavourite?: (item: Item) => void;
  /** Wear time, scent, bottle and wear log columns exist. */
  shelfEnabled?: boolean;
  onWear?: (item: Item) => Promise<void>;
  now?: Date;
}) {
  const [filter, setFilter] = useState("all");
  const [now] = useState(() => nowProp || new Date());
  const bottles = items.filter((i) => i.category === "fragrance");
  const all = bottles.filter(isActive);
  const finished = bottles.filter(isArchived);
  const originals = all.filter((p) => !p.inspired_by);
  const inspired = all.filter((p) => p.inspired_by);
  const low = all.filter((p) => p.fill_level === "low" || p.fill_level === "empty");
  const timeCounts = wearTimes.map((t) => [t, all.filter((p) => timesOf(p).includes(t)).length] as const);
  const shown = (
    filter.startsWith("time:")
      ? all.filter((p) => timesOf(p).includes(filter.slice(5) as never))
      : filter === "low"
        ? low
        : filter === "finished"
      ? finished
      : filter === "favourites"
      ? all.filter((p) => p.favourite)
      : filter === "originals"
        ? originals
        : filter === "inspired"
          ? inspired
          : all
  ).sort((a, b) => (b.rating || 0) - (a.rating || 0) || a.display_name.localeCompare(b.display_name));

  return (
    <section className="page">
      <header className="page-head">
        <div>
          <h1>Perfumes</h1>
          <p className="muted">
            {all.length} {all.length === 1 ? "bottle" : "bottles"}
            {notesEnabled && inspired.length > 0 && ` · ${inspired.length} inspired by or cloned from another scent`}
          </p>
        </div>
        <button className="primary" onClick={onAdd}>
          <Icon name="plus" /> Add perfume
        </button>
      </header>
      {!notesEnabled && (
        <p className="notice">
          Ratings, how a scent feels, and what it's inspired by turn on after a one-time database update.
        </p>
      )}
      {notesEnabled && all.length > 0 && (
        <TodaysPick items={items} now={now} onOpen={onOpen} onWear={shelfEnabled ? onWear : undefined} />
      )}
      {all.length + finished.length > 0 && notesEnabled && (
        <ChipRow
          label="Filter perfumes"
          value={filter}
          onChange={setFilter}
          options={[
            { value: "all", label: "All", count: all.length },
            { value: "favourites", label: "Favourites", icon: "heart" },
            { value: "originals", label: "Originals", count: originals.length },
            ...timeCounts
              .filter(([, n]) => n > 0)
              .map(([t, n]) => ({ value: `time:${t}`, label: wearTimeLabels[t], count: n })),
            { value: "inspired", label: "Clones & inspired", count: inspired.length },
            ...(low.length ? [{ value: "low", label: "Running low", count: low.length }] : []),
            ...(finished.length ? [{ value: "finished", label: "Finished", count: finished.length }] : []),
          ]}
        />
      )}
      {all.length + finished.length === 0 ? (
        <div className="empty">
          <Icon name="perfume" />
          <h2>Your scent shelf is empty</h2>
          <p className="muted">
            Log each perfume with how it feels on you, and whether it's an original or a clone of another scent's DNA.
          </p>
          <button className="primary" onClick={onAdd}>
            <Icon name="plus" /> Add a perfume
          </button>
        </div>
      ) : shown.length === 0 ? (
        <div className="empty small">
          <p className="muted">Nothing here yet.</p>
        </div>
      ) : (
        <div className="perfume-list">
          {shown.map((p) => (
            <article key={p.item_id} className={isActive(p) ? "perfume" : "perfume finished"} style={tint(p)}>
              <button className="perfume-hit" onClick={() => onOpen(p)} aria-label={`Open ${p.display_name}`}>
                <span className="perfume-art">
                  <Garment item={p} />
                </span>
                <span className="perfume-text">
                  <span className="tile-sub">
                    {[p.brand, nice(p.subcategory)].filter(Boolean).join(" · ")}
                  </span>
                  <span className="perfume-name">{p.display_name}</span>
                  {notesEnabled && <Stars value={p.rating} />}
                  {perfumeLineage(p) && (
                    <span className={p.is_clone ? "badge clone" : "badge"}>{perfumeLineage(p)}</span>
                  )}
                  {p.impression && <span className="impression">{p.impression}</span>}
                  {notesEnabled && (p.layer_with?.length || 0) > 0 && (
                    <span className="layers">
                      <b>Layers with</b>{" "}
                      {layeringPartners(p, items).map((l, n) => (
                        <span key={l.item_id} className={l.status === "on shelf" ? "" : "gone"}>
                          {n > 0 && " + "}
                          {l.name}
                          {l.status !== "on shelf" && ` (${l.status === "gone" ? "removed" : "finished"})`}
                        </span>
                      ))}
                    </span>
                  )}
                  {isArchived(p) && <span className="badge">Finished</span>}
                  {shelfEnabled && (timesOf(p).length > 0 || tagsOf(p).length > 0) && (
                    <span className="scent-tags">
                      {timesOf(p).map((t) => (
                        <span key={t} className="when">
                          {wearTimeLabels[t]}
                        </span>
                      ))}
                      {tagsOf(p).map((t) => (
                        <span key={t}>{nice(t)}</span>
                      ))}
                    </span>
                  )}
                  <span className="tags">
                    {shelfEnabled && bottleSummary(p) && (
                      <span className={p.fill_level === "low" || p.fill_level === "empty" ? "low" : ""}>{bottleSummary(p)}</span>
                    )}
                    {shelfEnabled && lastWornText(p, now) && <span>{lastWornText(p, now)}</span>}
                    {p.formality !== "unknown" && <span>{nice(p.formality)}</span>}
                    {p.season && !["unknown", "all"].includes(p.season) && <span>{nice(p.season)}</span>}
                  </span>
                </span>
              </button>
              <FavouriteButton item={p} onToggle={onFavourite} />
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

const pickPurposes: ScentPurpose[] = ["now", "work", "out", "festive", "gym"];

/** Perfume of the day: the top pick for this moment, with its reasons. */
function TodaysPick({
  items,
  now,
  onOpen,
  onWear,
}: {
  items: Item[];
  now: Date;
  onOpen: (item: Item) => void;
  onWear?: (item: Item) => Promise<void>;
}) {
  const [purpose, setPurpose] = useState<ScentPurpose>("now");
  const [skip, setSkip] = useState(0);
  const [tempC, setTempC] = useState<number | null>(cachedTemp);
  const [weatherNote, setWeatherNote] = useState("");
  const [busy, setBusy] = useState(false);
  const ranked = useMemo(() => rankPerfumes(items, { now, tempC, purpose }), [items, now, tempC, purpose]);

  // Once allowed, quietly refresh the temperature on later visits.
  useEffect(() => {
    if (tempC === null && weatherOptedIn())
      fetchTemp()
        .then(setTempC)
        .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!ranked.length) return null;
  // Once you've logged today's scent, the card keeps showing it; "Another" still browses.
  const today = localDay(now);
  const worn = purpose === "now" ? ranked.find((r) => r.item.last_worn_on === today) : undefined;
  const choices = worn
    ? [{ ...worn, reasons: ["Your scent today"] }, ...ranked.filter((r) => r !== worn).slice(0, 2)]
    : ranked.slice(0, 3);
  const pick = choices[skip % choices.length];
  const moment = momentOf({ now, purpose });
  const { why } = climateOf(now, tempC);
  const wornToday = pick.item.last_worn_on === today;

  async function useWeather() {
    setWeatherNote("");
    try {
      setTempC(await fetchTemp());
    } catch (e) {
      setWeatherNote((e as Error).message);
    }
  }
  async function wear() {
    if (!onWear) return;
    setBusy(true);
    try {
      await onWear(pick.item);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="scent-pick" aria-label="Perfume of the day" style={tint(pick.item)}>
      <div className="scent-pick-head">
        <span className="eyebrow">
          <Icon name="sparkle" /> Perfume of the day
        </span>
        <span className="muted small">
          {wearTimeLabels[moment]} · {why}
          {tempC === null && (
            <>
              {" · "}
              <button className="link" onClick={useWeather}>
                Use my weather
              </button>
            </>
          )}
        </span>
      </div>
      <ChipRow
        label="Scent for"
        options={pickPurposes.map((p) => ({ value: p, label: purposeLabels[p] }))}
        value={purpose}
        onChange={(v) => {
          setPurpose(v as ScentPurpose);
          setSkip(0);
        }}
      />
      <button className="scent-pick-hit" onClick={() => onOpen(pick.item)} aria-label={`Perfume of the day: ${pick.item.display_name}. Open`}>
        <span className="perfume-art">
          <Garment item={pick.item} />
        </span>
        <span className="scent-pick-text">
          <span className="perfume-name">{pick.item.display_name}</span>
          {pick.reasons.length > 0 && (
            <span className="reasons" aria-label="Why this one">
              {pick.reasons.map((r) => (
                <span key={r}>{r}</span>
              ))}
            </span>
          )}
          {pick.partner && <span className="layers"><b>Try layering with</b> {pick.partner}</span>}
        </span>
      </button>
      {weatherNote && <p className="hint">{weatherNote}</p>}
      <div className="scent-pick-actions">
        {onWear && (
          <button className="primary" onClick={wear} disabled={busy || wornToday}>
            <Icon name="check" /> {wornToday ? "Worn today" : busy ? "Saving…" : "Wearing it today"}
          </button>
        )}
        {choices.length > 1 && (
          <button className="secondary" onClick={() => setSkip((n) => n + 1)}>
            <Icon name="shuffle" /> Another
          </button>
        )}
      </div>
    </section>
  );
}
