import { Router, type IRouter } from "express";
import { db, playerTable } from "@workspace/db";
import { GetPlayerResponse, GetHistoryResponse, ResetPlayerResponse } from "@workspace/api-zod";
import { ensurePlayer, getRecentHistory, STARTING_BALANCE } from "../lib/playerHelper";

const router: IRouter = Router();

router.get("/player", async (req, res): Promise<void> => {
  const player = await ensurePlayer();
  res.json(GetPlayerResponse.parse(player));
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
  res.json(ResetPlayerResponse.parse(updated));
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
