-- Run only after the garden site has replaced the post-it site in production.
-- author_email held each note-writer's IP address; this removes it for good.
ALTER TABLE messages
  DROP COLUMN IF EXISTS author_email,
  DROP COLUMN IF EXISTS color,
  DROP COLUMN IF EXISTS position_x,
  DROP COLUMN IF EXISTS position_y,
  DROP COLUMN IF EXISTS rotation;
