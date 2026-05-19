import { useState } from "react";
import { useRollDice, useGetPlayer, getGetPlayerQueryKey, getGetHistoryQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";

const DIE_DOTS: Record<number, number[][]> = {
  1: [[50, 50]],
  2: [[20, 20], [80, 80]],
  3: [[20, 20], [50, 50], [80, 80]],
  4: [[20, 20], [80, 20], [20, 80], [80, 80]],
  5: [[20, 20], [80, 20], [50, 50], [20, 80], [80, 80]],
  6: [[20, 20], [80, 20], [20, 50], [80, 50], [20, 80], [80, 80]],
};

function Die({ value, rolling }: { value: number; rolling: boolean }) {
  const dots = DIE_DOTS[value] || [];
  return (
    <motion.div
      animate={rolling ? { rotate: [0, 90, 180, 270, 360], scale: [1, 1.1, 1] } : { rotate: 0 }}
      transition={{ duration: 0.6, repeat: rolling ? Infinity : 0 }}
      className="w-20 h-20 rounded-xl border-2 relative"
      style={{ background: "hsl(0 0% 97%)", borderColor: "hsl(0 0% 70%)" }}
    >
      {rolling ? (
        <div className="absolute inset-0 flex items-center justify-center text-3xl font-bold" style={{ color: "hsl(220 20% 20%)" }}>?</div>
      ) : (
        dots.map(([x, y], i) => (
          <div key={i} className="absolute w-3 h-3 rounded-full" style={{ left: `${x}%`, top: `${y}%`, transform: "translate(-50%, -50%)", background: "hsl(220 20% 15%)" }} />
        ))
      )}
    </motion.div>
  );
}

const BET_TYPES = [
  { id: "pass", label: "Pass Line", desc: "Win on 7/11", payout: "2x" },
  { id: "dont_pass", label: "Don't Pass", desc: "Win on 2/3", payout: "2x" },
  { id: "any_seven", label: "Any Seven", desc: "Exact 7", payout: "5x" },
  { id: "any_craps", label: "Any Craps", desc: "2, 3, or 12", payout: "8x" },
  { id: "high", label: "High Roll", desc: "Total > 7", payout: "2x" },
];

export default function Dice() {
  const [bet, setBet] = useState(10);
  const [betType, setBetType] = useState("pass");
  const [result, setResult] = useState<any>(null);
  const [rolling, setRolling] = useState(false);
  const queryClient = useQueryClient();
  const { data: player } = useGetPlayer({ query: { queryKey: getGetPlayerQueryKey() } });

  const rollMutation = useRollDice({
    mutation: {
      onSuccess: (data) => {
        setTimeout(() => {
          setResult(data);
          setRolling(false);
          queryClient.invalidateQueries({ queryKey: getGetPlayerQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetHistoryQueryKey() });
        }, 1000);
      },
      onError: () => setRolling(false),
    },
  });

  const handleRoll = () => {
    if (rolling) return;
    setRolling(true);
    setResult(null);
    rollMutation.mutate({ data: { amount: bet, betType } });
  };

  const dice = result?.dice || [1, 1];

  return (
    <div className="max-w-lg mx-auto space-y-6">
      <div className="text-center">
        <h1 className="text-3xl font-bold mb-1" style={{ fontFamily: "var(--app-font-serif)", color: "hsl(var(--primary))" }}>Craps</h1>
        <p className="text-muted-foreground text-sm">Place your bet and roll the dice</p>
      </div>

      <div className="rounded-2xl border border-border bg-card p-6 text-center space-y-4" style={{ background: "linear-gradient(135deg, hsl(228 60% 5%), hsl(228 40% 3%))" }}>
        <div className="flex justify-center gap-6">
          <Die value={dice[0]} rolling={rolling} />
          <Die value={dice[1]} rolling={rolling} />
        </div>
        <AnimatePresence>
          {result && (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <div className="text-4xl font-bold" style={{ fontFamily: "var(--app-font-serif)", color: "hsl(var(--primary))" }}>{result.total}</div>
              <div className="font-semibold mt-1" style={{ color: result.winAmount > 0 ? "hsl(150 80% 50%)" : "hsl(var(--destructive))" }}>
                {result.outcome}
              </div>
              {result.winAmount > 0 && (
                <div className="text-xl font-bold" style={{ color: "hsl(var(--primary))" }}>+${result.winAmount.toFixed(2)}</div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="rounded-xl border border-border bg-card p-4 space-y-4">
        <div className="grid grid-cols-1 gap-2">
          {BET_TYPES.map((b) => (
            <button key={b.id} onClick={() => setBetType(b.id)}
              className="flex items-center justify-between px-4 py-2.5 rounded-lg border transition-all text-left"
              style={{
                borderColor: betType === b.id ? "hsl(var(--primary))" : "hsl(var(--border))",
                background: betType === b.id ? "hsl(var(--primary) / 0.1)" : "transparent",
              }}
            >
              <div>
                <div className="font-semibold text-sm" style={{ color: betType === b.id ? "hsl(var(--primary))" : "hsl(var(--foreground))" }}>{b.label}</div>
                <div className="text-xs text-muted-foreground">{b.desc}</div>
              </div>
              <div className="text-xs font-bold" style={{ color: "hsl(150 80% 40%)" }}>{b.payout}</div>
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <input type="number" min={1} max={player?.balance ?? 500} value={bet}
            onChange={(e) => setBet(Math.max(1, Number(e.target.value)))}
            className="w-24 bg-background border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary/50"
          />
          <button
            onClick={() => setBet(Math.floor(player?.balance ?? 1))}
            disabled={!player || (player?.balance ?? 0) < 1}
            className="px-3 py-2 rounded-lg text-xs border border-red-700 text-red-400 hover:bg-red-900/20 disabled:opacity-40 transition-colors font-bold"
          >🔥 Max</button>
          <button onClick={handleRoll} disabled={rolling || !player || bet > player.balance}
            className="flex-1 py-3 rounded-xl font-bold text-lg disabled:opacity-50"
            style={{ background: "hsl(var(--primary))", color: "hsl(var(--primary-foreground))" }}
          >
            {rolling ? "Rolling..." : "ROLL DICE"}
          </button>
        </div>
      </div>
    </div>
  );
}
