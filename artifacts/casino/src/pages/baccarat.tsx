import { useState } from "react";
import { useDealBaccarat, useGetPlayer, getGetPlayerQueryKey, getGetHistoryQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";

interface Card { suit: string; rank: string; value: number; }
const SUIT_SYMBOLS: Record<string, string> = { spades: "♠", hearts: "♥", diamonds: "♦", clubs: "♣" };
const RED_SUITS = ["hearts", "diamonds"];

function BacCard({ card, delay = 0 }: { card: Card; delay?: number }) {
  const isRed = RED_SUITS.includes(card.suit);
  return (
    <motion.div initial={{ rotateY: 90, opacity: 0 }} animate={{ rotateY: 0, opacity: 1 }} transition={{ delay }}
      className="w-12 h-18 rounded-lg border-2 flex flex-col items-center justify-center py-2 px-1 shadow-md"
      style={{ background: "hsl(0 0% 97%)", borderColor: "hsl(0 0% 80%)", color: isRed ? "hsl(0 80% 45%)" : "hsl(220 20% 10%)" }}
    >
      <span className="text-xs font-bold leading-none">{card.rank}</span>
      <span className="text-lg leading-none">{SUIT_SYMBOLS[card.suit]}</span>
    </motion.div>
  );
}

export default function Baccarat() {
  const [bet, setBet] = useState(20);
  const [betOn, setBetOn] = useState<"player" | "banker" | "tie">("player");
  const [result, setResult] = useState<any>(null);
  const queryClient = useQueryClient();
  const { data: player } = useGetPlayer({ query: { queryKey: getGetPlayerQueryKey() } });

  const dealMutation = useDealBaccarat({
    mutation: {
      onSuccess: (d) => {
        setResult(d);
        queryClient.invalidateQueries({ queryKey: getGetPlayerQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetHistoryQueryKey() });
      },
    },
  });

  const betOptions = [
    { id: "player" as const, label: "Player", payout: "2x", color: "hsl(200 80% 50%)" },
    { id: "banker" as const, label: "Banker", payout: "1.95x", color: "hsl(var(--destructive))" },
    { id: "tie" as const, label: "Tie", payout: "9x", color: "hsl(150 80% 40%)" },
  ];

  return (
    <div className="max-w-lg mx-auto space-y-6">
      <div className="text-center">
        <h1 className="text-3xl font-bold mb-1" style={{ fontFamily: "var(--app-font-serif)", color: "hsl(var(--primary))" }}>Baccarat</h1>
        <p className="text-muted-foreground text-sm">Bet on Player, Banker, or Tie</p>
      </div>

      <div className="rounded-2xl border border-border bg-card p-6 space-y-5" style={{ background: "linear-gradient(135deg, hsl(150 60% 4%), hsl(228 60% 5%))" }}>
        {result ? (
          <>
            {[
              { label: "Player", cards: result.playerCards, score: result.playerScore, won: result.winner === "player" },
              { label: "Banker", cards: result.bankerCards, score: result.bankerScore, won: result.winner === "banker" },
            ].map((side) => (
              <div key={side.label}>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs text-muted-foreground uppercase tracking-wider">{side.label}</span>
                  <span className={`text-xl font-bold ${side.won ? "" : "text-muted-foreground"}`}
                    style={{ color: side.won ? "hsl(var(--primary))" : undefined, fontFamily: "var(--app-font-serif)" }}>
                    {side.score} {side.won ? "WIN" : ""}
                  </span>
                </div>
                <div className="flex gap-2">
                  {side.cards.map((c: Card, i: number) => <BacCard key={i} card={c} delay={i * 0.15} />)}
                </div>
              </div>
            ))}
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }} className="text-center pt-2">
              <div className="font-bold text-lg" style={{ color: result.winAmount > 0 ? "hsl(150 80% 50%)" : "hsl(var(--destructive))" }}>
                {result.outcome}
              </div>
              {result.winAmount > 0 && (
                <div className="text-2xl font-bold" style={{ color: "hsl(var(--primary))" }}>+${result.winAmount.toFixed(2)}</div>
              )}
            </motion.div>
          </>
        ) : (
          <div className="text-center text-muted-foreground py-12">Place your bet to start</div>
        )}
      </div>

      <div className="rounded-xl border border-border bg-card p-4 space-y-4">
        <div className="grid grid-cols-3 gap-3">
          {betOptions.map((opt) => (
            <button key={opt.id} onClick={() => setBetOn(opt.id)}
              className="py-3 rounded-lg border text-center transition-all"
              style={{
                borderColor: betOn === opt.id ? opt.color : "hsl(var(--border))",
                background: betOn === opt.id ? `${opt.color}20` : "transparent",
              }}
            >
              <div className="font-bold text-sm" style={{ color: betOn === opt.id ? opt.color : "hsl(var(--foreground))" }}>{opt.label}</div>
              <div className="text-xs text-muted-foreground">{opt.payout}</div>
            </button>
          ))}
        </div>
        <div className="flex items-center gap-3">
          <input type="number" min={10} max={player?.balance ?? 1000} value={bet}
            onChange={(e) => setBet(Math.max(10, Number(e.target.value)))}
            className="w-24 bg-background border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary/50"
          />
          <button
            onClick={() => setBet(Math.floor(player?.balance ?? 10))}
            disabled={!player || (player?.balance ?? 0) < 10}
            className="px-3 py-2 rounded-lg text-xs border border-red-700 text-red-400 hover:bg-red-900/20 disabled:opacity-40 transition-colors font-bold"
          >🔥 Max</button>
          <button onClick={() => dealMutation.mutate({ data: { amount: bet, betOn } })}
            disabled={dealMutation.isPending || !player || bet > player.balance}
            className="flex-1 py-3 rounded-xl font-bold text-lg disabled:opacity-50"
            style={{ background: "hsl(var(--primary))", color: "hsl(var(--primary-foreground))" }}
          >
            {dealMutation.isPending ? "Dealing..." : "DEAL"}
          </button>
        </div>
      </div>
    </div>
  );
}
