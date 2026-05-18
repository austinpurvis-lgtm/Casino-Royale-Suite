import { useState } from "react";
import { useSpinSlots, useGetPlayer, getGetPlayerQueryKey, getGetHistoryQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";

const SYMBOL_COLORS: Record<string, string> = {
  "7": "hsl(var(--destructive))",
  "BAR": "hsl(var(--primary))",
  "Cherry": "hsl(350 80% 50%)",
  "Lemon": "hsl(60 100% 50%)",
  "Orange": "hsl(30 100% 50%)",
  "Grape": "hsl(270 80% 60%)",
};

export default function Slots() {
  const [bet, setBet] = useState(10);
  const [result, setResult] = useState<any>(null);
  const [spinning, setSpinning] = useState(false);
  const queryClient = useQueryClient();
  const { data: player } = useGetPlayer({ query: { queryKey: getGetPlayerQueryKey() } });

  const spinMutation = useSpinSlots({
    mutation: {
      onSuccess: (data) => {
        setTimeout(() => {
          setResult(data);
          setSpinning(false);
          queryClient.invalidateQueries({ queryKey: getGetPlayerQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetHistoryQueryKey() });
        }, 1200);
      },
      onError: () => setSpinning(false),
    },
  });

  const handleSpin = () => {
    if (spinning) return;
    setSpinning(true);
    setResult(null);
    spinMutation.mutate({ data: { amount: bet } });
  };

  const displayReels = result?.reels || [
    ["Cherry", "BAR", "7"],
    ["Lemon", "Cherry", "BAR"],
    ["Orange", "7", "Cherry"],
  ];

  return (
    <div className="max-w-lg mx-auto space-y-6">
      <div className="text-center">
        <h1 className="text-3xl font-bold mb-1" style={{ fontFamily: "var(--app-font-serif)", color: "hsl(var(--primary))" }}>
          Slot Machine
        </h1>
        <p className="text-muted-foreground text-sm">Match symbols on the payline to win</p>
      </div>

      <div className="rounded-2xl border-2 border-primary/30 bg-card p-6" style={{ background: "linear-gradient(135deg, hsl(228 80% 5%), hsl(228 60% 8%))" }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "12px", marginBottom: "16px" }}>
          {displayReels.map((reel: string[], col: number) => (
            <div key={col} style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
              {reel.map((symbol: string, row: number) => (
                <motion.div
                  key={`${col}-${row}-${spinning}`}
                  animate={spinning ? { y: [0, -10, 10, -5, 5, 0] } : {}}
                  transition={{ duration: 0.3, repeat: spinning ? Infinity : 0, delay: col * 0.1 }}
                  style={{
                    height: "64px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    borderRadius: "8px",
                    fontSize: "18px",
                    fontWeight: "bold",
                    border: row === 1 ? "2px solid hsl(var(--primary) / 0.6)" : "1px solid hsl(var(--border) / 0.3)",
                    background: row === 1 ? "hsl(228 60% 10%)" : "hsl(228 80% 4%)",
                    color: SYMBOL_COLORS[symbol] || "hsl(var(--foreground))",
                    boxShadow: row === 1 ? "0 4px 20px hsl(var(--primary) / 0.15)" : "none",
                  }}
                >
                  {spinning ? "?" : symbol}
                </motion.div>
              ))}
            </div>
          ))}
        </div>

        <div className="flex items-center justify-center gap-2 text-xs text-muted-foreground mb-2">
          <div className="h-px w-16 bg-primary/30" />
          <span className="text-primary font-semibold">PAYLINE</span>
          <div className="h-px w-16 bg-primary/30" />
        </div>

        <AnimatePresence>
          {result && (
            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className={`text-center py-3 rounded-lg ${result.winAmount > 0 ? "bg-green-900/30 border border-green-500/30" : "bg-red-900/20 border border-red-500/20"}`}
            >
              <div className="font-bold" style={{ color: result.winAmount > 0 ? "hsl(150 80% 50%)" : "hsl(var(--destructive))" }}>
                {result.outcome}
              </div>
              {result.winAmount > 0 && (
                <div className="text-2xl font-bold mt-1" style={{ color: "hsl(var(--primary))" }}>
                  +${result.winAmount.toFixed(2)}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="rounded-xl border border-border bg-card p-4 space-y-4">
        <div>
          <label className="text-xs text-muted-foreground uppercase tracking-wider mb-2 block">Bet Amount</label>
          <div className="flex items-center gap-3">
            <input
              type="number"
              min={1}
              max={player?.balance ?? 500}
              value={bet}
              onChange={(e) => setBet(Math.max(1, Number(e.target.value)))}
              className="flex-1 bg-background border border-border rounded-lg px-3 py-2 text-foreground text-sm focus:outline-none focus:ring-1 focus:ring-primary/50"
            />
            <div className="flex gap-1">
              {[5, 10, 25, 50, 100].map((v) => (
                <button
                  key={v}
                  onClick={() => setBet(v)}
                  className={`px-2 py-1 rounded text-xs border transition-colors ${bet === v ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground hover:border-primary/50"}`}
                >
                  ${v}
                </button>
              ))}
            </div>
          </div>
        </div>
        <button
          onClick={handleSpin}
          disabled={spinning || !player || bet > player.balance}
          className="w-full py-3 rounded-xl font-bold text-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          style={{ background: spinning ? "hsl(228 50% 20%)" : "hsl(var(--primary))", color: "hsl(var(--primary-foreground))" }}
        >
          {spinning ? "Spinning..." : "SPIN"}
        </button>
      </div>
    </div>
  );
}
