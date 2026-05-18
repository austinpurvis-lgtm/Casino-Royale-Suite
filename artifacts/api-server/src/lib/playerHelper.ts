import { db, playerTable, gameHistoryTable } from "@workspace/db";
import { desc } from "drizzle-orm";

const PLAYER_ID = 1;
const STARTING_BALANCE = 1000;

export async function getOrCreatePlayer() {
  const [player] = await db.select().from(playerTable).where(
    // always return the single player row
    // @ts-expect-error drizzle types
    undefined
  ).limit(1);

  if (player) return player;

  const [created] = await db.insert(playerTable).values({
    balance: STARTING_BALANCE,
    totalWon: 0,
    totalLost: 0,
    gamesPlayed: 0,
    biggestWin: 0,
  }).returning();
  return created;
}

export async function ensurePlayer() {
  const rows = await db.select().from(playerTable).limit(1);
  if (rows.length > 0) return rows[0];
  const [created] = await db.insert(playerTable).values({
    balance: STARTING_BALANCE,
    totalWon: 0,
    totalLost: 0,
    gamesPlayed: 0,
    biggestWin: 0,
  }).returning();
  return created;
}

export async function recordGameResult(opts: {
  game: string;
  betAmount: number;
  winAmount: number;
  outcome: string;
  balanceAfter: number;
}) {
  const player = await ensurePlayer();
  await db.insert(gameHistoryTable).values({
    playerId: player.id,
    game: opts.game,
    betAmount: opts.betAmount,
    outcome: opts.outcome,
    winAmount: opts.winAmount,
    balanceAfter: opts.balanceAfter,
  });
}

export async function updatePlayerBalance(delta: number, winAmount: number, lostAmount: number, biggestWin: number) {
  const player = await ensurePlayer();
  const [updated] = await db
    .update(playerTable)
    .set({
      balance: Math.max(0, player.balance + delta),
      totalWon: player.totalWon + winAmount,
      totalLost: player.totalLost + lostAmount,
      gamesPlayed: player.gamesPlayed + 1,
      biggestWin: Math.max(player.biggestWin, biggestWin),
    })
    .returning();
  return updated;
}

export async function getRecentHistory() {
  return db
    .select()
    .from(gameHistoryTable)
    .orderBy(desc(gameHistoryTable.createdAt))
    .limit(20);
}

export { PLAYER_ID, STARTING_BALANCE };
