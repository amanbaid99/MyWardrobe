import { db } from "./db";
import { draftFromSuggestion, type Item } from "./domain";

/** Shrinks a camera photo in the browser. Only this copy is sent, and it is never stored. */
export async function resizePhoto(file: File, max = 1280): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Choose a photo.");
  if (file.size > 15_000_000) throw new Error("That photo is too large. Try one under 15 MB.");
  const bitmap = await createImageBitmap(file);
  const ratio = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * ratio);
  canvas.height = Math.round(bitmap.height * ratio);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close?.();
  return canvas.toDataURL("image/jpeg", 0.8);
}

export const analysePhoto = (image: string) => analyse({ image });
/** Same reader as photos, from a few words like "maroon and navy check shirt, slim fit". */
export const analyseText = (text: string) => analyse({ text: text.trim().slice(0, 600) });

async function analyse(input: { image: string } | { text: string }): Promise<Item> {
  const { data } = await (await db()).auth.getSession();
  if (!data.session) throw new Error("image" in input ? "Sign in to analyse photos." : "Sign in to use AI fill-in.");
  const response = await fetch("/api/capture", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${data.session.access_token}`,
    },
    body: JSON.stringify({ ...input, consent: true }),
  }).catch(() => null);
  if (!response) throw new Error("Could not reach the photo service. Check your connection.");
  const body = await response.json().catch(() => ({}));
  if (!response.ok || !body.item) throw new Error(body.error || ("image" in input ? "Could not read that photo." : "Could not read that description.") + " Fill in the details yourself.");
  return draftFromSuggestion(body.item);
}
