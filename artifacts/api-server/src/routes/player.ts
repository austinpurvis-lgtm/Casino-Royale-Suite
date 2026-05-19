import { Router, type IRouter } from "express";
import { db, playerTable } from "@workspace/db";
import { GetPlayerResponse, GetHistoryResponse, ResetPlayerResponse } from "@workspace/api-zod";
import { ensurePlayer, getRecentHistory, STARTING_BALANCE } from "../lib/playerHelper";

const router: IRouter = Router();

const DAILY_BONUS_AMOUNT = 250;
const DAILY_BONUS_COOLDOWN_MS = 24 * 60 * 60 * 1000;

function serializePlayer(player: Awaited<ReturnType<typeof ensurePlayer>>) {
  return {
    ...player,
    lastDailyBonus: player.lastDailyBonus ? player.lastDailyBonus.toISOString() : null,
  };
}

router.get("/player", async (req, res): Promise<void> => {
  const player = await ensurePlayer();
  res.json(GetPlayerResponse.parse(serializePlayer(player)));
});

router.post("/player/reset", async (req, res): Promise<void> => {
  const player = await ensurePlayer();
  const [updated] = await db
    .update(playerTable)
    .set({
      balance: STARTING_BALANCE,
      totalWon: 0,
      totalLost: 0,
      gamesPlayed: 0,
      biggestWin: 0,
    })
    .returning();
  res.json(ResetPlayerResponse.parse(serializePlayer(updated!)));
});

router.post("/player/daily-bonus", async (req, res): Promise<void> => {
  const player = await ensurePlayer();
  const now = new Date();
  const last = player.lastDailyBonus;

  if (last) {
    const elapsed = now.getTime() - last.getTime();
    if (elapsed < DAILY_BONUS_COOLDOWN_MS) {
      const secondsRemaining = Math.ceil((DAILY_BONUS_COOLDOWN_MS - elapsed) / 1000);
      res.status(400).json({ error: "Daily bonus not yet available", secondsRemaining });
      return;
    }
  }

  const [updated] = await db
    .update(playerTable)
    .set({ balance: player.balance + DAILY_BONUS_AMOUNT, lastDailyBonus: now })
    .returning();

  res.json(GetPlayerResponse.parse(serializePlayer(updated!)));
});

router.get("/player/history", async (req, res): Promise<void> => {
  const history = await getRecentHistory();
  const mapped = history.map((h) => ({
    ...h,
    createdAt: h.createdAt.toISOString(),
  }));
  res.json(GetHistoryResponse.parse(mapped));
});

export default router;
