import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
const alice = "11111111-1111-4111-8111-111111111111",
  bob = "22222222-2222-4222-8222-222222222222",
  outsider = "33333333-3333-4333-8333-333333333333";
test("Wardrobe migration and RLS enforce ownership, membership and CRUD", async () => {
  const db = new PGlite();
  try {
    await db.exec(
      `create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$; grant usage on schema auth to authenticated; grant execute on function auth.uid() to authenticated; insert into auth.users values ('${alice}'),('${bob}'),('${outsider}');`,
    );
    await db.exec(
      await readFile(new URL("../docs/schema.sql", import.meta.url), "utf8"),
    );
    for (const name of (
      await readdir(new URL("../supabase/migrations/", import.meta.url))
    )
      .filter(
        (n) =>
          n.includes("wardrobe_usability_and_feedback") ||
          n.includes("wardrobe_capture_quota") ||
          n.includes("wardrobe_quantities_and_fragrance") ||
          n.includes("wardrobe_outfits_and_perfume_notes"),
      )
      .sort())
      await db.exec(
        await readFile(
          new URL("../supabase/migrations/" + name, import.meta.url),
          "utf8",
        ),
      );
    assert.equal(
      (await db.query("select count(*)::int as n from wardrobe.memberships"))
        .rows[0].n,
      0,
      "migration must never enroll users automatically",
    );
    await db.exec(
      `insert into wardrobe.memberships(user_id) values('${alice}'),('${bob}'); set role authenticated; set request.jwt.claim.sub='${alice}';`,
    );
    for (let n = 0; n < 10; n++)
      await db.query("select public.wardrobe_reserve_capture()");
    await assert.rejects(
      db.query("select public.wardrobe_reserve_capture()"),
      /limit/i,
    );
    const item = {
      display_name: "Test shirt",
      category: "top",
      subcategory: "shirt",
      primary_colour: "blue",
      pattern: "solid",
      fit: "regular",
      formality: "casual",
      notes: "",
      lifecycle_status: "active",
      owner_user_id: bob,
    };
    const result = await db.query(
      "select public.wardrobe_save_item($1) as item",
      [JSON.stringify(item)],
    );
    const saved = result.rows[0].item;
    assert.equal(
      saved.owner_user_id,
      alice,
      "client-supplied owner is ignored",
    );
    const fragrance = (
      await db.query("select public.wardrobe_save_item($1) as item", [
        JSON.stringify({
          ...item,
          display_name: "Test perfume",
          category: "fragrance",
          subcategory: "perfume",
          quantity: 2,
          usage_group: "out",
          primary_colour: "gold",
        }),
      ])
    ).rows[0].item;
    assert.equal(fragrance.quantity, 2);
    assert.equal(fragrance.category, "fragrance");
    await db.query("select public.wardrobe_delete_item($1)", [
      fragrance.item_id,
    ]);
    const boot = async () =>
      (await db.query("select public.wardrobe_bootstrap() as data")).rows[0]
        .data;
    assert.equal((await boot()).items.length, 1);
    await db.exec(`set request.jwt.claim.sub='${bob}';`);
    assert.equal(
      (await boot()).items.length,
      0,
      "second user cannot read first user inventory",
    );
    await assert.rejects(
      db.query("select public.wardrobe_save_item($1)", [
        JSON.stringify({ ...item, item_id: saved.item_id }),
      ]),
      /not found|access denied/i,
    );
    await db.query("select public.wardrobe_delete_item($1)", [saved.item_id]);
    await db.exec(`set request.jwt.claim.sub='${alice}';`);
    assert.equal((await boot()).items.length, 1, "other user cannot delete");
    await assert.rejects(
      db.query("update wardrobe.items set owner_user_id=$1 where item_id=$2", [
        bob,
        saved.item_id,
      ]),
      /row-level security/i,
    );
    await db.query("select public.wardrobe_save_item($1)", [
      JSON.stringify({
        ...item,
        item_id: saved.item_id,
        lifecycle_status: "archived",
      }),
    ]);
    assert.equal((await boot()).items[0].lifecycle_status, "archived");
    await db.query("select public.wardrobe_save_preferences($1)", [
      JSON.stringify({ style: "minimal" }),
    ]);
    assert.equal((await boot()).preferences.style, "minimal");
    await db.exec(`set request.jwt.claim.sub='${outsider}';`);
    assert.equal((await boot()).access, false);
    await assert.rejects(
      db.query("select public.wardrobe_save_item($1)", [JSON.stringify(item)]),
      /row-level security/i,
    );
    await assert.rejects(
      db.query("insert into wardrobe.memberships(user_id) values($1)", [
        outsider,
      ]),
      /permission denied/i,
    );
    await db.exec(`set request.jwt.claim.sub='${alice}';`);
    // Persist recommendations with ownership and active-item validation, then exercise feedback isolation.
    await db.query("select public.wardrobe_save_item($1)", [
      JSON.stringify({
        ...item,
        item_id: saved.item_id,
        lifecycle_status: "active",
        season: "all",
      }),
    ]);
    const rid = "44444444-4444-4444-8444-444444444444";
    await db.query(
      "select public.wardrobe_record_recommendation($1,$2,'casual','Test rationale','{}')",
      [rid, [saved.item_id]],
    );
    await db.query(
      "select public.wardrobe_rate_recommendation($1,1,'Good fit')",
      [rid],
    );
    assert.equal((await boot()).feedback[0].rating, 1);
    await db.exec(`set request.jwt.claim.sub='${bob}';`);
    await assert.rejects(
      db.query("select public.wardrobe_rate_recommendation($1,-1,'Not mine')", [
        rid,
      ]),
      /row-level security|foreign key/i,
    );
    await assert.rejects(
      db.query(
        "select public.wardrobe_record_recommendation($1,$2,'casual','Invalid','{}')",
        ["55555555-5555-4555-8555-555555555555", [saved.item_id]],
      ),
      /active|owner|security/i,
    );
    assert.equal((await boot()).feedback.length, 0);
    await db.exec(`set request.jwt.claim.sub='${alice}';`);
    await assert.rejects(
      db.query(
        "select public.wardrobe_record_recommendation($1,$2,'formal','Invalid','{}')",
        ["66666666-6666-4666-8666-666666666666", [saved.item_id]],
      ),
      /occasion/i,
    );
    const exported = (
      await db.query("select public.wardrobe_export_data() as data")
    ).rows[0].data;
    assert.equal(exported.recommendations.length, 1);
    assert.equal(exported.feedback.length, 1);
    await db.exec(
      "reset role; create table public.tracker_preservation_probe(id int); insert into public.tracker_preservation_probe values(1); set role authenticated;",
    );
    await db.query("select public.wardrobe_clear_data()");
    assert.equal((await boot()).items.length, 0);
    assert.equal((await boot()).feedback.length, 0);
    assert.equal(
      (await boot()).access,
      true,
      "clearing data retains membership",
    );
    await db.exec("reset role;");
    assert.equal(
      (
        await db.query(
          "select count(*)::int as n from public.tracker_preservation_probe",
        )
      ).rows[0].n,
      1,
      "clear cannot touch tracker tables",
    );
    assert.equal(
      (await db.query("select count(*)::int as n from auth.users")).rows[0].n,
      3,
      "shared users remain",
    );
    await db.exec("set role authenticated;");

    await db.exec("reset role; set role anon;");
    await assert.rejects(
      db.query("select public.wardrobe_bootstrap()"),
      /permission denied/i,
    );
  } finally {
    await db.close();
  }
});

