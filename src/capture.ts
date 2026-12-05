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

export async function analysePhoto(image: string): Promise<Item> {
  const { data } = await (await db()).auth.getSession();
  if (!data.session) throw new Error("Sign in to analyse photos.");
  const response = await fetch("/api/capture", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${data.session.access_token}`,
    },
    body: JSON.stringify({ image, consent: true }),
  }).catch(() => null);
  if (!response) throw new Error("Could not reach the photo service. Check your connection.");
  const body = await response.json().catch(() => ({}));
  if (!response.ok || !body.item) throw new Error(body.error || "Could not read that photo. Fill in the details yourself.");
  return draftFromSuggestion(body.item);
}
