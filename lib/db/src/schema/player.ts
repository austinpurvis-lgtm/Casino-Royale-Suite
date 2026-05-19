import { pgTable, integer, real, serial, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const playerTable = pgTable("player", {
  id: serial("id").primaryKey(),
  balance: real("balance").notNull().default(1000),
  totalWon: real("total_won").notNull().default(0),
  totalLost: real("total_lost").notNull().default(0),
  gamesPlayed: integer("games_played").notNull().default(0),
  biggestWin: real("biggest_win").notNull().default(0),
  lastDailyBonus: timestamp("last_daily_bonus", { mode: "date" }),
});

export const insertPlayerSchema = createInsertSchema(playerTable).omit({ id: true });
export type InsertPlayer = z.infer<typeof insertPlayerSchema>;
export type Player = typeof playerTable.$inferSelect;
