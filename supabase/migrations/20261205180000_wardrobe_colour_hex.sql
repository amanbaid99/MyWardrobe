-- Wardrobe-only: exact colour from the colour picker.
-- NOT YET APPLIED. Requires the owner's explicit approval before it touches tracker.
-- Additive: one nullable column; primary_colour still holds the nearest named colour.
alter table wardrobe.items add column colour_hex text check(colour_hex ~ '^#[0-9a-f]{6}$');

create or replace function public.wardrobe_save_item(payload jsonb) returns jsonb language plpgsql security invoker set search_path='' as $$
declare saved wardrobe.items; target uuid:=nullif(payload->>'item_id','')::uuid;
begin
 if target is null then
 insert into wardrobe.items(display_name,category,subcategory,primary_colour,pattern,fit,formality,notes,lifecycle_status,season,material,garment_length,style_tags,quantity,usage_group,sleeve_length,condition,favourite,brand,inspired_by,is_clone,rating,impression,layer_with,want_price,want_link,want_priority,colour_hex)
 values(trim(payload->>'display_name'),payload->>'category',lower(trim(payload->>'subcategory')),payload->>'primary_colour',coalesce(payload->>'pattern','unknown'),coalesce(payload->>'fit','unknown'),coalesce(payload->>'formality','unknown'),coalesce(payload->>'notes',''),coalesce(payload->>'lifecycle_status','active'),coalesce(payload->>'season','unknown'),coalesce(payload->>'material','unknown'),coalesce(payload->>'garment_length','unknown'),coalesce(payload->>'style_tags',''),coalesce((payload->>'quantity')::int,1),coalesce(payload->>'usage_group','unknown'),coalesce(payload->>'sleeve_length','unknown'),coalesce(payload->>'condition','unknown'),coalesce((payload->>'favourite')::boolean,false),trim(coalesce(payload->>'brand','')),trim(coalesce(payload->>'inspired_by','')),coalesce((payload->>'is_clone')::boolean,false),(payload->>'rating')::smallint,coalesce(payload->>'impression',''),coalesce(nullif(payload->'layer_with','null'::jsonb),'[]'::jsonb),(payload->>'want_price')::numeric,trim(coalesce(payload->>'want_link','')),coalesce(payload->>'want_priority','medium'),lower(nullif(payload->>'colour_hex',''))) returning * into saved;
 else
 update wardrobe.items set display_name=trim(payload->>'display_name'),category=payload->>'category',subcategory=lower(trim(payload->>'subcategory')),primary_colour=payload->>'primary_colour',pattern=payload->>'pattern',fit=payload->>'fit',formality=payload->>'formality',notes=coalesce(payload->>'notes',''),lifecycle_status=payload->>'lifecycle_status',season=coalesce(payload->>'season',season),material=coalesce(payload->>'material',material),garment_length=coalesce(payload->>'garment_length',garment_length),style_tags=coalesce(payload->>'style_tags',style_tags),quantity=coalesce((payload->>'quantity')::int,quantity),usage_group=coalesce(payload->>'usage_group',usage_group),sleeve_length=coalesce(payload->>'sleeve_length',sleeve_length),condition=coalesce(payload->>'condition',condition),
  favourite=coalesce((payload->>'favourite')::boolean,favourite),brand=coalesce(trim(payload->>'brand'),brand),inspired_by=coalesce(trim(payload->>'inspired_by'),inspired_by),is_clone=coalesce((payload->>'is_clone')::boolean,is_clone),rating=case when payload ? 'rating' then (payload->>'rating')::smallint else rating end,impression=coalesce(payload->>'impression',impression),
  layer_with=coalesce(nullif(payload->'layer_with','null'::jsonb),layer_with),
  want_price=case when payload ? 'want_price' then (payload->>'want_price')::numeric else want_price end,want_link=coalesce(trim(payload->>'want_link'),want_link),want_priority=coalesce(payload->>'want_priority',want_priority),
  colour_hex=case when payload ? 'colour_hex' then lower(nullif(payload->>'colour_hex','')) else colour_hex end,updated_at=now()
 where item_id=target and owner_user_id=auth.uid() returning * into saved;
 if not found then raise exception 'Piece not found or access denied'; end if;
 end if; return to_jsonb(saved);
end; $$;

notify pgrst,'reload schema';
