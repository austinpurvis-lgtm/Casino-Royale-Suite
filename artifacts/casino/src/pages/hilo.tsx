import { useState } from "react";
import { usePlayHiLo, useGetPlayer, getGetPlayerQueryKey, getGetHistoryQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";

interface Card { suit: string; rank: string; value: number; }
const SUIT_SYMBOLS: Record<string, string> = { spades: "♠", hearts: "♥", diamonds: "♦", clubs: "♣" };
const RED_SUITS = ["hearts", "diamonds"];

const DEFAULT_CARD: Card = { suit: "spades", rank: "7", value: 7 };

function BigCard({ card, delay = 0 }: { card: Card; delay?: number }) {
  const isRed = RED_SUITS.includes(card.suit);
  return (
    <motion.div key={card.rank + card.suit} initial={{ scale: 0.5, rotateY: 90 }} animate={{ scale: 1, rotateY: 0 }} transition={{ delay }}
      className="w-28 h-40 mx-auto rounded-2xl border-2 flex flex-col items-center justify-center shadow-xl"
      style={{ background: "hsl(0 0% 97%)", borderColor: "hsl(0 0% 70%)", color: isRed ? "hsl(0 80% 45%)" : "hsl(220 20% 10%)" }}
    >
      <span className="text-2xl font-bold leading-none">{card.rank}</span>
      <span className="text-5xl leading-none">{SUIT_SYMBOLS[card.suit]}</span>
    </motion.div>
  );
}

export default function HiLo() {
  const [bet, setBet] = useState(10);
  const [currentCard, setCurrentCard] = useState<Card>(DEFAULT_CARD);
  const [result, setResult] = useState<any>(null);
  const queryClient = useQueryClient();
  const { data: player } = useGetPlayer({ query: { queryKey: getGetPlayerQueryKey() } });

  const playMutation = usePlayHiLo({
    mutation: {
      onSuccess: (data) => {
        setResult(data);
        setCurrentCard(data.nextCard);
        queryClient.invalidateQueries({ queryKey: getGetPlayerQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetHistoryQueryKey() });
      },
    },
  });

  const handleGuess = (guess: "higher" | "lower") => {
    playMutation.mutate({ data: { amount: bet, guess, currentCard } });
  };

  return (
    <div className="max-w-sm mx-auto space-y-6">
      <div className="text-center">
        <h1 className="text-3xl font-bold mb-1" style={{ fontFamily: "var(--app-font-serif)", color: "hsl(var(--primary))" }}>Hi-Lo</h1>
        <p className="text-muted-foreground text-sm">Will the next card be higher or lower?</p>
      </div>

      <div className="rounded-2xl border border-border bg-card p-8 text-center space-y-4" style={{ background: "linear-gradient(135deg, hsl(228 60% 5%), hsl(150 40% 4%))" }}>
        <div className="text-xs text-muted-foreground uppercase tracking-wider">Current Card</div>
        <BigCard card={currentCard} />

        <AnimatePresence>
          {result && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <div className="font-bold" style={{ color: result.winAmount > 0 ? "hsl(150 80% 50%)" : "hsl(var(--destructive))" }}>
                {result.outcome}
              </div>
              {result.winAmount > 0 && (
                <div className="text-xl font-bold" style={{ color: "hsl(var(--primary))" }}>+${result.winAmount.toFixed(2)}</div>
              )}
              {result.newCard && (
                <div className="text-xs text-muted-foreground mt-1">New card: {result.newCard.rank}{SUIT_SYMBOLS[result.newCard.suit]}</div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="rounded-xl border border-border bg-card p-4 space-y-4">
        <div className="flex items-center gap-3">
          <label className="text-xs text-muted-foreground uppercase tracking-wider whitespace-nowrap">Bet $</label>
          <input type="number" min={1} max={player?.balance ?? 500} value={bet}
            onChange={(e) => setBet(Math.max(1, Number(e.target.value)))}
            className="flex-1 bg-background border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary/50"
          />
          <button
            onClick={() => setBet(Math.floor(player?.balance ?? 1))}
            disabled={!player || (player?.balance ?? 0) < 1}
            className="px-3 py-2 rounded-lg text-xs border border-red-700 text-red-400 hover:bg-red-900/20 disabled:opacity-40 transition-colors font-bold whitespace-nowrap"
          >🔥 Max</button>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <button onClick={() => handleGuess("higher")} disabled={playMutation.isPending || !player || bet > player.balance}
            className="py-3 rounded-xl font-bold border-2 text-lg disabled:opacity-50 transition-all hover:bg-green-900/20"
            style={{ borderColor: "hsl(150 80% 40%)", color: "hsl(150 80% 50%)" }}
          >
            Higher
          </button>
          <button onClick={() => handleGuess("lower")} disabled={playMutation.isPending || !player || bet > player.balance}
            className="py-3 rounded-xl font-bold border-2 text-lg disabled:opacity-50 transition-all hover:bg-red-900/20"
            style={{ borderColor: "hsl(var(--destructive))", color: "hsl(var(--destructive))" }}
          >
            Lower
          </button>
        </div>
      </div>
    </div>
  );
}
