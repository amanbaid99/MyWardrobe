-- Wardrobe-only: buy list. Apply after 20261205150000_wardrobe_perfume_layering.
-- NOT YET APPLIED. Requires the owner's explicit approval before it touches tracker.
-- Additive: a "wanted" lifecycle status and three optional columns on wardrobe.items.
alter table wardrobe.items drop constraint items_lifecycle_status_check;
alter table wardrobe.items add constraint items_lifecycle_status_check check(lifecycle_status in ('active','archived','wanted'));
alter table wardrobe.items add column want_price numeric(12,2) check(want_price >= 0);
alter table wardrobe.items add column want_link text not null default '' check(length(want_link)<=500);
alter table wardrobe.items add column want_priority text not null default 'medium' check(want_priority in ('high','medium','low'));

create or replace function public.wardrobe_save_item(payload jsonb) returns jsonb language plpgsql security invoker set search_path='' as $$
declare saved wardrobe.items; target uuid:=nullif(payload->>'item_id','')::uuid;
begin
 if target is null then
 insert into wardrobe.items(display_name,category,subcategory,primary_colour,pattern,fit,formality,notes,lifecycle_status,season,material,garment_length,style_tags,quantity,usage_group,sleeve_length,condition,favourite,brand,inspired_by,is_clone,rating,impression,layer_with,want_price,want_link,want_priority)
 values(trim(payload->>'display_name'),payload->>'category',lower(trim(payload->>'subcategory')),payload->>'primary_colour',coalesce(payload->>'pattern','unknown'),coalesce(payload->>'fit','unknown'),coalesce(payload->>'formality','unknown'),coalesce(payload->>'notes',''),coalesce(payload->>'lifecycle_status','active'),coalesce(payload->>'season','unknown'),coalesce(payload->>'material','unknown'),coalesce(payload->>'garment_length','unknown'),coalesce(payload->>'style_tags',''),coalesce((payload->>'quantity')::int,1),coalesce(payload->>'usage_group','unknown'),coalesce(payload->>'sleeve_length','unknown'),coalesce(payload->>'condition','unknown'),coalesce((payload->>'favourite')::boolean,false),trim(coalesce(payload->>'brand','')),trim(coalesce(payload->>'inspired_by','')),coalesce((payload->>'is_clone')::boolean,false),(payload->>'rating')::smallint,coalesce(payload->>'impression',''),coalesce(nullif(payload->'layer_with','null'::jsonb),'[]'::jsonb),(payload->>'want_price')::numeric,trim(coalesce(payload->>'want_link','')),coalesce(payload->>'want_priority','medium')) returning * into saved;
 else
 update wardrobe.items set display_name=trim(payload->>'display_name'),category=payload->>'category',subcategory=lower(trim(payload->>'subcategory')),primary_colour=payload->>'primary_colour',pattern=payload->>'pattern',fit=payload->>'fit',formality=payload->>'formality',notes=coalesce(payload->>'notes',''),lifecycle_status=payload->>'lifecycle_status',season=coalesce(payload->>'season',season),material=coalesce(payload->>'material',material),garment_length=coalesce(payload->>'garment_length',garment_length),style_tags=coalesce(payload->>'style_tags',style_tags),quantity=coalesce((payload->>'quantity')::int,quantity),usage_group=coalesce(payload->>'usage_group',usage_group),sleeve_length=coalesce(payload->>'sleeve_length',sleeve_length),condition=coalesce(payload->>'condition',condition),
  favourite=coalesce((payload->>'favourite')::boolean,favourite),brand=coalesce(trim(payload->>'brand'),brand),inspired_by=coalesce(trim(payload->>'inspired_by'),inspired_by),is_clone=coalesce((payload->>'is_clone')::boolean,is_clone),rating=case when payload ? 'rating' then (payload->>'rating')::smallint else rating end,impression=coalesce(payload->>'impression',impression),
  layer_with=coalesce(nullif(payload->'layer_with','null'::jsonb),layer_with),
  want_price=case when payload ? 'want_price' then (payload->>'want_price')::numeric else want_price end,want_link=coalesce(trim(payload->>'want_link'),want_link),want_priority=coalesce(payload->>'want_priority',want_priority),updated_at=now()
 where item_id=target and owner_user_id=auth.uid() returning * into saved;
 if not found then raise exception 'Piece not found or access denied'; end if;
 end if; return to_jsonb(saved);
end; $$;

-- Outfits may only use pieces you own, not ones still on the buy list.
create or replace function public.wardrobe_save_outfit(outfit_name text,owned_ids uuid[]) returns jsonb language plpgsql security invoker set search_path='' as $$
declare saved wardrobe.outfits;
begin
 if cardinality(owned_ids)<>(select count(distinct x) from unnest(owned_ids) x) then raise exception 'Repeated outfit item'; end if;
 if (select count(*) from wardrobe.items where item_id=any(owned_ids) and owner_user_id=auth.uid() and lifecycle_status<>'wanted')<>cardinality(owned_ids) then raise exception 'Every outfit piece must be in your wardrobe'; end if;
 insert into wardrobe.outfits(name,item_ids) values(trim(outfit_name),owned_ids) returning * into saved;
 return jsonb_build_object('outfit_id',saved.outfit_id,'name',saved.name,'item_ids',saved.item_ids,'created_at',saved.created_at);
end; $$;

notify pgrst,'reload schema';
