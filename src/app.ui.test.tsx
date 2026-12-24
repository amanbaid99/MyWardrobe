import { beforeEach, expect, test, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { App } from "./main";
import { bottleShape } from "./Garment";

const api = vi.hoisted(() => ({ rpc: vi.fn(), session: vi.fn() }));
vi.mock("./client", () => ({
  supabase: {
    rpc: api.rpc,
    auth: {
      getSession: api.session,
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
      signOut: vi.fn(async () => ({ error: null })),
    },
  },
}));

const liveSession = { data: { session: { user: { id: "u1", email: "me@example.com" }, access_token: "t" } }, error: null };
const shirt = {
  item_id: "i1",
  display_name: "Blue oxford",
  category: "top",
  subcategory: "shirt",
  primary_colour: "blue",
  pattern: "solid",
  fit: "unknown",
  formality: "smart",
  notes: "",
  lifecycle_status: "active",
  created_at: "2026-12-01T00:00:00Z",
};

beforeEach(() => {
  api.session.mockResolvedValue({ data: { session: null }, error: null });
  api.rpc.mockReset();
});

async function openSample() {
  render(<App />);
  fireEvent.click(screen.getByRole("button", { name: "Explore a sample wardrobe" }));
  await screen.findByRole("heading", { name: "Closet" });
}

test("sample closet groups pieces and filters favourites", async () => {
  await openSample();
  expect(screen.getByRole("heading", { name: "Tops" })).toBeTruthy();
  fireEvent.click(within(screen.getByRole("group", { name: "Filter closet" })).getByRole("button", { name: /Favourites/ }));
  expect(screen.getByRole("button", { name: "Open Oxford shirt" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Open White tee" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Remove Oxford shirt from favourites" }));
  expect(screen.queryByRole("button", { name: "Open Oxford shirt" })).toBeNull();
});

test("adding a piece by hand suggests a name and shows it in the closet", async () => {
  await openSample();
  fireEvent.click(screen.getByRole("button", { name: "Add a piece" }));
  expect(screen.getByRole("button", { name: /Upload a photo/ }).hasAttribute("disabled")).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: /Add manually/ }));
  const form = screen.getByRole("dialog", { name: "Add a piece" });
  fireEvent.click(within(within(form).getAllByRole("group", { name: "Type" }).at(-1)!).getByRole("button", { name: "Polo" }));
  fireEvent.click(within(form).getByRole("button", { name: "Olive" }));
  fireEvent.click(within(within(form).getAllByRole("group", { name: "Pattern" }).at(-1)!).getByRole("button", { name: "Striped" }));
  expect((within(form).getByLabelText("Name") as HTMLInputElement).placeholder).toBe("Olive striped polo");
  fireEvent.click(screen.getByRole("button", { name: "Save to wardrobe" }));
  expect(await screen.findByRole("button", { name: "Open Olive striped polo" })).toBeTruthy();
});

