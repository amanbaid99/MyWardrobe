import { useState } from "react";
import { Chips } from "./Choices";
import { bulkChangeIsEmpty, groupsOf, occasions, seasons, wearGroups, wearLabels, type BulkChange, type Item } from "./domain";
import { Sheet } from "./ui";

const KEEP = "keep";

/** One sheet that changes wear groups, occasion, season and favourite on several pieces at once. */
export function BulkEdit({
  items,
  favourites,
  onApply,
  onClose,
}: {
  items: Item[];
  favourites: boolean;
  onApply: (change: BulkChange) => Promise<void>;
  onClose: () => void;
}) {
  const [groups, setGroups] = useState<Record<string, string>>({});
  const [formality, setFormality] = useState(KEEP);
  const [season, setSeason] = useState(KEEP);
  const [favourite, setFavourite] = useState(KEEP);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const change: BulkChange = {
    addGroups: wearGroups.filter((g) => groups[g] === "add"),
    removeGroups: wearGroups.filter((g) => groups[g] === "remove"),
    formality: formality === KEEP ? undefined : formality,
    season: season === KEEP ? undefined : season,
    favourite: favourite === KEEP ? undefined : favourite === "yes",
  };
  const empty = bulkChangeIsEmpty(change);
  const n = items.length;
  const pieces = `${n} ${n === 1 ? "piece" : "pieces"}`;
  const leave = { value: KEEP, label: "Leave as is" };

  async function apply() {
    setBusy(true);
    setError("");
    try {
      await onApply(change);
    } catch (e) {
      setError((e as Error).message || "Could not save these changes.");
      setBusy(false);
    }
  }

  return (
    <Sheet
      title={`Edit ${pieces}`}
      onClose={onClose}
      footer={
        <>
          <button className="ghost" onClick={onClose}>
            Cancel
          </button>
          <button className="primary" onClick={apply} disabled={empty || busy}>
            {busy ? "Saving…" : `Apply to ${pieces}`}
          </button>
        </>
      }
    >
      <p className="muted bulk-names">{items.map((i) => i.display_name).join(" · ")}</p>
      <fieldset>
        <legend>Wear it for</legend>
        <div className="bulk-groups">
          {wearGroups.map((g) => {
            const has = items.filter((i) => groupsOf(i).includes(g)).length;
            return (
              <div key={g} className="bulk-group">
                <span>
                  {wearLabels[g]}
                  <small className="muted">{has === n ? "On all" : has === 0 ? "On none" : `On ${has} of ${n}`}</small>
                </span>
                <Chips
                  label={wearLabels[g]}
                  value={groups[g] || KEEP}
                  options={[
                    { value: KEEP, label: "Leave" },
                    { value: "add", label: "Add" },
                    { value: "remove", label: "Remove" },
                  ]}
                  onChange={(v) => setGroups((p) => ({ ...p, [g]: v }))}
                />
              </div>
            );
          })}
        </div>
      </fieldset>
      <fieldset>
        <legend>Occasion</legend>
        <Chips label="Occasion" value={formality} options={[leave, ...occasions, "unknown"]} onChange={setFormality} />
      </fieldset>
      <fieldset>
        <legend>Season</legend>
        <Chips label="Season" value={season} options={[leave, ...seasons, "unknown"]} onChange={setSeason} />
      </fieldset>
      {favourites && (
        <fieldset>
          <legend>Favourite</legend>
          <Chips
            label="Favourite"
            value={favourite}
            options={[leave, { value: "yes", label: "Favourite" }, { value: "no", label: "Not a favourite" }]}
            onChange={setFavourite}
          />
        </fieldset>
      )}
      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}
    </Sheet>
  );
}
