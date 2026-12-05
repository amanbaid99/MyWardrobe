import { useRef, useState, type FormEvent } from "react";
import { analysePhoto, resizePhoto } from "./capture";
import { Chips, ColourChoices } from "./Choices";
import {
  blankFor,
  categories,
  occasions,
  patterns,
  seasons,
  singular,
  subtypes,
  suggestedName,
  type Item,
} from "./domain";
import { Garment } from "./Garment";
import { Icon } from "./Icon";
import { Sheet, Stars, tint } from "./ui";

type Step = "start" | "analysing" | "form";

export function ItemSheet({
  initial,
  canAnalyse,
  notesEnabled,
  onSave,
  onDelete,
  onClose,
}: {
  initial: Item;
  canAnalyse: boolean;
  notesEnabled: boolean;
  onSave: (item: Item) => Promise<void>;
  onDelete: (item: Item) => Promise<void>;
  onClose: () => void;
}) {
  const isNew = !initial.item_id;
  const [step, setStep] = useState<Step>(isNew ? "start" : "form");
  const [draft, setDraft] = useState<Item>(initial);
  const [fromPhoto, setFromPhoto] = useState(false);
  const originOf = (i: Item) => (i.is_clone ? "clone" : i.inspired_by ? "inspired" : "original");
  const [origin, setOrigin] = useState(originOf(initial));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const fileInput = useRef<HTMLInputElement>(null);
  const perfume = draft.category === "fragrance";
  const set = (patch: Partial<Item>) => setDraft((d) => ({ ...d, ...patch }));
  const dirty = JSON.stringify(draft) !== JSON.stringify(initial) || origin !== originOf(initial);

  function close() {
    if (busy) return;
    if (step === "form" && dirty && !confirm("Discard this piece?")) return;
    onClose();
  }

  async function photoChosen(file: File | undefined) {
    if (!file) return;
    setError("");
    setStep("analysing");
    try {
      const image = await resizePhoto(file);
      const suggestion = await analysePhoto(image);
      setDraft({ ...suggestion, display_name: suggestion.display_name || suggestedName(suggestion) });
      setOrigin(originOf(suggestion));
      setFromPhoto(true);
      setStep("form");
    } catch (e) {
      setError((e as Error).message);
      setStep("start");
    } finally {
      if (fileInput.current) fileInput.current.value = "";
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const lineage =
        draft.category !== "fragrance" || origin === "original"
          ? { inspired_by: "", is_clone: false }
          : { inspired_by: (draft.inspired_by || "").trim(), is_clone: origin === "clone" };
      await onSave({
        ...draft,
        ...(notesEnabled ? lineage : {}),
        brand: (draft.brand || "").trim(),
        display_name: draft.display_name.trim() || suggestedName(draft),
      });
    } catch (err) {
      setError((err as Error).message || "Could not save. Your changes are still here.");
      setBusy(false);
    }
  }

  async function act(next: "delete" | "archive" | "restore") {
    if (next === "delete" && !confirm(`Delete “${draft.display_name}” permanently?`)) return;
    setBusy(true);
    setError("");
    try {
      if (next === "delete") await onDelete(initial);
      else await onSave({ ...initial, lifecycle_status: next === "archive" ? "archived" : "active" });
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  const title = isNew ? (perfume ? "Add a perfume" : "Add a piece") : draft.display_name || "Edit";

  if (step !== "form")
    return (
      <Sheet title={title} onClose={close}>
        {step === "analysing" ? (
          <div className="analysing" role="status">
            <span className="spinner" />
            <p>Reading colour, type and details…</p>
            <p className="muted small">Your photo is only used for this and is not saved.</p>
          </div>
        ) : (
          <div className="start">
            <input
              ref={fileInput}
              type="file"
              accept="image/*"
              capture="environment"
              hidden
              data-testid="photo-input"
              onChange={(e) => void photoChosen(e.target.files?.[0])}
            />
            <button className="big-choice" disabled={!canAnalyse} onClick={() => fileInput.current?.click()}>
              <Icon name="camera" />
              <span>
                <b>Snap or upload a photo</b>
                <small>
                  {canAnalyse
                    ? "AI fills in the details. Any background or lighting is fine. The photo is never stored."
                    : "Sign in to use photo capture."}
                </small>
              </span>
            </button>
            <button className="big-choice" onClick={() => setStep("form")}>
              <Icon name="edit" />
              <span>
                <b>Fill it in myself</b>
                <small>Pick the type, colour and occasion with a few taps.</small>
              </span>
            </button>
            {error && (
              <p className="alert" role="alert">
                {error}
              </p>
            )}
            {canAnalyse && (
              <p className="muted small">
                Photos are sent to a third-party AI model only to read details, then discarded.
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
              <button type="button" className="ghost danger" disabled={busy} onClick={() => void act("delete")}>
                <Icon name="trash" /> Delete
              </button>
              <button
                type="button"
                className="ghost"
                disabled={busy}
                onClick={() => void act(initial.lifecycle_status === "archived" ? "restore" : "archive")}
              >
                <Icon name="archive" /> {initial.lifecycle_status === "archived" ? "Restore" : "Archive"}
              </button>
            </div>
          )}
          <button className="primary" form="item-form" disabled={busy}>
            {busy ? "Saving…" : isNew ? "Save to wardrobe" : "Save changes"}
          </button>
        </>
      }
    >
      <form id="item-form" className="item-form" onSubmit={submit}>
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
          {fromPhoto && <span className="preview-note">Suggested from your photo. Check and adjust.</span>}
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
          <fieldset>
            <legend>What is it?</legend>
            <Chips
              label="Category"
              value={draft.category}
              options={categories.map((c) => ({ value: c, label: singular[c] }))}
              onChange={(c) => {
                const next = blankFor(c as Item["category"]);
                set({
                  category: next.category,
                  subcategory: next.subcategory,
                  primary_colour: draft.primary_colour === "unknown" ? next.primary_colour : draft.primary_colour,
                });
              }}
            />
          </fieldset>
          <fieldset>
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
                  <fieldset>
                    <legend>Your rating</legend>
                    <Stars value={draft.rating} onChange={(rating) => set({ rating })} />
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
                </>
              ) : (
                <p className="notice">
                  Rating, how it feels and what it's inspired by turn on after a one-time database update. You can note
                  them below for now.
                </p>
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
          <fieldset>
            <legend>{perfume ? "Bottle colour" : "Colour"}</legend>
            <ColourChoices value={draft.primary_colour} onChange={(v) => set({ primary_colour: v })} compact />
          </fieldset>
          {!perfume && draft.category !== "accessory" && (
            <fieldset>
              <legend>Pattern</legend>
              <Chips
                label="Pattern"
                value={draft.pattern}
                options={[...patterns, "unknown"]}
                onChange={(v) => set({ pattern: v })}
              />
            </fieldset>
          )}
          <fieldset>
            <legend>Occasion</legend>
            <Chips
              label="Occasion"
              value={draft.formality}
              options={[...occasions, "unknown"]}
              onChange={(v) => set({ formality: v })}
            />
          </fieldset>
          <label>
            Notes
            <textarea
              rows={2}
              maxLength={1000}
              value={draft.notes}
              placeholder={perfume ? "Where you bought it, size, anything else" : "Fit, brand, how you like to wear it"}
              onChange={(e) => set({ notes: e.target.value })}
            />
          </label>
          {error && (
            <p className="alert" role="alert">
              {error}
            </p>
          )}
        </div>
      </form>
    </Sheet>
  );
}
