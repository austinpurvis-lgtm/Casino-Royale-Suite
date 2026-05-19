import { useState } from "react";
import { useSpinRoulette, useGetPlayer, getGetPlayerQueryKey, getGetHistoryQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";

const BET_OPTIONS = [
  { id: "red", label: "Red", color: "hsl(0 80% 45%)" },
  { id: "black", label: "Black", color: "hsl(220 20% 15%)" },
  { id: "odd", label: "Odd", color: "hsl(200 80% 50%)" },
  { id: "even", label: "Even", color: "hsl(200 60% 40%)" },
  { id: "low", label: "1-18", color: "hsl(150 60% 35%)" },
  { id: "high", label: "19-36", color: "hsl(150 60% 35%)" },
  { id: "dozen1", label: "1st 12", color: "hsl(270 60% 50%)" },
  { id: "dozen2", label: "2nd 12", color: "hsl(270 60% 50%)" },
  { id: "dozen3", label: "3rd 12", color: "hsl(270 60% 50%)" },
];

export default function Roulette() {
  const [bet, setBet] = useState(10);
  const [betType, setBetType] = useState("red");
  const [betValue, setBetValue] = useState("");
  const [numberBet, setNumberBet] = useState<number | null>(null);
  const [result, setResult] = useState<any>(null);
  const [spinning, setSpinning] = useState(false);
  const queryClient = useQueryClient();
  const { data: player } = useGetPlayer({ query: { queryKey: getGetPlayerQueryKey() } });

  const spinMutation = useSpinRoulette({
    mutation: {
      onSuccess: (data) => {
        setTimeout(() => {
          setResult(data);
          setSpinning(false);
          queryClient.invalidateQueries({ queryKey: getGetPlayerQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetHistoryQueryKey() });
        }, 1800);
      },
      onError: () => setSpinning(false),
    },
  });

  const handleSpin = () => {
    if (spinning) return;
    setSpinning(true);
    setResult(null);
    const type = numberBet !== null ? "number" : betType;
    const value = numberBet !== null ? numberBet.toString() : betType;
    spinMutation.mutate({ data: { amount: bet, betType: type, betValue: value } });
  };

  const selectNumber = (n: number) => {
    setNumberBet(n === numberBet ? null : n);
    if (n !== numberBet) setBetType("number");
    else setBetType("red");
  };

  const redNums = [1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36];

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="text-center">
        <h1 className="text-3xl font-bold mb-1" style={{ fontFamily: "var(--app-font-serif)", color: "hsl(var(--primary))" }}>Roulette</h1>
        <p className="text-muted-foreground text-sm">European roulette — 37 pockets</p>
      </div>

      <div className="rounded-2xl border border-border bg-card p-6 text-center space-y-4" style={{ background: "linear-gradient(135deg, hsl(150 60% 5%), hsl(150 40% 3%))" }}>
        <AnimatePresence mode="wait">
          {spinning ? (
            <motion.div key="spinning" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="text-5xl font-bold py-8"
              style={{ color: "hsl(var(--primary))", fontFamily: "var(--app-font-serif)" }}
            >
              <motion.span animate={{ rotate: 360 }} transition={{ duration: 0.5, repeat: Infinity, ease: "linear" }} style={{ display: "inline-block" }}>
                ◉
              </motion.span>
            </motion.div>
          ) : result ? (
            <motion.div key="result" initial={{ opacity: 0, scale: 0.5 }} animate={{ opacity: 1, scale: 1 }}>
              <div className="text-7xl font-bold py-4"
                style={{ color: result.color === "red" ? "hsl(0 80% 55%)" : result.color === "black" ? "hsl(0 0% 80%)" : "hsl(150 80% 50%)", fontFamily: "var(--app-font-serif)" }}>
                {result.number}
              </div>
              <div className="text-sm font-semibold uppercase tracking-widest" style={{ color: result.color === "red" ? "hsl(0 80% 55%)" : "hsl(0 0% 70%)" }}>
                {result.color}
              </div>
              <div className="mt-2 font-bold text-lg" style={{ color: result.winAmount > 0 ? "hsl(150 80% 50%)" : "hsl(var(--destructive))" }}>
                {result.winAmount > 0 ? `+$${result.winAmount.toFixed(2)}` : result.outcome}
              </div>
            </motion.div>
          ) : (
            <motion.div key="idle" className="text-muted-foreground py-8 text-4xl">◎</motion.div>
          )}
        </AnimatePresence>
      </div>

      <div className="rounded-xl border border-border bg-card p-4 space-y-4">
        <div className="grid grid-cols-3 gap-2">
          {BET_OPTIONS.map((opt) => (
            <button key={opt.id}
              onClick={() => { setBetType(opt.id); setNumberBet(null); }}
              className="py-2 rounded-lg text-sm font-semibold border transition-all"
              style={{
                background: betType === opt.id && numberBet === null ? opt.color : "transparent",
                borderColor: betType === opt.id && numberBet === null ? opt.color : "hsl(var(--border))",
                color: betType === opt.id && numberBet === null ? "white" : "hsl(var(--muted-foreground))",
              }}
            >{opt.label}</button>
          ))}
        </div>

        <div>
          <div className="text-xs text-muted-foreground mb-2 uppercase tracking-wider">Straight Up (36:1)</div>
          <div className="grid grid-cols-9 gap-1">
            <button onClick={() => selectNumber(0)}
              className="h-7 rounded text-xs font-bold border transition-all"
              style={{ background: numberBet === 0 ? "hsl(150 80% 40%)" : "transparent", borderColor: "hsl(var(--border))", color: "hsl(150 80% 50%)" }}
            >0</button>
            {Array.from({ length: 36 }, (_, i) => i + 1).map((n) => {
              const isRed = redNums.includes(n);
              return (
                <button key={n} onClick={() => selectNumber(n)}
                  className="h-7 rounded text-xs font-bold border transition-all"
                  style={{
                    background: numberBet === n ? (isRed ? "hsl(0 80% 45%)" : "hsl(220 20% 25%)") : "transparent",
                    borderColor: numberBet === n ? (isRed ? "hsl(0 80% 45%)" : "hsl(220 20% 50%)") : "hsl(var(--border))",
                    color: isRed ? "hsl(0 80% 60%)" : "hsl(0 0% 80%)",
                  }}
                >{n}</button>
              );
            })}
          </div>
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
          <button onClick={handleSpin} disabled={spinning || !player || bet > player.balance}
            className="flex-1 py-3 rounded-xl font-bold text-lg disabled:opacity-50"
            style={{ background: "hsl(var(--primary))", color: "hsl(var(--primary-foreground))" }}
          >
            {spinning ? "Spinning..." : "SPIN"}
          </button>
        </div>
      </div>
    </div>
  );
}
