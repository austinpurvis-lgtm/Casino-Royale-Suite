import { useState } from "react";
import { useDealVideoPoker, useDrawVideoPoker, useGetPlayer, getGetPlayerQueryKey, getGetHistoryQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";

interface Card { suit: string; rank: string; value: number; }
const SUIT_SYMBOLS: Record<string, string> = { spades: "♠", hearts: "♥", diamonds: "♦", clubs: "♣" };
const RED_SUITS = ["hearts", "diamonds"];

const PAYTABLE = [
  { hand: "Royal Flush", payout: "800x" },
  { hand: "Straight Flush", payout: "50x" },
  { hand: "Four of a Kind", payout: "25x" },
  { hand: "Full House", payout: "9x" },
  { hand: "Flush", payout: "6x" },
  { hand: "Straight", payout: "4x" },
  { hand: "Three of a Kind", payout: "3x" },
  { hand: "Two Pair", payout: "2x" },
  { hand: "Jacks or Better", payout: "1x" },
];

export default function VideoPoker() {
  const [bet, setBet] = useState(10);
  const [gameState, setGameState] = useState<any>(null);
  const [heldIndices, setHeldIndices] = useState<Set<number>>(new Set());
  const queryClient = useQueryClient();
  const { data: player } = useGetPlayer({ query: { queryKey: getGetPlayerQueryKey() } });

  const dealMutation = useDealVideoPoker({
    mutation: {
      onSuccess: (d) => { setGameState(d); setHeldIndices(new Set()); },
    },
  });

  const drawMutation = useDrawVideoPoker({
    mutation: {
      onSuccess: (d) => {
        setGameState(d);
        queryClient.invalidateQueries({ queryKey: getGetPlayerQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetHistoryQueryKey() });
      },
    },
  });

  const toggleHold = (i: number) => {
    if (gameState?.phase !== "deal") return;
    setHeldIndices((prev) => {
      const next = new Set(prev);
      next.has(i) ? next.delete(i) : next.add(i);
      return next;
    });
  };

  const handleDraw = () => {
    if (!gameState) return;
    drawMutation.mutate({ data: { sessionId: gameState.sessionId, holdIndices: [...heldIndices] } });
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="text-center">
        <h1 className="text-3xl font-bold mb-1" style={{ fontFamily: "var(--app-font-serif)", color: "hsl(var(--primary))" }}>Video Poker</h1>
        <p className="text-muted-foreground text-sm">Jacks or Better — Hold cards and draw for the best hand</p>
      </div>

      <div className="rounded-2xl border border-border bg-card p-6 space-y-4" style={{ background: "linear-gradient(135deg, hsl(228 60% 5%), hsl(150 40% 4%))" }}>
        <div className="flex justify-center gap-3">
          {(gameState?.hand || Array(5).fill(null)).map((card: Card | null, i: number) => {
            const isRed = card && RED_SUITS.includes(card.suit);
            const held = heldIndices.has(i);
            return (
              <motion.div key={i} initial={{ rotateY: 90 }} animate={{ rotateY: 0 }} transition={{ delay: i * 0.1 }}>
                <button
                  onClick={() => toggleHold(i)}
                  disabled={!card || gameState?.phase !== "deal"}
                  className="relative flex flex-col items-center gap-1"
                >
                  {held && (
                    <div className="text-xs font-bold uppercase tracking-wider" style={{ color: "hsl(150 80% 50%)" }}>HOLD</div>
                  )}
                  <div className={`w-16 h-24 rounded-xl border-2 flex flex-col items-center justify-center shadow-lg transition-all ${held ? "ring-2" : ""}`}
                    style={{
                      background: card ? "hsl(0 0% 97%)" : "hsl(228 60% 10%)",
                      borderColor: held ? "hsl(150 80% 50%)" : "hsl(0 0% 80%)",
                      color: isRed ? "hsl(0 80% 45%)" : "hsl(220 20% 10%)",
                      transform: held ? "translateY(-4px)" : "none",
                    }}
                  >
                    {card ? (
                      <>
                        <span className="text-sm font-bold leading-none">{card.rank}</span>
                        <span className="text-2xl leading-none">{SUIT_SYMBOLS[card.suit]}</span>
                      </>
                    ) : (
                      <span className="text-3xl" style={{ color: "hsl(var(--primary))" }}>?</span>
                    )}
                  </div>
                  {!held && card && gameState?.phase === "deal" && (
                    <div className="text-xs text-muted-foreground">tap to hold</div>
                  )}
                </button>
              </motion.div>
            );
          })}
        </div>

        <AnimatePresence>
          {gameState?.phase === "draw" && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="text-center py-3">
              <div className="text-xl font-bold" style={{ fontFamily: "var(--app-font-serif)", color: gameState.winAmount > 0 ? "hsl(150 80% 50%)" : "hsl(var(--muted-foreground))" }}>
                {gameState.handRank}
              </div>
              {gameState.winAmount > 0 && (
                <div className="text-2xl font-bold mt-1" style={{ color: "hsl(var(--primary))" }}>+${gameState.winAmount.toFixed(2)}</div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div className="rounded-xl border border-border bg-card p-4">
          <div className="text-xs text-muted-foreground uppercase tracking-wider mb-3">Paytable</div>
          <div className="space-y-1">
            {PAYTABLE.map((row) => (
              <div key={row.hand} className={`flex justify-between text-xs py-0.5 ${gameState?.handRank === row.hand ? "font-bold" : ""}`}
                style={{ color: gameState?.handRank === row.hand ? "hsl(var(--primary))" : "hsl(var(--muted-foreground))" }}>
                <span>{row.hand}</span>
                <span>{row.payout}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-border bg-card p-4 space-y-3">
          <div>
            <label className="text-xs text-muted-foreground uppercase tracking-wider mb-1 block">Bet</label>
            <input type="number" min={5} max={player?.balance ?? 200} value={bet}
              onChange={(e) => setBet(Math.max(5, Number(e.target.value)))}
              className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary/50"
            />
          </div>
          {(!gameState || gameState.phase === "draw") ? (
            <button onClick={() => dealMutation.mutate({ data: { amount: bet } })}
              disabled={!player || bet > player.balance}
              className="w-full py-2.5 rounded-lg font-bold disabled:opacity-50"
              style={{ background: "hsl(var(--primary))", color: "hsl(var(--primary-foreground))" }}
            >
              {gameState?.phase === "draw" ? "Deal Again" : "Deal"}
            </button>
          ) : (
            <button onClick={handleDraw}
              className="w-full py-2.5 rounded-lg font-bold"
              style={{ background: "hsl(var(--secondary))", color: "hsl(var(--secondary-foreground))" }}
            >
              Draw ({5 - heldIndices.size} cards)
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
