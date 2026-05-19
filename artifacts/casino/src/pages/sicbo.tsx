import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useGetPlayer, getGetPlayerQueryKey, getGetHistoryQueryKey } from "@workspace/api-client-react";
import { motion, AnimatePresence } from "framer-motion";

type SicBoResult = { dice: number[]; total: number; outcome: string; multiplier: number; winAmount: number; newBalance: number };

function DieFace({ value, rolling }: { value: number; rolling: boolean }) {
  const dots: Record<number, [number, number][]> = {
    1: [[50, 50]],
    2: [[25, 25], [75, 75]],
    3: [[25, 25], [50, 50], [75, 75]],
    4: [[25, 25], [75, 25], [25, 75], [75, 75]],
    5: [[25, 25], [75, 25], [50, 50], [25, 75], [75, 75]],
    6: [[25, 20], [75, 20], [25, 50], [75, 50], [25, 80], [75, 80]],
  };
  const d = dots[value] ?? dots[1];
  return (
    <motion.div
      animate={rolling ? { rotate: [0, 180, 360, 540, 720], scale: [1, 1.1, 1, 1.1, 1] } : { rotate: 0, scale: 1 }}
      transition={{ duration: 1.2, ease: "easeOut" }}
      className="rounded-xl border-2 border-gray-500 bg-gray-100 relative"
      style={{ width: 80, height: 80 }}
    >
      <svg viewBox="0 0 100 100" width="100%" height="100%">
        {d.map(([cx, cy], i) => (
          <circle key={i} cx={cx} cy={cy} r={10} fill="#1e293b" />
        ))}
      </svg>
    </motion.div>
  );
}

const BET_TYPES = [
  { id: "small",      label: "Small",      desc: "Total 4-10",    payout: "2×",   color: "text-blue-400",   border: "border-blue-700",   bg: "bg-blue-950/30" },
  { id: "big",        label: "Big",        desc: "Total 11-17",   payout: "2×",   color: "text-red-400",    border: "border-red-700",    bg: "bg-red-950/30" },
  { id: "any_triple", label: "Any Triple", desc: "All 3 same",    payout: "31×",  color: "text-yellow-400", border: "border-yellow-700", bg: "bg-yellow-950/30" },
  { id: "total_4",    label: "Total 4",    desc: "Sum = 4",       payout: "62×",  color: "text-purple-400", border: "border-purple-700", bg: "bg-purple-950/30" },
  { id: "total_5",    label: "Total 5",    desc: "Sum = 5",       payout: "31×",  color: "text-purple-400", border: "border-purple-700", bg: "bg-purple-950/30" },
  { id: "total_6",    label: "Total 6",    desc: "Sum = 6",       payout: "18×",  color: "text-purple-400", border: "border-purple-700", bg: "bg-purple-950/30" },
  { id: "total_7",    label: "Total 7",    desc: "Sum = 7",       payout: "12×",  color: "text-purple-400", border: "border-purple-700", bg: "bg-purple-950/30" },
  { id: "total_8",    label: "Total 8",    desc: "Sum = 8",       payout: "8×",   color: "text-purple-400", border: "border-purple-700", bg: "bg-purple-950/30" },
  { id: "total_10",   label: "Total 10",   desc: "Sum = 10",      payout: "7×",   color: "text-purple-400", border: "border-purple-700", bg: "bg-purple-950/30" },
  { id: "total_11",   label: "Total 11",   desc: "Sum = 11",      payout: "7×",   color: "text-purple-400", border: "border-purple-700", bg: "bg-purple-950/30" },
  { id: "total_14",   label: "Total 14",   desc: "Sum = 14",      payout: "12×",  color: "text-purple-400", border: "border-purple-700", bg: "bg-purple-950/30" },
  { id: "total_17",   label: "Total 17",   desc: "Sum = 17",      payout: "62×",  color: "text-purple-400", border: "border-purple-700", bg: "bg-purple-950/30" },
];

