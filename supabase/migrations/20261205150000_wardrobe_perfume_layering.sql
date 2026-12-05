-- Wardrobe-only: perfume layering notes.
-- NOT YET APPLIED. Requires the owner's explicit approval before it touches tracker.
-- Additive: one column on wardrobe.items and an updated save function.
-- Each entry is {"item_id": "...", "name": "..."}. The name is kept so the
-- note survives when the other perfume is finished or deleted.
alter table wardrobe.items add column layer_with jsonb not null default '[]'::jsonb
 check(jsonb_typeof(layer_with)='array' and jsonb_array_length(layer_with)<=20 and length(layer_with::text)<=4000);

create or replace function public.wardrobe_save_item(payload jsonb) returns jsonb language plpgsql security invoker set search_path='' as $$
declare saved wardrobe.items; target uuid:=nullif(payload->>'item_id','')::uuid;
begin
 if target is null then
 insert into wardrobe.items(display_name,category,subcategory,primary_colour,pattern,fit,formality,notes,lifecycle_status,season,material,garment_length,style_tags,quantity,usage_group,sleeve_length,condition,favourite,brand,inspired_by,is_clone,rating,impression,layer_with)
 values(trim(payload->>'display_name'),payload->>'category',lower(trim(payload->>'subcategory')),payload->>'primary_colour',coalesce(payload->>'pattern','unknown'),coalesce(payload->>'fit','unknown'),coalesce(payload->>'formality','unknown'),coalesce(payload->>'notes',''),coalesce(payload->>'lifecycle_status','active'),coalesce(payload->>'season','unknown'),coalesce(payload->>'material','unknown'),coalesce(payload->>'garment_length','unknown'),coalesce(payload->>'style_tags',''),coalesce((payload->>'quantity')::int,1),coalesce(payload->>'usage_group','unknown'),coalesce(payload->>'sleeve_length','unknown'),coalesce(payload->>'condition','unknown'),coalesce((payload->>'favourite')::boolean,false),trim(coalesce(payload->>'brand','')),trim(coalesce(payload->>'inspired_by','')),coalesce((payload->>'is_clone')::boolean,false),(payload->>'rating')::smallint,coalesce(payload->>'impression',''),coalesce(nullif(payload->'layer_with','null'::jsonb),'[]'::jsonb)) returning * into saved;
 else
 update wardrobe.items set display_name=trim(payload->>'display_name'),category=payload->>'category',subcategory=lower(trim(payload->>'subcategory')),primary_colour=payload->>'primary_colour',pattern=payload->>'pattern',fit=payload->>'fit',formality=payload->>'formality',notes=coalesce(payload->>'notes',''),lifecycle_status=payload->>'lifecycle_status',season=coalesce(payload->>'season',season),material=coalesce(payload->>'material',material),garment_length=coalesce(payload->>'garment_length',garment_length),style_tags=coalesce(payload->>'style_tags',style_tags),quantity=coalesce((payload->>'quantity')::int,quantity),usage_group=coalesce(payload->>'usage_group',usage_group),sleeve_length=coalesce(payload->>'sleeve_length',sleeve_length),condition=coalesce(payload->>'condition',condition),
  favourite=coalesce((payload->>'favourite')::boolean,favourite),brand=coalesce(trim(payload->>'brand'),brand),inspired_by=coalesce(trim(payload->>'inspired_by'),inspired_by),is_clone=coalesce((payload->>'is_clone')::boolean,is_clone),rating=case when payload ? 'rating' then (payload->>'rating')::smallint else rating end,impression=coalesce(payload->>'impression',impression),
  layer_with=coalesce(nullif(payload->'layer_with','null'::jsonb),layer_with),updated_at=now()
 where item_id=target and owner_user_id=auth.uid() returning * into saved;
 if not found then raise exception 'Piece not found or access denied'; end if;
 end if; return to_jsonb(saved);
end; $$;

notify pgrst,'reload schema';