test("perfume journal records lineage, rating and how it feels", async () => {
  await openSample();
  fireEvent.click(screen.getAllByRole("button", { name: /Perfumes/ })[0]);
  await screen.findByRole("heading", { name: "Perfumes" });
  expect(screen.getByText("Clone of Creed Aventus")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Add a perfume" }));
  fireEvent.click(screen.getByRole("button", { name: /Add manually/ }));
  const form = screen.getByRole("dialog", { name: "Add a perfume" });
  fireEvent.change(within(form).getByLabelText("Name"), { target: { value: "Khamrah" } });
  fireEvent.change(within(form).getByLabelText("Brand or house"), { target: { value: "Lattafa" } });
  fireEvent.click(within(form).getByRole("button", { name: "Inspired by" }));
  fireEvent.change(within(form).getByLabelText("Inspired by"), { target: { value: "Kilian Angels' Share" } });
  fireEvent.click(within(form).getByRole("button", { name: "4 stars" }));
  fireEvent.change(within(form).getByLabelText("How it feels on you"), { target: { value: "Boozy cinnamon, cosy." } });
  fireEvent.click(screen.getByRole("button", { name: "Save to wardrobe" }));
  expect(await screen.findByText("Inspired by Kilian Angels' Share")).toBeTruthy();
  expect(screen.getAllByLabelText("4 out of 5").length).toBeGreaterThan(0);
  // The card stays short; how it feels lives in the sheet.
  expect(screen.queryByText("Boozy cinnamon, cosy.")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Open Khamrah" }));
  expect((screen.getByLabelText("How it feels on you") as HTMLTextAreaElement).value).toBe("Boozy cinnamon, cosy.");
});


test("buy list adds wishes with price and moves bought items into the closet", async () => {
  await openSample();
  fireEvent.click(screen.getAllByRole("button", { name: /Buy list/ })[0]);
  await screen.findByRole("heading", { name: "Buy list" });
  expect(screen.queryByRole("button", { name: "Open White linen shirt" })).toBeTruthy();
  expect(screen.getByRole("link", { name: /Shop/ }).getAttribute("rel")).toContain("noopener");
  fireEvent.click(screen.getByRole("button", { name: "Add to buy list" }));
  fireEvent.click(screen.getByRole("button", { name: /Add manually/ }));
  const form = screen.getByRole("dialog", { name: "Add to buy list" });
  fireEvent.change(within(form).getByLabelText("Name"), { target: { value: "Navy overshirt" } });
  fireEvent.change(within(form).getByLabelText("Price (₹)"), { target: { value: "3299" } });
  fireEvent.click(within(form).getByRole("button", { name: "Must have" }));
  fireEvent.click(screen.getByRole("button", { name: "Save to buy list" }));
  expect(await screen.findByText("Navy overshirt added to your buy list.")).toBeTruthy();
  expect(screen.getByText("₹3,299")).toBeTruthy();
  // Wishes stay out of the closet until bought.
  const card = screen.getByRole("button", { name: "Open Navy overshirt" }).closest("article")!;
  fireEvent.click(within(card as HTMLElement).getByRole("button", { name: /Bought it/ }));
  expect(await screen.findByText("Navy overshirt moved to your closet.")).toBeTruthy();
  fireEvent.click(screen.getAllByRole("button", { name: /Closet/ })[0]);
  expect(await screen.findByRole("button", { name: "Open Navy overshirt" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Open White linen shirt" })).toBeNull();
});

test("outfit builder suggests, locks and saves a look", async () => {
  await openSample();
  fireEvent.click(screen.getAllByRole("button", { name: /Outfits/ })[0]);
  await screen.findByRole("heading", { name: "Outfits" });
  expect(screen.getByRole("button", { name: "Open Weekend easy" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Choose top" }));
  fireEvent.click(within(screen.getByRole("group", { name: "Choose top" })).getByRole("button", { name: /White tee/ }));
  expect(screen.getByRole("button", { name: "Unlock top" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: /Suggest an outfit|Shuffle/ }));
  expect(screen.getByRole("button", { name: "Top: White tee. Change" })).toBeTruthy();
  fireEvent.change(screen.getByLabelText("Outfit name"), { target: { value: "Coffee run" } });
  fireEvent.click(screen.getByRole("button", { name: "Save look" }));
  expect(await screen.findByRole("button", { name: "Open Coffee run" })).toBeTruthy();
});

test("live account without the database update keeps working and explains what is off", async () => {
  api.session.mockResolvedValue(liveSession);
  api.rpc.mockImplementation(async (name: string) =>
    name === "wardrobe_bootstrap"
      ? { data: { access: true, items: [shirt] }, error: null }
      : { data: null, error: { code: "PGRST202", message: "Could not find the function" } },
  );
  render(<App />);
  expect(await screen.findByRole("button", { name: "Open Blue oxford" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: /to favourites/ })).toBeNull();
  fireEvent.click(screen.getAllByRole("button", { name: /Perfumes/ })[0]);
  expect(await screen.findByText(/turn on after a one-time database update/)).toBeTruthy();
});

test("photo capture fills the form from AI and never stores the photo", async () => {
  api.session.mockResolvedValue(liveSession);
  api.rpc.mockImplementation(async (name: string, args: { payload?: Record<string, unknown> }) =>
    name === "wardrobe_bootstrap"
      ? { data: { access: true, items: [] }, error: null }
      : name === "wardrobe_list_outfits"
        ? { data: [], error: null }
        : { data: { ...args.payload, item_id: "new-1", created_at: "2026-12-05T00:00:00Z" }, error: null },
  );
  vi.stubGlobal("createImageBitmap", vi.fn(async () => ({ width: 3000, height: 2000, close() {} })));
  HTMLCanvasElement.prototype.getContext = vi.fn(() => ({ drawImage() {} })) as never;
  HTMLCanvasElement.prototype.toDataURL = vi.fn(() => "data:image/jpeg;base64,/9j/AA==");
  const fetchMock = vi.fn(async () => ({
    ok: true,
    json: async () => ({
      item: { category: "bottom", subcategory: "jeans", primary_colour: "navy", pattern: "solid", formality: "casual", display_name: "Dark jeans" },
    }),
  }));
  vi.stubGlobal("fetch", fetchMock);
  render(<App />);
  await screen.findByRole("heading", { name: "Closet" });
  fireEvent.click(screen.getByRole("button", { name: "Add a piece" }));
  const file = new File(["x"], "photo.jpg", { type: "image/jpeg" });
  fireEvent.change(screen.getByTestId("photo-input"), { target: { files: [file] } });
  expect(await screen.findByText(/Suggested from your photo/)).toBeTruthy();
  expect((screen.getByLabelText("Name") as HTMLInputElement).value).toBe("Dark jeans");
  const sent = JSON.parse((fetchMock.mock.calls[0] as unknown as [string, { body: string }])[1].body);
  expect(sent.consent).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Save to wardrobe" }));
  await waitFor(() => expect(api.rpc).toHaveBeenCalledWith("wardrobe_save_item", expect.anything()));
  const saveCall = api.rpc.mock.calls.find((c) => c[0] === "wardrobe_save_item")!;
  expect(JSON.stringify(saveCall[1])).not.toContain("base64");
  expect(saveCall[1].payload.category).toBe("bottom");
  vi.unstubAllGlobals();
});

test("describing a piece fills the form from AI with colours for the drawing", async () => {
  api.session.mockResolvedValue(liveSession);
  api.rpc.mockImplementation(async (name: string, args: { payload?: Record<string, unknown> }) =>
    name === "wardrobe_bootstrap"
      ? { data: { access: true, items: [] }, error: null }
      : name === "wardrobe_list_outfits"
        ? { data: [], error: null }
        : { data: { ...args.payload, item_id: "new-2", created_at: "2026-12-24T00:00:00Z" }, error: null },
  );
  const fetchMock = vi.fn(async () => ({
    ok: true,
    json: async () => ({
      item: {
        category: "top", subcategory: "shirt", primary_colour: "pink", pattern: "striped", pattern_detail: "pinstripe",
        other_colours: ["white", "nonsense"], sleeve_length: "full", material: "cotton", formality: "formal",
        display_name: "Pink striped formal shirt",
      },
    }),
  }));
  vi.stubGlobal("fetch", fetchMock);
  render(<App />);
  await screen.findByRole("heading", { name: "Closet" });
  fireEvent.click(screen.getByRole("button", { name: "Add a piece" }));
  fireEvent.click(screen.getByRole("button", { name: /Describe it/ }));
  fireEvent.change(screen.getByLabelText(/Describe it in a few words/), { target: { value: "pink pinstripe formal shirt" } });
  fireEvent.click(screen.getByRole("button", { name: "Fill in details" }));
  expect(await screen.findByText(/Suggested from your description/)).toBeTruthy();
  const sent = JSON.parse((fetchMock.mock.calls[0] as unknown as [string, { body: string }])[1].body);
  expect(sent).toMatchObject({ text: "pink pinstripe formal shirt", consent: true });
  expect(sent.image).toBeUndefined();
  expect((screen.getByLabelText("Notes") as HTMLTextAreaElement).value).toBe("Also white. Pinstripe.");
  fireEvent.click(screen.getByRole("button", { name: "Save to wardrobe" }));
  await waitFor(() => expect(api.rpc).toHaveBeenCalledWith("wardrobe_save_item", expect.anything()));
  const saveCall = api.rpc.mock.calls.find((c) => c[0] === "wardrobe_save_item")!;
  expect(saveCall[1].payload).toMatchObject({ sleeve_length: "full", material: "cotton", pattern: "striped" });
  vi.unstubAllGlobals();
});

test("an existing piece can be refreshed from a new photo, keeping what the owner set", async () => {
  api.session.mockResolvedValue(liveSession);
  const saved = {
    item_id: "s1", display_name: "Maroon and navy check shirt", category: "top", subcategory: "shirt",
    primary_colour: "multicolour", pattern: "checked", fit: "slim", formality: "casual", notes: "Size M.",
    lifecycle_status: "active", created_at: "2026-12-19T00:00:00Z", brand: "Abercrombie & Fitch", favourite: true,
    usage_group: "out", sleeve_length: "unknown", material: "unknown",
  };
  api.rpc.mockImplementation(async (name: string, args: { payload?: Record<string, unknown> }) =>
    name === "wardrobe_bootstrap"
      ? { data: { access: true, items: [saved] }, error: null }
      : name === "wardrobe_list_outfits"
        ? { data: [], error: null }
        : { data: { ...saved, ...args.payload }, error: null },
  );
  vi.stubGlobal("createImageBitmap", vi.fn(async () => ({ width: 800, height: 600, close() {} })));
  HTMLCanvasElement.prototype.getContext = vi.fn(() => ({ drawImage() {} })) as never;
  HTMLCanvasElement.prototype.toDataURL = vi.fn(() => "data:image/jpeg;base64,/9j/AA==");
  vi.stubGlobal("fetch", vi.fn(async () => ({
    ok: true,
    json: async () => ({
      item: {
        category: "top", subcategory: "shirt", primary_colour: "maroon", colour_hex: "#6e2b3a", other_colours: ["navy"],
        pattern: "checked", pattern_detail: "tartan", sleeve_length: "full", formality: "formal", display_name: "Plaid shirt",
      },
    }),
  })));
  render(<App />);
  fireEvent.click(await screen.findByRole("button", { name: "Open Maroon and navy check shirt" }));
  const edit = screen.queryByRole("button", { name: "Edit" });
  if (edit) fireEvent.click(edit);
  fireEvent.change(screen.getByTestId("refresh-photo-input"), { target: { files: [new File(["x"], "p.jpg", { type: "image/jpeg" })] } });
  expect(await screen.findByText(/Updated from your photo: colour, shade, sleeve, colour notes/)).toBeTruthy();
  expect((screen.getByLabelText("Name") as HTMLInputElement).value).toBe("Maroon and navy check shirt");
  fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
  await waitFor(() => expect(api.rpc).toHaveBeenCalledWith("wardrobe_save_item", expect.anything()));
  const payload = api.rpc.mock.calls.find((c) => c[0] === "wardrobe_save_item")![1].payload;
  expect(payload).toMatchObject({
    item_id: "s1", primary_colour: "maroon", colour_hex: "#6e2b3a", sleeve_length: "full", notes: "Size M. Also navy. Tartan.",
    formality: "casual", brand: "Abercrombie & Fitch", favourite: true, display_name: "Maroon and navy check shirt",
  });
  expect(JSON.stringify(payload)).not.toContain("base64");
  vi.unstubAllGlobals();
});

test("returning user sees a loading splash, not the signed-out page", async () => {
  localStorage.setItem("wardrobe-auth-v1", "{}");
  let resolve!: (v: unknown) => void;
  api.session.mockReturnValue(new Promise((r) => (resolve = r)));
  render(<App />);
  expect(screen.getByRole("status", { name: "Opening your wardrobe" })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "Explore a sample wardrobe" })).toBeNull();
  resolve({ data: { session: null }, error: null });
  await screen.findByRole("button", { name: "Explore a sample wardrobe" });
  localStorage.removeItem("wardrobe-auth-v1");
});

test("pieces can be tagged for work and the closet and outfits filter by it", async () => {
  await openSample();
  fireEvent.click(screen.getByRole("button", { name: "Add a piece" }));
  fireEvent.click(screen.getByRole("button", { name: /Add manually/ }));
  const form = screen.getByRole("dialog", { name: "Add a piece" });
  fireEvent.click(within(within(form).getAllByRole("group", { name: "Type" }).at(-1)!).getByRole("button", { name: "Shirt" }));
  fireEvent.click(within(form).getByRole("button", { name: "Charcoal" }));
  const wear = within(form).getByRole("group", { name: "Wear it for" });
  fireEvent.click(within(wear).getByRole("button", { name: "Work" }));
  expect(within(wear).getByRole("button", { name: "Work" }).getAttribute("aria-pressed")).toBe("true");
  fireEvent.click(screen.getByRole("button", { name: "Save to wardrobe" }));
  await screen.findByRole("button", { name: /Open Charcoal/ });
  fireEvent.click(within(screen.getByRole("group", { name: "Filter closet" })).getByRole("button", { name: /Work/ }));
  expect(screen.getAllByRole("button", { name: /^Open / })).toHaveLength(1);
  fireEvent.click(screen.getAllByRole("button", { name: /Outfits/ })[0]);
  await screen.findByRole("heading", { name: "Outfits" });
  fireEvent.click(within(screen.getByRole("group", { name: "Outfit for" })).getByRole("button", { name: "Work" }));
  fireEvent.click(screen.getByRole("button", { name: "Choose top" }));
  const tops = within(screen.getByRole("group", { name: "Choose top" })).getAllByRole("button");
  expect(tops.map((b) => b.textContent)).toEqual(["None", expect.stringMatching(/Charcoal/)]);
  expect(screen.getByRole("button", { name: /No bottom for work|Choose bottom/ })).toBeTruthy();
});

test("colour shows common swatches, more on request, and any picked shade", async () => {
  await openSample();
  fireEvent.click(screen.getByRole("button", { name: "Add a piece" }));
  fireEvent.click(screen.getByRole("button", { name: /Add manually/ }));
  const form = screen.getByRole("dialog", { name: "Add a piece" });
  const common = within(form).getByRole("group", { name: "Common colours" });
  expect(within(common).getByRole("button", { name: "Navy" })).toBeTruthy();
  expect(within(common).queryByRole("button", { name: "Lilac" })).toBeNull();
  fireEvent.click(within(form).getByRole("button", { name: "More colours" }));
  fireEvent.click(within(within(form).getByRole("group", { name: "All colours" })).getByRole("button", { name: "Lilac" }));
  expect(within(common).getByRole("button", { name: "Lilac" }).getAttribute("aria-pressed")).toBe("true");
  fireEvent.change(within(form).getByLabelText("Pick any colour"), { target: { value: "#1f2a44" } });
  expect(within(form).getByText("Your colour, closest to navy")).toBeTruthy();
  expect((within(form).getByLabelText("Name") as HTMLInputElement).placeholder).toMatch(/^Navy/);
});

test("outfit builder hides optional slots you have nothing for", async () => {
  const jeans = { ...shirt, item_id: "i2", display_name: "Blue jeans", category: "bottom", subcategory: "jeans" };
  api.session.mockResolvedValue(liveSession);
  api.rpc.mockImplementation(async (name: string) =>
    name === "wardrobe_bootstrap"
      ? { data: { access: true, items: [shirt, jeans] }, error: null }
      : { data: [], error: null },
  );
  render(<App />);
  await screen.findByRole("button", { name: "Open Blue oxford" });
  fireEvent.click(screen.getAllByRole("button", { name: /Outfits/ })[0]);
  await screen.findByRole("heading", { name: "Outfits" });
  const builder = within(screen.getByRole("region", { name: "Outfit builder" }));
  expect(builder.getByRole("button", { name: "Choose top" })).toBeTruthy();
  expect(builder.getByRole("button", { name: /shoes/i })).toBeTruthy();
  expect(builder.queryByRole("button", { name: /accessory/i })).toBeNull();
  expect(builder.queryByRole("button", { name: /layer/i })).toBeNull();
  expect(builder.queryByRole("button", { name: /perfume/i })).toBeNull();
});

test("known sneaker brands get a side mark; others and formal shoes do not", async () => {
  const { brandMark, Garment } = await import("./Garment");
  const { blankFor } = await import("./domain");
  expect(brandMark({ brand: "New Balance", display_name: "530" })).toBe("new-balance");
  expect(brandMark({ brand: "", display_name: "Puma Roma 24" })).toBe("puma");
  expect(brandMark({ brand: "Nike" })).toBe("nike");
  expect(brandMark({ brand: "Adidas" })).toBe("adidas");
  expect(brandMark({ brand: "H&M", display_name: "Brown tee" })).toBeNull();
  const sneaker = { ...blankFor("shoes"), subcategory: "sneakers", brand: "Puma", primary_colour: "black" };
  const { container, rerender } = render(<Garment item={sneaker} />);
  expect(container.querySelectorAll(".mark-puma")).toHaveLength(1);
  rerender(<Garment item={{ ...sneaker, subcategory: "formal-shoes" }} />);
  expect(container.querySelector(".brand-mark")).toBeNull();
});

async function openPerfumes() {
  await openSample();
  fireEvent.click(screen.getAllByRole("button", { name: /Perfumes/ })[0]);
  await screen.findByRole("heading", { name: "Perfumes" });
}

test("perfume shelf shows bottle on a short card, with wear time as its section only", async () => {
  await openPerfumes();
  const night = screen.getByRole("region", { name: "Night" });
  const cdnim = within(night).getByRole("button", { name: "Open Club de Nuit Intense Man" });
  expect(cdnim.textContent).toContain("105 ml");
  expect(cdnim.textContent).toContain("Running low");
  // The section heading already says when; the card repeats no wear-time tag.
  expect(cdnim.textContent).not.toContain("Night");
  expect(cdnim.textContent).not.toContain("Daily");
  // Scent tags and how it feels stay in the sheet to keep the card short.
  expect(cdnim.textContent).not.toContain("Smoky");
});

test("running low adds a refill, and buying it tops up the same bottle", async () => {
  await openPerfumes();
  fireEvent.click(screen.getAllByRole("button", { name: "Open Bleu de Chanel" })[0]);
  const form = screen.getByRole("dialog", { name: "Bleu de Chanel" });
  fireEvent.click(within(within(form).getByRole("group", { name: "When do you wear it?" })).getByRole("button", { name: "Night" }));
  fireEvent.click(within(within(form).getByRole("group", { name: "How much is left" })).getByRole("button", { name: "Running low" }));
  expect((within(form).getByLabelText("Add a refill to my buy list") as HTMLInputElement).checked).toBe(true);
  fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
  expect(await screen.findByText("Bleu de Chanel saved. Refill added to your buy list.")).toBeTruthy();
  expect(screen.getAllByRole("button", { name: "Open Bleu de Chanel" })[0].textContent).toMatch(/100 ml.*Running low/);
  // Re-opening does not offer a second refill.
  fireEvent.click(screen.getAllByRole("button", { name: "Open Bleu de Chanel" })[0]);
  expect(screen.queryByLabelText("Add a refill to my buy list")).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Close" }));

  fireEvent.click(screen.getAllByRole("button", { name: /Buy list/ })[0]);
  await screen.findByRole("heading", { name: "Buy list" });
  const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
  const card = screen.getAllByRole("button", { name: "Open Bleu de Chanel" })[0].closest("article")!;
  fireEvent.click(within(card as HTMLElement).getByRole("button", { name: /Bought it/ }));
  expect(await screen.findByText("Bleu de Chanel topped up and taken off your buy list.")).toBeTruthy();
  expect(confirm).toHaveBeenCalledWith(expect.stringContaining("already have Bleu de Chanel"));
  confirm.mockRestore();
  expect(screen.queryByRole("button", { name: "Open Bleu de Chanel" })).toBeNull();
  fireEvent.click(screen.getAllByRole("button", { name: /Perfumes/ })[0]);
  await screen.findByRole("heading", { name: "Perfumes" });
  expect(screen.getAllByRole("button", { name: "Open Bleu de Chanel" })[0].textContent).toContain("100 ml");
  expect(screen.getAllByRole("button", { name: "Open Bleu de Chanel" })[0].textContent).not.toContain("Running low");
  // Topped up, not duplicated: still two bottles on the shelf.
  expect(screen.getByText(/^2 bottles/)).toBeTruthy();
});


test("the perfume list groups by when, with no filter bar or role view", async () => {
  await openPerfumes();
  const views = screen.getByRole("group", { name: "View perfumes" });
  expect(within(views).getByRole("button", { name: "List" }).getAttribute("aria-pressed")).toBe("true");
  expect(within(views).queryByRole("button", { name: "By when" })).toBeNull();
  expect(screen.queryByRole("group", { name: "Filter perfumes" })).toBeNull();
  const night = screen.getByRole("region", { name: "Night" });
  expect(within(night).getByRole("button", { name: "Open Club de Nuit Intense Man" })).toBeTruthy();
  const versatile = screen.getByRole("region", { name: "Versatile" });
  expect(within(versatile).getByRole("button", { name: "Open Bleu de Chanel" })).toBeTruthy();
  expect(within(night).queryByRole("button", { name: "Open Bleu de Chanel" })).toBeNull();
  expect(screen.queryByRole("region", { name: "Daily" })).toBeNull();
  expect(screen.queryByText(/Daily|Special/)).toBeNull();
  expect(within(views).queryByRole("button", { name: "By role" })).toBeNull();
});

test("pairings are gone for now: no Pairings view, no layering picker", async () => {
  await openPerfumes();
  const views = screen.getByRole("group", { name: "View perfumes" });
  expect(within(views).queryByRole("button", { name: /Pairings/ })).toBeNull();
  expect(screen.queryByRole("button", { name: /New pairing/ })).toBeNull();
  fireEvent.click(within(views).getByRole("button", { name: "Wheel" }));
  expect(screen.queryByRole("region", { name: "Pairings to try" })).toBeNull();
  fireEvent.click(within(views).getByRole("button", { name: "List" }));
  fireEvent.click(screen.getAllByRole("button", { name: "Open Bleu de Chanel" })[0]);
  expect(within(screen.getByRole("dialog", { name: "Bleu de Chanel" })).queryByRole("group", { name: "Layers well with" })).toBeNull();
});

test("the fragrance wheel places perfumes and lets you fix a family", async () => {
  await openPerfumes();
  fireEvent.click(within(screen.getByRole("group", { name: "View perfumes" })).getByRole("button", { name: "Wheel" }));
  expect(screen.getByRole("img", { name: "Fragrance wheel with your perfumes" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Bleu de Chanel: Woods. Open" })).toBeTruthy();
  expect(screen.getByRole("button", { name: "Club de Nuit Intense Man: Dry Woods (estimated). Open" })).toBeTruthy();
  expect(screen.queryByRole("group", { name: "Filter perfumes" })).toBeNull();

  // Fix the estimated one in place from its sheet.
  fireEvent.click(within(screen.getByRole("region", { name: "Where each perfume sits" })).getByRole("button", { name: /Club de Nuit Intense Man/ }));
  const form = screen.getByRole("dialog", { name: "Club de Nuit Intense Man" });
  const picker = within(form).getByRole("group", { name: "Family on the fragrance wheel" });
  expect(picker.textContent).toMatch(/Estimated from its scent: Dry Woods/);
  fireEvent.click(within(picker).getByRole("button", { name: "Fruity" }));
  fireEvent.click(within(form).getByRole("button", { name: "Save changes" }));
  expect(await screen.findByRole("button", { name: "Club de Nuit Intense Man: Fruity. Open" })).toBeTruthy();
});

test("perfume bottles are drawn by size: thin vial, compact 50 ml, larger 100 ml, small attar", () => {
  const vial = bottleShape("eau-de-parfum", 10);
  const fifty = bottleShape("eau-de-parfum", 50);
  const hundred = bottleShape("eau-de-parfum", 100);
  const attar = bottleShape("attar", null);
  expect(vial.w).toBeLessThan(fifty.w);
  expect(fifty.w).toBeLessThan(hundred.w);
  expect(vial.h).toBeGreaterThan(vial.w * 2);
  expect(attar.h).toBeLessThan(fifty.h);
});

test("closet select mode edits several pieces at once, then archives and restores them", async () => {
  await openSample();
  fireEvent.click(screen.getByRole("button", { name: "Select" }));
  expect(screen.getByText("Tap pieces to select")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Select White tee" }));
  fireEvent.click(screen.getByRole("button", { name: "Select Breton stripe tee" }));
  expect(screen.getByRole("button", { name: "Select White tee" }).getAttribute("aria-pressed")).toBe("true");
  expect(screen.getByText("2 selected")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Edit" }));
  const sheet = screen.getByRole("dialog", { name: "Edit 2 pieces" });
  const apply = within(sheet).getByRole("button", { name: "Apply to 2 pieces" });
  expect(apply.hasAttribute("disabled")).toBe(true);
  fireEvent.click(within(within(sheet).getByRole("group", { name: "Work" })).getByRole("button", { name: "Add" }));
  fireEvent.click(within(within(sheet).getAllByRole("group", { name: "Occasion" }).at(-1)!).getByRole("button", { name: "Smart" }));
  fireEvent.click(apply);
  expect(await screen.findByText("2 pieces updated.")).toBeTruthy();
  expect(screen.queryByRole("toolbar", { name: "Selected pieces" })).toBeNull();
  fireEvent.click(within(screen.getByRole("group", { name: "Filter closet" })).getByRole("button", { name: /Work/ }));
  expect(screen.getAllByRole("button", { name: /^Open / }).map((b) => b.getAttribute("aria-label"))).toEqual([
    "Open White tee",
    "Open Breton stripe tee",
  ]);

  fireEvent.click(screen.getByRole("button", { name: "Select" }));
  fireEvent.click(screen.getByRole("button", { name: "Select all" }));
  fireEvent.click(screen.getByRole("button", { name: "Archive" }));
  expect(await screen.findByText("2 pieces archived.")).toBeTruthy();
  fireEvent.click(within(screen.getByRole("group", { name: "Filter closet" })).getByRole("button", { name: /Archived/ }));
  fireEvent.click(screen.getByRole("button", { name: "Select" }));
  fireEvent.click(screen.getByRole("button", { name: "Select White tee" }));
  fireEvent.click(screen.getByRole("button", { name: "Restore" }));
  expect(await screen.findByText("1 piece restored.")).toBeTruthy();
  expect(screen.getAllByRole("button", { name: /^Open / })).toHaveLength(1);
});

test("bulk edit saves each piece and says how many saved when one fails", async () => {
  api.session.mockResolvedValue(liveSession);
  const tee = { ...shirt, item_id: "i2", display_name: "Grey tee", subcategory: "t-shirt", formality: "casual" };
  let calls = 0;
  api.rpc.mockImplementation(async (name: string, args?: { payload: typeof shirt }) => {
    if (name === "wardrobe_bootstrap") return { data: { access: true, items: [shirt, tee] }, error: null };
    if (name === "wardrobe_save_item")
      return ++calls === 1
        ? { data: args!.payload, error: null }
        : { data: null, error: { message: "Network went away" } };
    return { data: [], error: null };
  });
  render(<App />);
  await screen.findByRole("button", { name: "Open Blue oxford" });
  fireEvent.click(screen.getByRole("button", { name: "Select" }));
  fireEvent.click(screen.getByRole("button", { name: "Select all" }));
  fireEvent.click(screen.getByRole("button", { name: "Edit" }));
  const sheet = screen.getByRole("dialog", { name: "Edit 2 pieces" });
  fireEvent.click(within(within(sheet).getAllByRole("group", { name: "Occasion" }).at(-1)!).getByRole("button", { name: "Formal" }));
  fireEvent.click(within(sheet).getByRole("button", { name: "Apply to 2 pieces" }));
  expect((await within(sheet).findByRole("alert")).textContent).toMatch(/Saved 1 of 2\. Network went away/);
  const saves = api.rpc.mock.calls.filter(([name]) => name === "wardrobe_save_item");
  expect(saves[0][1].payload).toMatchObject({ item_id: "i1", formality: "formal", display_name: "Blue oxford" });
  expect(screen.getByText("2 selected")).toBeTruthy();
});

test("occasion presets dress the look for an interview and clear when tapped again", async () => {
  await openSample();
  fireEvent.click(screen.getAllByRole("button", { name: /Outfits/ })[0]);
  await screen.findByRole("heading", { name: "Outfits" });
  const presets = screen.getByRole("group", { name: "Dress for" });
  expect(within(presets).getAllByRole("button").map((b) => b.textContent)).toEqual([
    "Office",
    "Date night",
    "Wedding or festive",
    "Interview",
    "Travel",
  ]);
  fireEvent.click(within(presets).getByRole("button", { name: "Interview" }));
  expect(screen.getByRole("button", { name: "Top: Oxford shirt. Change" })).toBeTruthy();
  expect(screen.getByRole("button", { name: /^Shoes: (Black oxfords|Brown loafers)\. Change$/ })).toBeTruthy();
  expect(within(screen.getByRole("group", { name: "Occasion" })).getByRole("button", { name: "Formal" }).getAttribute("aria-pressed")).toBe("true");
  expect(screen.getByText(/no patterns/)).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Shuffle" }));
  expect(screen.getByRole("button", { name: "Top: Oxford shirt. Change" })).toBeTruthy();
  fireEvent.click(within(presets).getByRole("button", { name: "Interview" }));
  expect(screen.queryByText(/no patterns/)).toBeNull();
  fireEvent.click(within(presets).getByRole("button", { name: "Travel" }));
  expect(screen.getByRole("button", { name: "Shoes: White sneakers. Change" })).toBeTruthy();
  fireEvent.click(within(screen.getByRole("group", { name: "Occasion" })).getByRole("button", { name: "Any" }));
  expect(within(presets).getByRole("button", { name: "Travel" }).getAttribute("aria-pressed")).toBe("false");
});
