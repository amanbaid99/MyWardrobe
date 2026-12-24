import { useRef, useState, type FormEvent } from "react";
import { analysePhoto, analyseText, resizePhoto } from "./capture";
import { Chips, ColourPicker } from "./Choices";
import {
  blankFor,
  categories,
  occasions,
  patterns,
  seasons,
  singular,
  subtypes,
  suggestedName,
  commonColours,
  groupsOf,
  nice,
  refreshLook,
  toggleGroup,
  wearGroups,
  wearLabels,
  type Item,
} from "./domain";
import { Garment } from "./Garment";
import { Icon } from "./Icon";
import {
  fillLabels,
  fillLevels,
  refillListed,
  scentTags,
  tagsOf,
  toggleIn,
  wearTimeFor,
  whenOf,
  whenOptions,
} from "./scent";
import { Sheet, Stars, tint } from "./ui";
import { chosenFamily, estimateFamily, familyByKey, familyGroups, families, groupLabels, withFamily } from "./wheel";

type Step = "start" | "describe" | "analysing" | "form";

export function ItemSheet({
  initial,
  canAnalyse,
  collection,
  notesEnabled,
  shelfEnabled = false,
  onSave,
  onDelete,
  onClose,
}: {
  initial: Item;
  canAnalyse: boolean;
  collection: Item[];
  notesEnabled: boolean;
  /** Wear time, scent, bottle size and fill level columns exist. */
  shelfEnabled?: boolean;
  onSave: (item: Item, options?: { refill?: boolean }) => Promise<void>;
  onDelete: (item: Item) => Promise<void>;
  onClose: () => void;
}) {
  const isNew = !initial.item_id;
  const [step, setStep] = useState<Step>(isNew ? "start" : "form");
  const [draft, setDraft] = useState<Item>(initial);
  const [fromPhoto, setFromPhoto] = useState<"" | "photo" | "words">("");
  const [description, setDescription] = useState("");
  /** Re-reading a piece already being edited: only how it looks changes. */
  const [refreshing, setRefreshing] = useState(false);
  const [updated, setUpdated] = useState<string[] | null>(null);
  const originOf = (i: Item) =>
    i.is_clone ? "clone" : i.inspired_by ? "inspired" : "original";
  const [origin, setOrigin] = useState(originOf(initial));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const perfume = draft.category === "fragrance";
  const wanted = draft.lifecycle_status === "wanted";
  const set = (patch: Partial<Item>) => setDraft((d) => ({ ...d, ...patch }));
  const [refill, setRefill] = useState(true);
  const runningLow = draft.fill_level === "low" || draft.fill_level === "empty";
  const offerRefill =
    shelfEnabled && perfume && !wanted && draft.lifecycle_status === "active" && runningLow && !refillListed(draft, collection);
  const dirty =
    JSON.stringify(draft) !== JSON.stringify(initial) ||
    origin !== originOf(initial);

  function close() {
    if (busy) return;
    if (step === "form" && dirty && !confirm("Discard this piece?")) return;
    if (step === "describe" && description.trim() && !confirm("Discard this description?")) return;
    onClose();
  }

  /** Photo or words go to the same reader; the result is a draft to check, never saved directly. */
  async function readWith(source: "photo" | "words", run: () => Promise<Item>, refresh = refreshing) {
    setError("");
    setStep("analysing");
    try {
      const suggestion = await run();
      if (refresh) {
        const { item, changed } = refreshLook(draft, suggestion);
        setDraft(item);
        setUpdated(changed);
        setDescription("");
      } else {
        setDraft({
          ...suggestion,
          display_name: suggestion.display_name || suggestedName(suggestion),
          lifecycle_status: initial.lifecycle_status,
          want_priority: initial.want_priority,
        });
        setOrigin(originOf(suggestion));
      }
      setFromPhoto(source);
      setStep("form");
    } catch (e) {
      setError((e as Error).message);
      setStep(source === "words" ? "describe" : refresh ? "form" : "start");
    } finally {
      if (fileInput.current) fileInput.current.value = "";
    }
  }
  function photoChosen(file: File | undefined, refresh = false) {
    if (!file) return;
    setRefreshing(refresh);
    void readWith("photo", async () => analysePhoto(await resizePhoto(file)), refresh);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setRefreshing(false);
    setBusy(true);
    setError("");
    try {
      const lineage =
        draft.category !== "fragrance" || origin === "original"
          ? { inspired_by: "", is_clone: false }
          : {
              inspired_by: (draft.inspired_by || "").trim(),
              is_clone: origin === "clone",
            };
      await onSave({
        ...draft,
        ...(notesEnabled ? lineage : {}),
        brand: (draft.brand || "").trim(),
        display_name: draft.display_name.trim() || suggestedName(draft),
      }, { refill: offerRefill && refill });
    } catch (err) {
      setError(
        (err as Error).message ||
          "Could not save. Your changes are still here.",
      );
      setBusy(false);
    }
  }

  async function act(next: "delete" | "archive" | "restore" | "bought") {
    if (
      next === "delete" &&
      !confirm(`Delete “${draft.display_name}” permanently?`)
    )
      return;
    setRefreshing(false);
    setBusy(true);
    setError("");
    try {
      if (next === "delete") await onDelete(initial);
      else if (next === "bought")
        await onSave({ ...draft, lifecycle_status: "active" });
      else
        await onSave({
          ...initial,
          lifecycle_status: next === "archive" ? "archived" : "active",
        });
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  const moreSummary =
    [
      draft.formality !== "unknown" ? nice(draft.formality) : "",
      ...(perfume ? [] : groupsOf(draft).map((g) => wearLabels[g])),
      draft.notes ? "Notes" : "",
    ]
      .filter(Boolean)
      .join(" · ") || "Occasion, wear it for, notes";

  const title = isNew
    ? wanted
      ? "Add to buy list"
      : perfume
        ? "Add a perfume"
        : "Add a piece"
    : draft.display_name || "Edit";

  if (step !== "form")
    return (
      <Sheet title={title} onClose={close}>
        {step === "analysing" ? (
          <div className="analysing" role="status">
            <span className="spinner" />
            <p>Reading colour, type and details…</p>
            <p className="muted small">
              Nothing is saved until you check it.
            </p>
          </div>
        ) : step === "describe" ? (
          <form
            className="describe"
            onSubmit={(e) => {
              e.preventDefault();
              if (description.trim()) void readWith("words", () => analyseText(description));
            }}
          >
            <label>
              Describe it in a few words
              <textarea
                rows={3}
                maxLength={600}
                autoFocus
                value={description}
                placeholder="e.g. Maroon and navy check shirt from Abercrombie, full sleeve, slim fit"
                onChange={(e) => setDescription(e.target.value)}
              />
            </label>
            <p className="muted small">Colour, type, pattern and brand help most. You check everything before it is saved.</p>
            {error && (
              <p className="alert" role="alert">
                {error}
              </p>
            )}
            <div className="describe-actions">
              <button type="button" className="ghost" onClick={() => setStep(refreshing ? "form" : "start")}>
                Back
              </button>
              <button className="primary" disabled={!description.trim()}>
                Fill in details
              </button>
            </div>
          </form>
        ) : (
          <div className="start">
            <input
              ref={fileInput}
              type="file"
              accept="image/*"
              hidden
              data-testid="photo-input"
              onChange={(e) => photoChosen(e.target.files?.[0])}
            />
            {(() => {
              const manual = (
                <button key="manual" className="big-choice" onClick={() => setStep("form")}>
                  <Icon name="edit" />
                  <span>
                    <b>Add manually</b>
                    <small>Pick type and colour with a few taps.</small>
                  </span>
                </button>
              );
              const ai = [
                <button
                  key="photo"
                  className="big-choice"
                  disabled={!canAnalyse}
                  onClick={() => fileInput.current?.click()}
                >
                  <Icon name="camera" />
                  <span>
                    <b>Upload a photo</b>
                    {canAnalyse && <small>Take one or pick from your gallery. AI fills in the details.</small>}
                  </span>
                </button>,
                <button key="describe" className="big-choice" disabled={!canAnalyse} onClick={() => setStep("describe")}>
                  <Icon name="sparkle" />
                  <span>
                    <b>Describe it</b>
                    {canAnalyse && <small>Type a few words, AI does the rest.</small>}
                  </span>
                </button>,
              ];
              // Without sign-in only manual entry works, so it comes first and
              // the AI options sit under one plain explanation.
              return canAnalyse ? (
                [...ai, manual]
              ) : (
                <>
                  {manual}
                  <p className="muted small">Sign in to add pieces from a photo or a description.</p>
                  {ai}
                </>
              );
            })()}
            {error && (
              <p className="alert" role="alert">
                {error}
              </p>
            )}
            {canAnalyse && (
              <p className="muted small">
                Photos and descriptions go to an AI model only to read details. Photos are never stored.
              </p>
            )}
          </div>
        )}
      </Sheet>
    );

  return (
    <Sheet
      title={title}
      onClose={close}
      wide
      footer={
        <>
          {!isNew && (
            <div className="foot-left">
              {wanted ? (
                <button
                  type="button"
                  className="ghost"
                  disabled={busy}
                  onClick={() => void act("bought")}
                >
                  <Icon name="check" /> Bought it
                </button>
              ) : (
                <button
                  type="button"
                  className="ghost"
                  disabled={busy}
                  onClick={() =>
                    void act(
                      initial.lifecycle_status === "archived"
                        ? "restore"
                        : "archive",
                    )
                  }
                >
                  <Icon name="archive" />{" "}
                  {initial.lifecycle_status === "archived"
                    ? perfume
                      ? "Back on shelf"
                      : "Restore"
                    : perfume
                      ? "Mark as finished"
                      : "Archive"}
                </button>
              )}
            </div>
          )}
          <button className="primary" form="item-form" disabled={busy}>
            {busy
              ? "Saving…"
              : isNew
                ? wanted
                  ? "Save to buy list"
                  : "Save to wardrobe"
                : "Save changes"}
          </button>
        </>
      }
    >
      <form id="item-form" className="item-form" onSubmit={submit}>
        <div className="preview-col">
        <div className="preview" style={tint(draft)}>
          <Garment item={draft} />
          {notesEnabled && (
            <button
              type="button"
              className={draft.favourite ? "fav on" : "fav"}
              aria-pressed={!!draft.favourite}
              aria-label="Favourite"
              onClick={() => set({ favourite: !draft.favourite })}
            >
              <Icon name="heart" filled={!!draft.favourite} />
            </button>
          )}
          {fromPhoto && (
            <span className="preview-note" role="status">
              {updated
                ? updated.length
                  ? `Updated from your ${fromPhoto === "photo" ? "photo" : "description"}: ${updated.join(", ")}. Save to keep.`
                  : `Your ${fromPhoto === "photo" ? "photo" : "description"} matches what is saved. Nothing changed.`
                : `Suggested from your ${fromPhoto === "photo" ? "photo" : "description"}. Check and adjust.`}
            </span>
          )}
        </div>
        {canAnalyse && !isNew && (
          <div className="refresh-look">
            <input
              ref={fileInput}
              type="file"
              accept="image/*"
              hidden
              data-testid="refresh-photo-input"
              onChange={(e) => photoChosen(e.target.files?.[0], true)}
            />
            <button type="button" className="ghost small" disabled={busy} onClick={() => fileInput.current?.click()}>
              <Icon name="camera" /> Update from photo
            </button>
            <button
              type="button"
              className="ghost small"
              disabled={busy}
              onClick={() => {
                setRefreshing(true);
                setError("");
                setStep("describe");
              }}
            >
              <Icon name="sparkle" /> Describe again
            </button>
            {error && refreshing && (
              <p className="alert" role="alert">
                {error}
              </p>
            )}
          </div>
        )}
        </div>
        <div className="fields">
          <label>
            Name
            <input
              value={draft.display_name}
              maxLength={100}
              placeholder={suggestedName(draft)}
              onChange={(e) => set({ display_name: e.target.value })}
            />
          </label>
          {wanted && (
            <>
              <div className="field-pair">
                <label>
                  Price (₹)
                  <input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    step="1"
                    value={draft.want_price ?? ""}
                    placeholder="e.g. 2499"
                    onChange={(e) =>
                      set({
                        want_price:
                          e.target.value === ""
                            ? null
                            : Math.max(0, Number(e.target.value)),
                      })
                    }
                  />
                </label>
                <label>
                  Where to buy
                  <input
                    value={draft.want_link || ""}
                    maxLength={500}
                    placeholder="Shop name or a link"
                    onChange={(e) => set({ want_link: e.target.value })}
                  />
                </label>
              </div>
              <fieldset className="row-field">
                <legend>Priority</legend>
                <Chips
                  label="Priority"
                  value={draft.want_priority || "medium"}
                  options={[
                    { value: "high", label: "Must have" },
                    { value: "medium", label: "Want" },
                    { value: "low", label: "Someday" },
                  ]}
                  onChange={(v) => set({ want_priority: v })}
                />
              </fieldset>
            </>
          )}
          <fieldset className="row-field">
            <legend>What is it?</legend>
            <Chips
              label="Category"
              value={draft.category}
              options={categories.map((c) => ({
                value: c,
                label: singular[c],
              }))}
              onChange={(c) => {
                const next = blankFor(c as Item["category"]);
                set({
                  category: next.category,
                  subcategory: next.subcategory,
                  primary_colour:
                    draft.primary_colour === "unknown"
                      ? next.primary_colour
                      : draft.primary_colour,
                });
              }}
            />
          </fieldset>
          <fieldset className="row-field">
            <legend>Type</legend>
            <Chips
              label="Type"
              value={draft.subcategory}
              options={subtypes[draft.category]}
              onChange={(v) => set({ subcategory: v })}
            />
          </fieldset>
          {perfume && (
            <>
              <label>
                Brand or house
                <input
                  value={draft.brand || ""}
                  maxLength={60}
                  placeholder="e.g. Armaf, Lattafa, Chanel"
                  onChange={(e) => set({ brand: e.target.value })}
                  disabled={!notesEnabled}
                />
              </label>
              {notesEnabled ? (
                <>
                  <fieldset>
                    <legend>Is it based on another perfume?</legend>
                    <Chips
                      label="Perfume origin"
                      value={origin}
                      options={[
                        { value: "original", label: "Original" },
                        { value: "inspired", label: "Inspired by" },
                        { value: "clone", label: "Clone / same DNA" },
                      ]}
                      onChange={setOrigin}
                    />
                  </fieldset>
                  {origin !== "original" && (
                    <label>
                      {origin === "clone" ? "Clone of" : "Inspired by"}
                      <input
                        value={draft.inspired_by || ""}
                        maxLength={120}
                        placeholder="e.g. Creed Aventus"
                        onChange={(e) => set({ inspired_by: e.target.value })}
                      />
                    </label>
                  )}
                  {!wanted && (
                    <>
                      <fieldset>
                        <legend>Your rating</legend>
                        <Stars
                          value={draft.rating}
                          onChange={(rating) => set({ rating })}
                        />
                      </fieldset>
                      <label>
                        How it feels on you
                        <textarea
                          rows={3}
                          maxLength={1000}
                          value={draft.impression || ""}
                          placeholder="Opening, dry-down, longevity, compliments, when you'd wear it…"
                          onChange={(e) => set({ impression: e.target.value })}
                        />
                      </label>
                      {shelfEnabled && (
                        <>
                          <fieldset>
                            <legend>When do you wear it?</legend>
                            <div className="choice-chips">
                              {whenOptions.map(({ value, label }) => {
                                const on = whenOf(draft) === value;
                                return (
                                  <button
                                    key={value}
                                    type="button"
                                    aria-pressed={on}
                                    className={on ? "choice-chip chosen" : "choice-chip"}
                                    onClick={() => set({ wear_time: wearTimeFor(on ? "" : value) })}
                                  >
                                    {label}
                                  </button>
                                );
                              })}
                            </div>
                          </fieldset>
                          <fieldset>
                            <legend>What does it smell like?</legend>
                            <div className="choice-chips">
                              {scentTags.map((t) => {
                                const on = tagsOf(draft).includes(t);
                                return (
                                  <button
                                    key={t}
                                    type="button"
                                    aria-pressed={on}
                                    className={on ? "choice-chip chosen" : "choice-chip"}
                                    onClick={() => set({ scent_tags: toggleIn(draft.scent_tags, t, scentTags) })}
                                  >
                                    {nice(t)}
                                  </button>
                                );
                              })}
                            </div>
                          </fieldset>
                          {draft.subcategory !== "deodorant" && <FamilyPicker draft={draft} onChange={(next) => set({ style_tags: next.style_tags })} />}
                          <fieldset>
                            <legend>How much is left?</legend>
                            <Chips
                              label="How much is left"
                              value={draft.fill_level || "unknown"}
                              options={fillLevels.map((f) => ({ value: f, label: fillLabels[f] }))}
                              onChange={(v) => set({ fill_level: v })}
                            />
                          </fieldset>
                          {offerRefill && (
                            <label className="refill-check">
                              <input type="checkbox" checked={refill} onChange={(e) => setRefill(e.target.checked)} />
                              Add a refill to my buy list
                            </label>
                          )}
                        </>
                      )}
                    </>
                  )}
                </>
              ) : (
                <p className="notice">
                  Rating, how it feels and what it's inspired by turn on after a
                  one-time database update. You can note them below for now.
                </p>
              )}
              {shelfEnabled && (
                <label>
                  Bottle size (ml)
                  <input
                    type="number"
                    inputMode="decimal"
                    min={0.5}
                    max={1000}
                    step={0.5}
                    placeholder="e.g. 100"
                    value={draft.bottle_ml ?? ""}
                    onChange={(e) => {
                      const n = parseFloat(e.target.value);
                      set({ bottle_ml: Number.isFinite(n) && n > 0 ? Math.min(n, 1000) : null });
                    }}
                  />
                </label>
              )}
              <fieldset>
                <legend>Season</legend>
                <Chips
                  label="Season"
                  value={draft.season || "unknown"}
                  options={[...seasons, "unknown"]}
                  onChange={(v) => set({ season: v })}
                />
              </fieldset>
            </>
          )}
          <fieldset className="row-field">
            <legend>{perfume ? "Bottle colour" : "Colour"}</legend>
            <ColourPicker
              value={draft.primary_colour}
              hex={draft.colour_hex}
              common={commonColours[perfume ? "fragrance" : "clothes"]}
              onPick={(primary_colour, colour_hex) => set({ primary_colour, colour_hex })}
            />
          </fieldset>
          {!perfume && draft.category !== "accessory" && (
            <fieldset className="row-field">
              <legend>Pattern</legend>
              <Chips
                label="Pattern"
                value={draft.pattern}
                options={[...patterns, "unknown"]}
                onChange={(v) => set({ pattern: v })}
              />
            </fieldset>
          )}
          <details className="more-details">
            <summary>
              <span>More details</span>
              <small className="muted">{moreSummary}</small>
            </summary>
            <div className="more-body">
            <fieldset>
              <legend>Occasion</legend>
              <Chips
                label="Occasion"
                value={draft.formality}
                options={[...occasions, "unknown"]}
                onChange={(v) => set({ formality: v })}
              />
            </fieldset>
            {!perfume && (
              <fieldset>
                <legend>Wear it for</legend>
                <div className="choice-chips">
                  {wearGroups.map((g) => {
                    const on = groupsOf(draft).includes(g);
                    return (
                      <button
                        key={g}
                        type="button"
                        aria-pressed={on}
                        className={on ? "choice-chip chosen" : "choice-chip"}
                        onClick={() => set({ usage_group: toggleGroup(draft.usage_group, g) })}
                      >
                        {wearLabels[g]}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            )}
            <label>
              Notes
              <textarea
                rows={2}
                maxLength={1000}
                value={draft.notes}
                placeholder={
                  perfume
                    ? "Where you bought it, size, anything else"
                    : "Fit, brand, how you like to wear it"
                }
                onChange={(e) => set({ notes: e.target.value })}
              />
            </label>
            </div>
          </details>
          {error && !refreshing && (
            <p className="alert" role="alert">
              {error}
            </p>
          )}
          {!isNew && (
            /* Kept away from Save so it is never tapped by mistake; it still asks first. */
            <button
              type="button"
              className="ghost danger delete-item"
              disabled={busy}
              onClick={() => void act("delete")}
            >
              <Icon name="trash" /> Delete {wanted ? "from buy list" : perfume ? "this perfume" : "this piece"}
            </button>
          )}
        </div>
      </form>
    </Sheet>
  );
}

/** Where the perfume sits on the fragrance wheel; tap the chosen family again to clear it. */
function FamilyPicker({ draft, onChange }: { draft: Item; onChange: (next: Item) => void }) {
  const chosen = chosenFamily(draft);
  const guess = chosen ? "" : estimateFamily(draft);
  return (
    <fieldset>
      <legend>Family on the fragrance wheel</legend>
      <p className="muted small">
        {chosen
          ? `${familyByKey[chosen].label}: ${familyByKey[chosen].blurb}.`
          : guess
            ? `Estimated from its scent: ${familyByKey[guess].label}. Pick one to fix it in place.`
            : "Not placed yet. Pick the family it belongs to."}
      </p>
      {familyGroups.map((g) => (
        <div key={g} className="family-pick">
          <small className={`family-pick-label ${g}`}>{groupLabels[g]}</small>
          <div className="choice-chips">
            {families
              .filter((f) => f.group === g)
              .map((f) => (
                <button
                  key={f.key}
                  type="button"
                  aria-pressed={chosen === f.key}
                  className={chosen === f.key ? "choice-chip chosen" : "choice-chip"}
                  onClick={() => onChange(withFamily(draft, chosen === f.key ? "" : f.key))}
                >
                  {f.label}
                </button>
              ))}
          </div>
        </div>
      ))}
    </fieldset>
  );
}