test("Saved outfits and perfume notes stay private to their owner", async () => {
  const db = new PGlite();
  try {
    await db.exec(
      `create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key); create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$; grant usage on schema auth to authenticated; grant execute on function auth.uid() to authenticated; insert into auth.users values ('${alice}'),('${bob}'),('${outsider}');`,
    );
    await db.exec(
      await readFile(new URL("../docs/schema.sql", import.meta.url), "utf8"),
    );
    for (const name of (
      await readdir(new URL("../supabase/migrations/", import.meta.url))
    )
      .filter((n) => !n.includes("wardrobe_foundation"))
      .sort())
      await db.exec(
        await readFile(
          new URL("../supabase/migrations/" + name, import.meta.url),
          "utf8",
        ),
      );
    assert.equal(
      (await db.query("select count(*)::int as n from wardrobe.memberships"))
        .rows[0].n,
      0,
      "migration must never enroll users automatically",
    );
    await db.exec(
      `insert into wardrobe.memberships(user_id) values('${alice}'),('${bob}'); set role authenticated; set request.jwt.claim.sub='${alice}';`,
    );
    const save = async (payload) =>
      (
        await db.query("select public.wardrobe_save_item($1) as item", [
          JSON.stringify(payload),
        ])
      ).rows[0].item;
    const base = {
      category: "top",
      subcategory: "shirt",
      primary_colour: "white",
      pattern: "solid",
      fit: "unknown",
      formality: "smart",
      notes: "",
      lifecycle_status: "active",
    };
    const shirt = await save({ ...base, display_name: "White shirt" });
    assert.equal(shirt.favourite, false);
    assert.equal(shirt.rating, null);
    const perfume = await save({
      ...base,
      display_name: "Club de Nuit",
      category: "fragrance",
      subcategory: "eau-de-toilette",
      primary_colour: "black",
      pattern: "unknown",
      brand: "Armaf",
      inspired_by: "Creed Aventus",
      is_clone: true,
      rating: 4,
      impression: "Smoky and loud",
      favourite: true,
    });
    assert.equal(perfume.brand, "Armaf");
    assert.equal(perfume.inspired_by, "Creed Aventus");
    assert.equal(perfume.is_clone, true);
    assert.equal(perfume.rating, 4);
    assert.equal(perfume.favourite, true);
    // Older clients that omit the new fields keep existing values.
    const edited = await save({
      ...base,
      item_id: perfume.item_id,
      display_name: "Club de Nuit Intense",
      category: "fragrance",
      subcategory: "eau-de-toilette",
      primary_colour: "black",
      pattern: "unknown",
    });
    assert.equal(edited.inspired_by, "Creed Aventus");
    assert.equal(edited.rating, 4);
    const cleared = await save({ ...edited, rating: null });
    assert.equal(cleared.rating, null, "rating can be cleared");
    await assert.rejects(save({ ...edited, rating: 9 }), /check/i);

    // Layering notes keep the partner's name, so they outlive the bottle.
    const partner = await save({
      ...base,
      display_name: "Bleu de Chanel",
      category: "fragrance",
      subcategory: "eau-de-parfum",
      primary_colour: "navy",
      pattern: "unknown",
    });
    const layered = await save({
      ...cleared,
      layer_with: [{ item_id: partner.item_id, name: "Bleu de Chanel" }],
    });
    assert.equal(layered.layer_with.length, 1);
    await db.query("select public.wardrobe_delete_item($1)", [partner.item_id]);
    const afterDelete = (
      await db.query("select public.wardrobe_bootstrap() as data")
    ).rows[0].data.items.find((i) => i.item_id === layered.item_id);
    assert.equal(afterDelete.layer_with[0].name, "Bleu de Chanel", "note survives deletion");
    const untouched = await save({ ...base, item_id: layered.item_id, display_name: "Club de Nuit", category: "fragrance", subcategory: "eau-de-toilette", primary_colour: "black", pattern: "unknown" });
    assert.equal(untouched.layer_with.length, 1, "older clients keep layering notes");
    assert.equal((await save({ ...base, display_name: "Plain tee" })).layer_with.length, 0);
    await assert.rejects(save({ ...layered, layer_with: { not: "an array" } }), /check/i);
    await assert.rejects(
      save({ ...layered, layer_with: Array.from({ length: 21 }, (_, n) => ({ item_id: String(n), name: "x" })) }),
      /check/i,
    );

    // Buy list: wanted items carry price, place and priority, then become owned.
    const wish = await save({
      ...base,
      display_name: "Linen shirt",
      lifecycle_status: "wanted",
      want_price: 2499,
      want_link: "https://example.com/shirt",
      want_priority: "high",
    });
    assert.equal(wish.lifecycle_status, "wanted");
    assert.equal(Number(wish.want_price), 2499);
    assert.equal(wish.want_priority, "high");
    await assert.rejects(
      db.query("select public.wardrobe_save_outfit('Not yet',$1)", [[wish.item_id]]),
      /in your wardrobe/i,
      "wanted items cannot be saved into outfits",
    );
    const owned = await save({ ...base, item_id: wish.item_id, display_name: "Linen shirt", lifecycle_status: "active" });
    assert.equal(owned.lifecycle_status, "active");
    assert.equal(Number(owned.want_price), 2499, "price kept for reference after buying");
    await assert.rejects(save({ ...base, display_name: "Bad", want_priority: "urgent" }), /check/i);
    await assert.rejects(save({ ...base, display_name: "Bad", want_price: -5 }), /check/i);
    await assert.rejects(save({ ...base, display_name: "Bad", lifecycle_status: "stolen" }), /check/i);
    await db.query("select public.wardrobe_delete_item($1)", [owned.item_id]);

    // Exact picked colour: stored lowercase, kept when omitted, cleared by null, validated.
    const tinted = await save({ ...base, display_name: "Teal shirt", primary_colour: "blue", colour_hex: "#2A8C8C" });
    assert.equal(tinted.colour_hex, "#2a8c8c");
    const { colour_hex: _omit, ...older } = { ...base, item_id: tinted.item_id, display_name: "Teal shirt" };
    assert.equal((await save(older)).colour_hex, "#2a8c8c", "older clients keep the picked colour");
    assert.equal((await save({ ...older, colour_hex: null })).colour_hex, null, "choosing a named colour clears it");
    await assert.rejects(save({ ...base, display_name: "Bad", colour_hex: "red" }), /check/i);
    await db.query("select public.wardrobe_delete_item($1)", [tinted.item_id]);

    // Perfume shelf: wear time, scent tags, bottle size and fill level are validated and kept by older clients.
    const scent = { ...base, display_name: "Evening oud", category: "fragrance", subcategory: "eau-de-parfum", primary_colour: "black", pattern: "unknown" };
    const shelf = await save({ ...scent, wear_time: "evening,festive", scent_tags: "oud,spicy", bottle_ml: 100, fill_level: "half" });
    assert.equal(shelf.wear_time, "evening,festive");
    assert.equal(shelf.scent_tags, "oud,spicy");
    assert.equal(Number(shelf.bottle_ml), 100);
    assert.equal(shelf.fill_level, "half");
    assert.equal(shelf.wear_count, 0);
    const kept = await save({ ...scent, item_id: shelf.item_id });
    assert.equal(kept.wear_time, "evening,festive", "older clients keep wear time");
    assert.equal(kept.fill_level, "half", "older clients keep fill level");
    assert.equal(Number(kept.bottle_ml), 100, "older clients keep bottle size");
    assert.equal((await save({ ...kept, bottle_ml: null })).bottle_ml, null, "bottle size can be cleared");
    await assert.rejects(save({ ...scent, display_name: "Bad", wear_time: "brunch" }), /check/i);
    const special = await save({ ...scent, display_name: "Special", wear_time: "day,evening,special_day,special_night,gym" });
    assert.equal(special.wear_time, "day,evening,special_day,special_night,gym", "Daily and Special day/night are accepted");
    await assert.rejects(save({ ...scent, display_name: "Bad night", wear_time: "special_brunch" }), /check/i);
    await assert.rejects(save({ ...scent, display_name: "Bad", scent_tags: "oud,,spicy" }), /check/i);
    await assert.rejects(save({ ...scent, display_name: "Bad", fill_level: "quarter" }), /check/i);
    await assert.rejects(save({ ...scent, display_name: "Bad", bottle_ml: 0 }), /check/i);

    // Wear log: once per day, never moved backwards, untouched by ordinary saves, owner only.
    const wear = async (id, day) =>
      (await db.query("select public.wardrobe_log_wear($1,$2::date) as w", [id, day])).rows[0].w;
    const day = async (offset) =>
      (await db.query(`select (current_date + ${offset})::text as d`)).rows[0].d;
    const today = await day(0), twoAgo = await day(-2);
    assert.equal((await wear(shelf.item_id, today)).wear_count, 1);
    assert.equal((await wear(shelf.item_id, today)).wear_count, 1, "same day counts once");
    const back = await wear(shelf.item_id, twoAgo);
    assert.equal(back.wear_count, 2, "a missed earlier day still counts");
    assert.equal(back.last_worn_on, today, "last worn never moves backwards");
    const edited2 = await save({ ...scent, item_id: shelf.item_id, last_worn_on: null, wear_count: 0 });
    assert.equal(edited2.wear_count, 2, "saving a piece cannot reset its wear log");
    assert.equal(edited2.last_worn_on, today);
    await assert.rejects(wear(shelf.item_id, await day(-30)), /last week/i);
    await db.exec(`set request.jwt.claim.sub='${bob}';`);
    await assert.rejects(wear(shelf.item_id, today), /not found|access denied/i, "others cannot log wears");
    await db.exec(`set request.jwt.claim.sub='${alice}';`);
    await db.query("select public.wardrobe_delete_item($1)", [shelf.item_id]);

    const outfit = (
      await db.query(
        "select public.wardrobe_save_outfit('Office',$1) as o",
        [[shirt.item_id, perfume.item_id]],
      )
    ).rows[0].o;
    assert.equal(outfit.name, "Office");
    const list = async () =>
      (await db.query("select public.wardrobe_list_outfits() as l")).rows[0].l;
    assert.equal((await list()).length, 1);
    await assert.rejects(
      db.query("select public.wardrobe_save_outfit('Twice',$1)", [
        [shirt.item_id, shirt.item_id],
      ]),
      /repeated/i,
    );

    await db.exec(`set request.jwt.claim.sub='${bob}';`);
    assert.equal((await list()).length, 0, "other user cannot see outfits");
    await assert.rejects(
      db.query("select public.wardrobe_save_outfit('Stolen',$1)", [
        [shirt.item_id],
      ]),
      /in your wardrobe/i,
    );
    await db.query("select public.wardrobe_delete_outfit($1)", [
      outfit.outfit_id,
    ]);
    await db.exec(`set request.jwt.claim.sub='${alice}';`);
    assert.equal((await list()).length, 1, "other user cannot delete outfits");

    await db.exec(`set request.jwt.claim.sub='${outsider}';`);
    await assert.rejects(
      db.query("select public.wardrobe_save_outfit('No access',$1)", [
        [shirt.item_id],
      ]),
      /in your wardrobe|row-level security/i,
    );
    await db.exec(`set request.jwt.claim.sub='${alice}';`);
    await db.query("select public.wardrobe_delete_outfit($1)", [
      outfit.outfit_id,
    ]);
    assert.equal((await list()).length, 0);
    await db.query("select public.wardrobe_save_outfit('Again',$1)", [
      [shirt.item_id],
    ]);
    await db.query("select public.wardrobe_clear_data()");
    assert.equal((await list()).length, 0, "clear removes outfits");
    await db.exec("reset role; set role anon;");
    await assert.rejects(
      db.query("select public.wardrobe_list_outfits()"),
      /permission denied/i,
    );
  } finally {
    await db.close();
  }
});
