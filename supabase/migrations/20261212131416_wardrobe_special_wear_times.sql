-- Wardrobe-only: perfume wear times split into Daily (day, evening = night) and Special (special_day, special_night), plus gym.
-- APPLIED to production 12 December 2026 as version 20261212131416. Never reapply.
-- Widens the wear_time check only: every value allowed before is still allowed (legacy "festive" is read as Special night by the app),
-- no rows change, no columns removed. No tracker tables, Auth triggers, signup settings or memberships touched.
alter table wardrobe.items drop constraint items_wear_time_check;
alter table wardrobe.items add constraint items_wear_time_check
 check (wear_time ~ '^((day|evening|special_day|special_night|gym|festive)(,(day|evening|special_day|special_night|gym|festive))*)?$');