export default function SicBo() {
  const [bet, setBet] = useState(10);
  const [betType, setBetType] = useState("small");
  const [result, setResult] = useState<SicBoResult | null>(null);
  const [rolling, setRolling] = useState(false);

  const queryClient = useQueryClient();
  const { data: player } = useGetPlayer({ query: { queryKey: getGetPlayerQueryKey() } });

  const rollMutation = useMutation({
    mutationFn: async (data: { amount: number; betType: string }): Promise<SicBoResult> => {
      const r = await fetch("/api/games/sicbo/roll", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!r.ok) throw new Error(await r.text());
      return r.json();
    },
    onSuccess: (data) => {
      setTimeout(() => {
        setResult(data);
        setRolling(false);
        queryClient.invalidateQueries({ queryKey: getGetPlayerQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetHistoryQueryKey() });
      }, 1300);
    },
  });

  const handleRoll = () => {
    if (rolling) return;
    setResult(null);
    setRolling(true);
    rollMutation.mutate({ amount: bet, betType });
  };

  const won = result && result.winAmount > 0;
  const displayDice = result?.dice ?? [1, 1, 1];

  return (
    <div className="max-w-lg mx-auto px-4 py-6 space-y-5">
      <div className="text-center">
        <h1 className="text-3xl font-bold text-yellow-400 mb-1">Sic Bo</h1>
        <p className="text-sm text-gray-400">Ancient dice game — bet on the outcome of 3 dice</p>
      </div>

      {/* Dice area */}
      <div className="rounded-2xl border border-gray-700 p-6"
        style={{ background: "linear-gradient(135deg, hsl(40 60% 5%), hsl(228 40% 5%))" }}>
        <div className="flex justify-center gap-4 mb-5">
          {displayDice.map((v, i) => (
            <DieFace key={i} value={v} rolling={rolling} />
          ))}
        </div>

        <AnimatePresence mode="wait">
          {result && !rolling ? (
            <motion.div key="result" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
              className={`rounded-xl py-4 text-center border ${won ? "border-emerald-600/50 bg-emerald-950" : "border-red-800/50 bg-red-950/40"}`}
            >
              <div className="text-sm text-gray-400 mb-1">Total: {result.total}</div>
              {won ? (
                <>
                  <div className="text-2xl font-extrabold text-emerald-400">+${result.winAmount.toFixed(2)}</div>
                  <div className="text-sm text-emerald-600 mt-0.5">{result.multiplier}× — {result.outcome}</div>
                </>
              ) : (
                <>
                  <div className="text-2xl font-extrabold text-red-400">You Lose!</div>
                  <div className="text-sm text-gray-500 mt-0.5">{result.outcome}</div>
                </>
              )}
            </motion.div>
          ) : rolling ? (
            <motion.div key="rolling" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="rounded-xl py-3 text-center text-gray-500 text-sm"
            >Rolling…</motion.div>
          ) : (
            <div className="rounded-xl py-3 text-center text-gray-600 text-sm">
              Select your bet and roll the dice
            </div>
          )}
        </AnimatePresence>
      </div>

      {/* Bet type selection */}
      <div className="rounded-xl border border-gray-700 bg-gray-900 p-3">
        <div className="text-xs text-gray-500 uppercase tracking-widest mb-2">Bet Type</div>
        <div className="grid grid-cols-3 gap-1.5">
          {BET_TYPES.map((bt) => (
            <button key={bt.id} onClick={() => setBetType(bt.id)}
              className={`rounded-lg border p-2 text-left transition-all ${betType === bt.id ? `${bt.border} ${bt.bg}` : "border-gray-700 bg-gray-800/50 opacity-70 hover:opacity-100"}`}
            >
              <div className={`text-xs font-bold ${bt.color}`}>{bt.label}</div>
              <div className="text-xs text-gray-500">{bt.desc}</div>
              <div className={`text-xs font-bold mt-0.5 ${bt.color}`}>{bt.payout}</div>
            </button>
          ))}
        </div>
      </div>

      {/* Controls */}
      <div className="rounded-xl border border-gray-700 bg-gray-900 p-4 space-y-3">
        <div className="flex items-center gap-2">
          <input type="number" min={1} max={player?.balance ?? 500} value={bet}
            onChange={(e) => setBet(Math.max(1, Number(e.target.value)))}
            disabled={rolling}
            className="flex-1 bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-white text-sm focus:outline-none disabled:opacity-50"
          />
          <div className="flex gap-1">
            {[5, 10, 25, 50, 100].map((v) => (
              <button key={v} onClick={() => setBet(v)} disabled={rolling}
                className={`px-2 py-1 rounded text-xs border transition-colors disabled:opacity-40 ${bet === v ? "border-yellow-500 bg-yellow-900/40 text-yellow-400" : "border-gray-600 text-gray-400 hover:border-gray-500"}`}
              >${v}</button>
            ))}
            <button onClick={() => setBet(Math.floor(player?.balance ?? 1))}
              disabled={!player || (player?.balance ?? 0) < 1 || rolling}
              className="px-2 py-1 rounded text-xs border border-red-700 text-red-400 hover:bg-red-900/20 disabled:opacity-40 transition-colors font-bold"
            >🔥 Max</button>
          </div>
        </div>
        <button onClick={handleRoll}
          disabled={rolling || !player || bet > (player?.balance ?? 0)}
          className="w-full py-3 rounded-xl font-bold text-lg text-black disabled:opacity-50 transition-all"
          style={{ background: rolling ? "hsl(48 30% 30%)" : "hsl(48 100% 50%)" }}
        >
          {rolling ? "Rolling…" : "ROLL DICE"}
        </button>
      </div>
    </div>
  );
}
