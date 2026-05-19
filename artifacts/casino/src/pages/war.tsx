import { useState } from "react";
import { useDealWar, useGetPlayer, getGetPlayerQueryKey, getGetHistoryQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";

interface Card { suit: string; rank: string; value: number; }
const SUIT_SYMBOLS: Record<string, string> = { spades: "♠", hearts: "♥", diamonds: "♦", clubs: "♣" };
const RED_SUITS = ["hearts", "diamonds"];

function BigCard({ card, label, delay = 0 }: { card?: Card; label: string; delay?: number }) {
  const isRed = card && RED_SUITS.includes(card.suit);
  return (
    <div className="text-center space-y-2">
      <div className="text-xs text-muted-foreground uppercase tracking-wider">{label}</div>
      <motion.div initial={{ rotateY: 90, scale: 0.8 }} animate={{ rotateY: 0, scale: 1 }} transition={{ delay, type: "spring" }}
        className="w-24 h-36 mx-auto rounded-2xl border-2 flex flex-col items-center justify-center shadow-xl"
        style={{ background: card ? "hsl(0 0% 97%)" : "hsl(228 60% 10%)", borderColor: "hsl(0 0% 70%)", color: isRed ? "hsl(0 80% 45%)" : "hsl(220 20% 10%)" }}
      >
        {card ? (
          <>
            <span className="text-2xl font-bold leading-none">{card.rank}</span>
            <span className="text-4xl leading-none">{SUIT_SYMBOLS[card.suit]}</span>
          </>
        ) : (
          <span className="text-4xl" style={{ color: "hsl(var(--primary))" }}>?</span>
        )}
      </motion.div>
    </div>
  );
}

export default function War() {
  const [bet, setBet] = useState(10);
  const [result, setResult] = useState<any>(null);
  const queryClient = useQueryClient();
  const { data: player } = useGetPlayer({ query: { queryKey: getGetPlayerQueryKey() } });

  const dealMutation = useDealWar({
    mutation: {
      onSuccess: (d) => {
        setResult(d);
        queryClient.invalidateQueries({ queryKey: getGetPlayerQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetHistoryQueryKey() });
      },
    },
  });

  return (
    <div className="max-w-md mx-auto space-y-6">
      <div className="text-center">
        <h1 className="text-3xl font-bold mb-1" style={{ fontFamily: "var(--app-font-serif)", color: "hsl(var(--primary))" }}>Casino War</h1>
        <p className="text-muted-foreground text-sm">Highest card wins. Simple as that.</p>
      </div>

      <div className="rounded-2xl border border-border bg-card p-8" style={{ background: "linear-gradient(135deg, hsl(0 60% 4%), hsl(228 60% 5%))" }}>
        <div className="flex items-center justify-around">
          <BigCard card={result?.playerCard} label="You" delay={0} />
          <div className="text-center">
            <AnimatePresence>
              {result && (
                <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.4, type: "spring" }}>
                  <div className="text-4xl font-bold mb-1" style={{ fontFamily: "var(--app-font-serif)", color: result.winAmount > 0 ? "hsl(150 80% 50%)" : "hsl(var(--destructive))" }}>
                    VS
                  </div>
                  <div className="font-bold text-sm" style={{ color: result.winAmount > 0 ? "hsl(150 80% 50%)" : "hsl(var(--destructive))" }}>
                    {result.outcome}
                  </div>
                  {result.winAmount > 0 && (
                    <div className="font-bold" style={{ color: "hsl(var(--primary))" }}>+${result.winAmount.toFixed(2)}</div>
                  )}
                </motion.div>
              )}
              {!result && <div className="text-4xl text-muted-foreground">VS</div>}
            </AnimatePresence>
          </div>
          <BigCard card={result?.dealerCard} label="Dealer" delay={0.2} />
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card p-4 space-y-3">
        <div className="flex items-center gap-3">
          <label className="text-xs text-muted-foreground uppercase tracking-wider">Bet</label>
          <input type="number" min={1} max={player?.balance ?? 500} value={bet}
            onChange={(e) => setBet(Math.max(1, Number(e.target.value)))}
            className="flex-1 bg-background border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary/50"
          />
          <div className="flex gap-1">
            {[10, 25, 50, 100].map((v) => (
              <button key={v} onClick={() => setBet(v)}
                className={`px-2 py-1 rounded text-xs border ${bet === v ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground"}`}
              >${v}</button>
            ))}
            <button
              onClick={() => setBet(Math.floor(player?.balance ?? 1))}
              disabled={!player || (player?.balance ?? 0) < 1}
              className="px-2 py-1 rounded text-xs border border-red-700 text-red-400 hover:bg-red-900/20 disabled:opacity-40 transition-colors font-bold"
            >🔥 Max</button>
          </div>
        </div>
        <button onClick={() => dealMutation.mutate({ data: { amount: bet } })}
          disabled={dealMutation.isPending || !player || bet > player.balance}
          className="w-full py-3 rounded-xl font-bold text-lg disabled:opacity-50"
          style={{ background: "hsl(var(--primary))", color: "hsl(var(--primary-foreground))" }}
        >
          {dealMutation.isPending ? "Dealing..." : "GO TO WAR"}
        </button>
      </div>
    </div>
  );
}
