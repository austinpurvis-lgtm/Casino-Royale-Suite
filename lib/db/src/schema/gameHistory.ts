import { pgTable, serial, text, real, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { playerTable } from "./player";

export const gameHistoryTable = pgTable("game_history", {
  id: serial("id").primaryKey(),
  playerId: serial("player_id").references(() => playerTable.id),
  game: text("game").notNull(),
  betAmount: real("bet_amount").notNull(),
  outcome: text("outcome").notNull(),
  winAmount: real("win_amount").notNull().default(0),
  balanceAfter: real("balance_after").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const insertGameHistorySchema = createInsertSchema(gameHistoryTable).omit({ id: true, createdAt: true });
export type InsertGameHistory = z.infer<typeof insertGameHistorySchema>;
export type GameHistory = typeof gameHistoryTable.$inferSelect;
