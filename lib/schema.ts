import { pgTable, text, timestamp, real, serial, integer } from 'drizzle-orm/pg-core';

export const messages = pgTable('messages', {
  id: serial('id').primaryKey(),
  authorName: text('author_name').notNull(),
  content: text('content').notNull(),
  // Where the note's stone rests in the garden (garden units, 1600 × 900) and what it looks like.
  // Null for notes written before the garden existed: lib/stones.ts gives those a fixed spot.
  stoneX: real('stone_x'),
  stoneY: real('stone_y'),
  stoneAngle: real('stone_angle'),
  stoneW: real('stone_w'),
  stoneH: real('stone_h'),
  stoneSeed: integer('stone_seed'),
  // Hash of the token handed to whoever placed the stone, so they can move or remove it for a while (lib/edit-token.ts).
  editToken: text('edit_token'),
  createdAt: timestamp('created_at').defaultNow().notNull(),

  // Legacy post-it columns. Still NOT NULL in the database, so inserts fill them with placeholders.
  // Drop them (db/0002_drop_post_it_columns.sql) once the post-it site is no longer deployed.
  authorEmail: text('author_email').notNull().default(''),
  color: text('color').notNull().default('yellow'),
  positionX: real('position_x').notNull().default(50),
  positionY: real('position_y').notNull().default(50),
  rotation: real('rotation').notNull().default(0),
});

export type Message = typeof messages.$inferSelect;
export type NewMessage = typeof messages.$inferInsert;
