-- Guestbook notes become stones in the zen garden.
-- Additive and safe to run while the post-it site is still live: nothing existing is changed or removed.
ALTER TABLE messages
  ADD COLUMN IF NOT EXISTS stone_x real,
  ADD COLUMN IF NOT EXISTS stone_y real,
  ADD COLUMN IF NOT EXISTS stone_angle real,
  ADD COLUMN IF NOT EXISTS stone_w real,
  ADD COLUMN IF NOT EXISTS stone_h real,
  ADD COLUMN IF NOT EXISTS stone_seed integer;

-- The post-it columns stay for now; give them defaults so new notes need not supply them.
ALTER TABLE messages
  ALTER COLUMN author_email SET DEFAULT '',
  ALTER COLUMN position_x SET DEFAULT 50,
  ALTER COLUMN position_y SET DEFAULT 50,
  ALTER COLUMN rotation SET DEFAULT 0;
