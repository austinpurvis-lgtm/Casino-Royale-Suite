import { useState } from "react";
import { useFlipCoin, useGetPlayer, getGetPlayerQueryKey, getGetHistoryQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";

export default function Coinflip() {
  const [bet, setBet] = useState(10);
  const [choice, setChoice] = useState<"heads" | "tails">("heads");
  const [result, setResult] = useState<any>(null);
  const [flipping, setFlipping] = useState(false);
  const queryClient = useQueryClient();
  const { data: player } = useGetPlayer({ query: { queryKey: getGetPlayerQueryKey() } });

  const flipMutation = useFlipCoin({
    mutation: {
      onSuccess: (data) => {
        setTimeout(() => {
          setResult(data);
          setFlipping(false);
          queryClient.invalidateQueries({ queryKey: getGetPlayerQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetHistoryQueryKey() });
        }, 1200);
      },
      onError: () => setFlipping(false),
    },
  });

  const handleFlip = () => {
    if (flipping) return;
    setFlipping(true);
    setResult(null);
    flipMutation.mutate({ data: { amount: bet, choice } });
  };

  return (
    <div className="max-w-sm mx-auto space-y-6">
      <div className="text-center">
        <h1 className="text-3xl font-bold mb-1" style={{ fontFamily: "var(--app-font-serif)", color: "hsl(var(--primary))" }}>Coin Flip</h1>
        <p className="text-muted-foreground text-sm">Heads or tails — 50/50 chance</p>
      </div>

      <div className="rounded-2xl border border-border bg-card p-8 text-center" style={{ background: "linear-gradient(135deg, hsl(45 60% 5%), hsl(228 60% 5%))" }}>
        <AnimatePresence mode="wait">
          {flipping ? (
            <motion.div key="flip" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
              <motion.div
                animate={{ rotateY: [0, 180, 360, 540, 720], scale: [1, 1.1, 1] }}
                transition={{ duration: 1.2, ease: "easeInOut" }}
                className="w-32 h-32 mx-auto rounded-full flex items-center justify-center text-5xl border-4 shadow-2xl"
                style={{ background: "linear-gradient(135deg, hsl(var(--primary)), hsl(45 60% 30%))", borderColor: "hsl(var(--primary))" }}
              >
                ?
              </motion.div>
            </motion.div>
          ) : result ? (
            <motion.div key="result" initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", bounce: 0.5 }}>
              <div className="w-32 h-32 mx-auto rounded-full flex items-center justify-center text-2xl font-bold border-4 shadow-2xl mb-4"
                style={{
                  background: result.result === "heads" ? "linear-gradient(135deg, hsl(var(--primary)), hsl(45 60% 30%))" : "linear-gradient(135deg, hsl(220 20% 40%), hsl(220 20% 20%))",
                  borderColor: result.result === "heads" ? "hsl(var(--primary))" : "hsl(220 20% 50%)",
                  color: result.result === "heads" ? "hsl(228 100% 4%)" : "white",
                  fontFamily: "var(--app-font-serif)",
                }}
              >
                {result.result.toUpperCase()}
              </div>
              <div className="font-bold text-xl" style={{ color: result.winAmount > 0 ? "hsl(150 80% 50%)" : "hsl(var(--destructive))" }}>
                {result.winAmount > 0 ? `Win! +$${result.winAmount.toFixed(2)}` : "Loss"}
              </div>
            </motion.div>
          ) : (
            <motion.div key="idle" className="w-32 h-32 mx-auto rounded-full flex items-center justify-center text-2xl font-bold border-4 shadow-lg"
              style={{
                background: "linear-gradient(135deg, hsl(var(--primary)), hsl(45 60% 30%))",
                borderColor: "hsl(var(--primary))",
                color: "hsl(228 100% 4%)",
                fontFamily: "var(--app-font-serif)",
              }}
            >
              FLIP
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="rounded-xl border border-border bg-card p-4 space-y-4">
        <div className="grid grid-cols-2 gap-3">
          {(["heads", "tails"] as const).map((c) => (
            <button key={c} onClick={() => setChoice(c)}
              className="py-3 rounded-xl font-bold border-2 transition-all capitalize text-lg"
              style={{
                borderColor: choice === c ? "hsl(var(--primary))" : "hsl(var(--border))",
                background: choice === c ? "hsl(var(--primary) / 0.15)" : "transparent",
                color: choice === c ? "hsl(var(--primary))" : "hsl(var(--foreground))",
              }}
            >{c}</button>
          ))}
        </div>
        <div className="flex items-center gap-3">
          <input type="number" min={1} max={player?.balance ?? 1000} value={bet}
            onChange={(e) => setBet(Math.max(1, Number(e.target.value)))}
            className="flex-1 bg-background border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary/50"
          />
          <button
            onClick={() => setBet(Math.floor(player?.balance ?? 1))}
            disabled={!player || (player?.balance ?? 0) < 1}
            className="px-3 py-2 rounded-lg text-xs border border-red-700 text-red-400 hover:bg-red-900/20 disabled:opacity-40 transition-colors font-bold whitespace-nowrap"
          >🔥 Max</button>
          <button onClick={handleFlip} disabled={flipping || !player || bet > player.balance}
            className="flex-1 py-3 rounded-xl font-bold disabled:opacity-50"
            style={{ background: "hsl(var(--primary))", color: "hsl(var(--primary-foreground))" }}
          >
            {flipping ? "Flipping..." : "FLIP"}
          </button>
        </div>
      </div>
    </div>
  );
}
