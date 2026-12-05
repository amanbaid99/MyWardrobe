-- Wardrobe-only: perfume shelf (when to wear, scent, bottle size, how much is left) and a once-a-day wear log.
-- APPLIED to production 5 December 2026 as version 20261205202413. Never reapply.
-- Additive: new columns on wardrobe.items with safe defaults; no tracker tables, Auth triggers or memberships touched.
-- last_worn_on and wear_count are written only by wardrobe_log_wear, never by wardrobe_save_item,
-- so editing a piece can never undo a logged wear. They work for clothes too (future wear log).
alter table wardrobe.items
 add column wear_time text not null default '' check (wear_time ~ '^((day|evening|gym|festive)(,(day|evening|gym|festive))*)?$'),
 add column scent_tags text not null default '' check (scent_tags ~ '^((fresh|citrus|aquatic|green|floral|fruity|sweet|vanilla|spicy|woody|oud|leather|smoky|powdery)(,(fresh|citrus|aquatic|green|floral|fruity|sweet|vanilla|spicy|woody|oud|leather|smoky|powdery))*)?$'),
 add column bottle_ml numeric(6,1) check (bottle_ml > 0 and bottle_ml <= 1000),
 add column fill_level text not null default 'unknown' check (fill_level in ('unknown','full','half','low','empty')),
 add column last_worn_on date,
 add column wear_count integer not null default 0 check (wear_count >= 0);

create or replace function public.wardrobe_save_item(payload jsonb) returns jsonb language plpgsql security invoker set search_path='' as $$
declare saved wardrobe.items; target uuid:=nullif(payload->>'item_id','')::uuid;
begin
 if target is null then
 insert into wardrobe.items(display_name,category,subcategory,primary_colour,pattern,fit,formality,notes,lifecycle_status,season,material,garment_length,style_tags,quantity,usage_group,sleeve_length,condition,favourite,brand,inspired_by,is_clone,rating,impression,layer_with,want_price,want_link,want_priority,colour_hex,wear_time,scent_tags,bottle_ml,fill_level)
 values(trim(payload->>'display_name'),payload->>'category',lower(trim(payload->>'subcategory')),payload->>'primary_colour',coalesce(payload->>'pattern','unknown'),coalesce(payload->>'fit','unknown'),coalesce(payload->>'formality','unknown'),coalesce(payload->>'notes',''),coalesce(payload->>'lifecycle_status','active'),coalesce(payload->>'season','unknown'),coalesce(payload->>'material','unknown'),coalesce(payload->>'garment_length','unknown'),coalesce(payload->>'style_tags',''),coalesce((payload->>'quantity')::int,1),coalesce(payload->>'usage_group','unknown'),coalesce(payload->>'sleeve_length','unknown'),coalesce(payload->>'condition','unknown'),coalesce((payload->>'favourite')::boolean,false),trim(coalesce(payload->>'brand','')),trim(coalesce(payload->>'inspired_by','')),coalesce((payload->>'is_clone')::boolean,false),(payload->>'rating')::smallint,coalesce(payload->>'impression',''),coalesce(nullif(payload->'layer_with','null'::jsonb),'[]'::jsonb),(payload->>'want_price')::numeric,trim(coalesce(payload->>'want_link','')),coalesce(payload->>'want_priority','medium'),lower(nullif(payload->>'colour_hex','')),coalesce(payload->>'wear_time',''),coalesce(payload->>'scent_tags',''),(payload->>'bottle_ml')::numeric,coalesce(payload->>'fill_level','unknown')) returning * into saved;
 else
 update wardrobe.items set display_name=trim(payload->>'display_name'),category=payload->>'category',subcategory=lower(trim(payload->>'subcategory')),primary_colour=payload->>'primary_colour',pattern=payload->>'pattern',fit=payload->>'fit',formality=payload->>'formality',notes=coalesce(payload->>'notes',''),lifecycle_status=payload->>'lifecycle_status',season=coalesce(payload->>'season',season),material=coalesce(payload->>'material',material),garment_length=coalesce(payload->>'garment_length',garment_length),style_tags=coalesce(payload->>'style_tags',style_tags),quantity=coalesce((payload->>'quantity')::int,quantity),usage_group=coalesce(payload->>'usage_group',usage_group),sleeve_length=coalesce(payload->>'sleeve_length',sleeve_length),condition=coalesce(payload->>'condition',condition),
  favourite=coalesce((payload->>'favourite')::boolean,favourite),brand=coalesce(trim(payload->>'brand'),brand),inspired_by=coalesce(trim(payload->>'inspired_by'),inspired_by),is_clone=coalesce((payload->>'is_clone')::boolean,is_clone),rating=case when payload ? 'rating' then (payload->>'rating')::smallint else rating end,impression=coalesce(payload->>'impression',impression),
  layer_with=coalesce(nullif(payload->'layer_with','null'::jsonb),layer_with),
  want_price=case when payload ? 'want_price' then (payload->>'want_price')::numeric else want_price end,want_link=coalesce(trim(payload->>'want_link'),want_link),want_priority=coalesce(payload->>'want_priority',want_priority),
  colour_hex=case when payload ? 'colour_hex' then lower(nullif(payload->>'colour_hex','')) else colour_hex end,
  wear_time=coalesce(payload->>'wear_time',wear_time),scent_tags=coalesce(payload->>'scent_tags',scent_tags),bottle_ml=case when payload ? 'bottle_ml' then (payload->>'bottle_ml')::numeric else bottle_ml end,fill_level=coalesce(payload->>'fill_level',fill_level),updated_at=now()
 where item_id=target and owner_user_id=auth.uid() returning * into saved;
 if not found then raise exception 'Piece not found or access denied'; end if;
 end if; return to_jsonb(saved);
end; $$;


-- Logs a wear for the caller's own active piece. The date comes from the device so it matches the
-- owner's local day; repeat taps on the same day are not counted twice.
create or replace function public.wardrobe_log_wear(target_id uuid, worn_on date) returns jsonb language plpgsql security invoker set search_path='' as $$
declare saved wardrobe.items;
begin
 if worn_on is null or worn_on > current_date + 1 or worn_on < current_date - 7 then raise exception 'Pick a date in the last week'; end if;
 update wardrobe.items set
  wear_count = wear_count + case when last_worn_on is distinct from worn_on then 1 else 0 end,
  last_worn_on = greatest(coalesce(last_worn_on, worn_on), worn_on),
  updated_at = now()
 where item_id = target_id and owner_user_id = auth.uid() and lifecycle_status = 'active'
 returning * into saved;
 if not found then raise exception 'Piece not found or access denied'; end if;
 return to_jsonb(saved);
end; $$;
revoke all on function public.wardrobe_log_wear(uuid,date) from public,anon;
grant execute on function public.wardrobe_log_wear(uuid,date) to authenticated;

notify pgrst,'reload schema';
