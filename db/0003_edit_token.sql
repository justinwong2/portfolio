-- Lets whoever placed a stone move or remove it for a while: the hash of the token their browser was handed.
-- Additive; older notes simply have none and can never be changed.
ALTER TABLE messages ADD COLUMN IF NOT EXISTS edit_token text;
