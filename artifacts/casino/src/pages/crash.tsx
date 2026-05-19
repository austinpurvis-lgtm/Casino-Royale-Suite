import { useState, useEffect, useRef } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useGetPlayer, getGetPlayerQueryKey, getGetHistoryQueryKey } from "@workspace/api-client-react";
import { motion, AnimatePresence } from "framer-motion";

type CrashResult = {
  crashPoint: number; target: number; outcome: string;
  multiplier: number; winAmount: number; newBalance: number;
};

export default function Crash() {
  const [bet, setBet] = useState(10);
  const [target, setTarget] = useState(2.0);
  const [result, setResult] = useState<CrashResult | null>(null);
  const [animMult, setAnimMult] = useState(1.0);
  const [animState, setAnimState] = useState<"idle" | "running" | "done">("idle");
  const animRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const resultRef = useRef<CrashResult | null>(null);

  const queryClient = useQueryClient();
  const { data: player } = useGetPlayer({ query: { queryKey: getGetPlayerQueryKey() } });

  const rollMutation = useMutation({
    mutationFn: async (data: { amount: number; target: number }): Promise<CrashResult> => {
      const r = await fetch("/api/games/crash/roll", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!r.ok) throw new Error(await r.text());
      return r.json();
    },
    onSuccess: (data) => {
      resultRef.current = data;
      queryClient.invalidateQueries({ queryKey: getGetPlayerQueryKey() });
      queryClient.invalidateQueries({ queryKey: getGetHistoryQueryKey() });
    },
  });

  const handleLaunch = () => {
    if (animState === "running") return;
    setResult(null);
    setAnimMult(1.0);
    resultRef.current = null;
    setAnimState("running");
    rollMutation.mutate({ amount: bet, target });

    let cur = 1.0;
    const stop = Math.min(target + 0.5, 1000);
    animRef.current = setInterval(() => {
      cur = Math.min(cur + cur * 0.04, stop);
      setAnimMult(parseFloat(cur.toFixed(2)));

      if (resultRef.current && cur >= Math.min(resultRef.current.crashPoint, resultRef.current.target)) {
        clearInterval(animRef.current!);
        setAnimMult(resultRef.current.crashPoint >= resultRef.current.target
          ? resultRef.current.target : resultRef.current.crashPoint);
        setResult(resultRef.current);
        setAnimState("done");
      }
    }, 60);
  };

  useEffect(() => () => { if (animRef.current) clearInterval(animRef.current); }, []);

  const won = result && result.winAmount > 0;
  const crashed = result && !won;

  const multColor = animState === "running"
    ? animMult < 1.5 ? "#ef4444" : animMult < 2.5 ? "#f97316" : "#10b981"
    : won ? "#10b981" : crashed ? "#ef4444" : "#9ca3af";

  return (
    <div className="max-w-lg mx-auto px-4 py-6 space-y-5">
      <div className="text-center">
        <h1 className="text-3xl font-bold text-orange-400 mb-1">Crash</h1>
        <p className="text-sm text-gray-400">Set your target multiplier — cash out before it crashes!</p>
      </div>

      {/* Multiplier display */}
      <div className="rounded-2xl border border-gray-700 p-6 text-center relative overflow-hidden"
        style={{ background: "hsl(228 40% 5%)", minHeight: 200 }}>

        {/* Grid lines */}
        <svg className="absolute inset-0 w-full h-full opacity-10" style={{ pointerEvents: "none" }}>
          {[...Array(5)].map((_, i) => (
            <line key={i} x1="0" y1={`${(i + 1) * 20}%`} x2="100%" y2={`${(i + 1) * 20}%`}
              stroke="#10b981" strokeWidth="0.5" strokeDasharray="4 4" />
          ))}
        </svg>

        {/* Rocket */}
        <motion.div
          animate={animState === "running"
            ? { y: [0, -8, 0], rotate: [-2, 2, -2] }
            : { y: 0, rotate: 0 }}
          transition={{ repeat: Infinity, duration: 0.5 }}
          className="text-5xl mb-4"
        >
          {crashed ? "💥" : "🚀"}
        </motion.div>

        {/* Multiplier */}
        <AnimatePresence mode="wait">
          <motion.div
            key={animMult.toFixed(2)}
            className="text-6xl font-black tabular-nums"
            style={{ color: multColor, textShadow: `0 0 30px ${multColor}66` }}
          >
            {animMult.toFixed(2)}×
          </motion.div>
        </AnimatePresence>

        {/* Status */}
        <div className="mt-3 text-sm font-medium h-6">
          {animState === "running" && (
            <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-gray-400">
              Climbing…
            </motion.span>
          )}
          {animState === "done" && result && (
            <AnimatePresence>
              <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
                {won ? (
                  <span className="text-emerald-400 font-bold">
                    Cashed out at {result.target}× — +${result.winAmount.toFixed(2)}!
                  </span>
                ) : (
                  <span className="text-red-400 font-bold">
                    Crashed at {result.crashPoint.toFixed(2)}× — You Lose! -${bet.toFixed(2)}
                  </span>
                )}
              </motion.div>
            </AnimatePresence>
          )}
        </div>
      </div>

      {/* Controls */}
      <div className="rounded-xl border border-gray-700 bg-gray-900 p-4 space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-xs text-gray-400 uppercase tracking-wider mb-2 block">Bet Amount</label>
            <input type="number" min={1} max={player?.balance ?? 500} value={bet}
              onChange={(e) => setBet(Math.max(1, Number(e.target.value)))}
              disabled={animState === "running"}
              className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-orange-500 disabled:opacity-50"
            />
          </div>
          <div>
            <label className="text-xs text-gray-400 uppercase tracking-wider mb-2 block">
              Target (auto cash-out)
            </label>
            <input type="number" min={1.01} max={100} step={0.1} value={target}
              onChange={(e) => setTarget(Math.max(1.01, parseFloat(e.target.value) || 1.01))}
              disabled={animState === "running"}
              className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-orange-500 disabled:opacity-50"
            />
          </div>
        </div>

        <div className="flex gap-2">
          {[1.5, 2, 3, 5, 10].map((v) => (
            <button key={v} onClick={() => setTarget(v)} disabled={animState === "running"}
              className={`flex-1 py-1 rounded text-xs border transition-colors disabled:opacity-40 ${target === v ? "border-orange-500 bg-orange-900/40 text-orange-400" : "border-gray-600 text-gray-400 hover:border-gray-500"}`}
            >{v}×</button>
          ))}
        </div>

        <div className="flex gap-2">
          {[5, 10, 25, 50, 100].map((v) => (
            <button key={v} onClick={() => setBet(v)} disabled={animState === "running"}
              className={`flex-1 py-1 rounded text-xs border transition-colors disabled:opacity-40 ${bet === v ? "border-orange-500 bg-orange-900/40 text-orange-400" : "border-gray-600 text-gray-400 hover:border-gray-500"}`}
            >${v}</button>
          ))}
          <button onClick={() => setBet(Math.floor(player?.balance ?? 1))}
            disabled={!player || (player?.balance ?? 0) < 1 || animState === "running"}
            className="flex-1 py-1 rounded text-xs border border-red-700 text-red-400 hover:bg-red-900/20 disabled:opacity-40 transition-colors font-bold"
          >🔥 Max</button>
        </div>

        <button onClick={handleLaunch}
          disabled={animState === "running" || !player || bet > (player?.balance ?? 0)}
          className="w-full py-3 rounded-xl font-bold text-lg text-white disabled:opacity-50 transition-all"
          style={{ background: animState === "running" ? "hsl(228 30% 20%)" : "hsl(24 90% 50%)" }}
        >
          {animState === "running" ? "🚀 Flying…" : "🚀 LAUNCH"}
        </button>
      </div>
    </div>
  );
}
