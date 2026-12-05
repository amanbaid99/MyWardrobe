-- Wardrobe-only: saved outfits, favourites and perfume notes.
-- NOT YET APPLIED. Requires the owner's explicit approval before it touches tracker.
-- Additive: no tracker/Auth changes, no enrollment, no existing data deleted.
alter table wardrobe.items add column favourite boolean not null default false;
alter table wardrobe.items add column brand text not null default '' check(length(brand)<=60);
alter table wardrobe.items add column inspired_by text not null default '' check(length(inspired_by)<=120);
alter table wardrobe.items add column is_clone boolean not null default false;
alter table wardrobe.items add column rating smallint check(rating between 1 and 5);
alter table wardrobe.items add column impression text not null default '' check(length(impression)<=1000);

create table wardrobe.outfits(
 outfit_id uuid primary key default gen_random_uuid(),
 owner_user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 name text not null check(length(trim(name)) between 1 and 60),
 item_ids uuid[] not null check(cardinality(item_ids) between 1 and 8),
 created_at timestamptz not null default now()
);
create index wardrobe_outfits_owner on wardrobe.outfits(owner_user_id,created_at desc);
alter table wardrobe.outfits enable row level security;
create policy outfits_owner on wardrobe.outfits for all to authenticated
using(owner_user_id=(select auth.uid()) and exists(select 1 from wardrobe.memberships where user_id=(select auth.uid())))
with check(owner_user_id=(select auth.uid()) and exists(select 1 from wardrobe.memberships where user_id=(select auth.uid())));
grant select,insert,delete on wardrobe.outfits to authenticated;

create function public.wardrobe_list_outfits() returns jsonb language sql stable security invoker set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('outfit_id',o.outfit_id,'name',o.name,'item_ids',o.item_ids,'created_at',o.created_at) order by o.created_at desc),'[]'::jsonb)
 from wardrobe.outfits o where o.owner_user_id=auth.uid();
$$;
create function public.wardrobe_save_outfit(outfit_name text,owned_ids uuid[]) returns jsonb language plpgsql security invoker set search_path='' as $$
declare saved wardrobe.outfits;
begin
 if cardinality(owned_ids)<>(select count(distinct x) from unnest(owned_ids) x) then raise exception 'Repeated outfit item'; end if;
 if (select count(*) from wardrobe.items where item_id=any(owned_ids) and owner_user_id=auth.uid())<>cardinality(owned_ids) then raise exception 'Every outfit piece must be in your wardrobe'; end if;
 insert into wardrobe.outfits(name,item_ids) values(trim(outfit_name),owned_ids) returning * into saved;
 return jsonb_build_object('outfit_id',saved.outfit_id,'name',saved.name,'item_ids',saved.item_ids,'created_at',saved.created_at);
end; $$;
create function public.wardrobe_delete_outfit(target_id uuid) returns void language sql security invoker set search_path='' as $$
 delete from wardrobe.outfits where outfit_id=target_id and owner_user_id=auth.uid();
$$;

create or replace function public.wardrobe_save_item(payload jsonb) returns jsonb language plpgsql security invoker set search_path='' as $$
declare saved wardrobe.items; target uuid:=nullif(payload->>'item_id','')::uuid;
begin
 if target is null then
 insert into wardrobe.items(display_name,category,subcategory,primary_colour,pattern,fit,formality,notes,lifecycle_status,season,material,garment_length,style_tags,quantity,usage_group,sleeve_length,condition,favourite,brand,inspired_by,is_clone,rating,impression)
 values(trim(payload->>'display_name'),payload->>'category',lower(trim(payload->>'subcategory')),payload->>'primary_colour',coalesce(payload->>'pattern','unknown'),coalesce(payload->>'fit','unknown'),coalesce(payload->>'formality','unknown'),coalesce(payload->>'notes',''),coalesce(payload->>'lifecycle_status','active'),coalesce(payload->>'season','unknown'),coalesce(payload->>'material','unknown'),coalesce(payload->>'garment_length','unknown'),coalesce(payload->>'style_tags',''),coalesce((payload->>'quantity')::int,1),coalesce(payload->>'usage_group','unknown'),coalesce(payload->>'sleeve_length','unknown'),coalesce(payload->>'condition','unknown'),coalesce((payload->>'favourite')::boolean,false),trim(coalesce(payload->>'brand','')),trim(coalesce(payload->>'inspired_by','')),coalesce((payload->>'is_clone')::boolean,false),(payload->>'rating')::smallint,coalesce(payload->>'impression','')) returning * into saved;
 else
 update wardrobe.items set display_name=trim(payload->>'display_name'),category=payload->>'category',subcategory=lower(trim(payload->>'subcategory')),primary_colour=payload->>'primary_colour',pattern=payload->>'pattern',fit=payload->>'fit',formality=payload->>'formality',notes=coalesce(payload->>'notes',''),lifecycle_status=payload->>'lifecycle_status',season=coalesce(payload->>'season',season),material=coalesce(payload->>'material',material),garment_length=coalesce(payload->>'garment_length',garment_length),style_tags=coalesce(payload->>'style_tags',style_tags),quantity=coalesce((payload->>'quantity')::int,quantity),usage_group=coalesce(payload->>'usage_group',usage_group),sleeve_length=coalesce(payload->>'sleeve_length',sleeve_length),condition=coalesce(payload->>'condition',condition),
  favourite=coalesce((payload->>'favourite')::boolean,favourite),brand=coalesce(trim(payload->>'brand'),brand),inspired_by=coalesce(trim(payload->>'inspired_by'),inspired_by),is_clone=coalesce((payload->>'is_clone')::boolean,is_clone),rating=case when payload ? 'rating' then (payload->>'rating')::smallint else rating end,impression=coalesce(payload->>'impression',impression),updated_at=now()
 where item_id=target and owner_user_id=auth.uid() returning * into saved;
 if not found then raise exception 'Piece not found or access denied'; end if;
 end if; return to_jsonb(saved);
end; $$;

create or replace function public.wardrobe_clear_data() returns void language plpgsql security invoker set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Sign in required'; end if;
 delete from wardrobe.outfits where owner_user_id=auth.uid();
 delete from wardrobe.feedback where owner_user_id=auth.uid();
 delete from wardrobe.recommendations where owner_user_id=auth.uid();
 delete from wardrobe.items where owner_user_id=auth.uid();
 delete from wardrobe.preferences where owner_user_id=auth.uid();
end; $$;

revoke all on function public.wardrobe_list_outfits(),public.wardrobe_save_outfit(text,uuid[]),public.wardrobe_delete_outfit(uuid) from public,anon;
grant execute on function public.wardrobe_list_outfits(),public.wardrobe_save_outfit(text,uuid[]),public.wardrobe_delete_outfit(uuid) to authenticated;
notify pgrst,'reload schema';
