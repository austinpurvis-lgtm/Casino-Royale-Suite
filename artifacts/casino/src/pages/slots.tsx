import { useState, useEffect, useRef, useMemo } from "react";
import { useSpinSlots, useGetPlayer, getGetPlayerQueryKey, getGetHistoryQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";

const ALL_SYMS = ["7", "BAR", "Cherry", "Lemon", "Orange", "Grape"];
const EMOJI: Record<string, string> = {
  "7": "7️⃣", "BAR": "🅱️", "Cherry": "🍒", "Lemon": "🍋", "Orange": "🍊", "Grape": "🍇",
};
const GLOW: Record<string, string> = {
  "7": "#ef4444", "BAR": "#10b981", "Cherry": "#f43f5e", "Lemon": "#eab308", "Orange": "#f97316", "Grape": "#a855f7",
};
const rand = () => ALL_SYMS[Math.floor(Math.random() * ALL_SYMS.length)];

const CELL = 90;   // px per symbol cell
const PRE  = 22;   // symbols above final (the "spin" distance)

// Build a reel strip: PRE random symbols, then [above, FINAL, below]
function buildStrip(finalSym: string): string[] {
  return [...Array.from({ length: PRE }, rand), rand(), finalSym, rand()];
}

// ─── Single spinning reel ────────────────────────────────────────────────────
function Reel({
  finalSymbol,
  spinning,
  animDuration,    // ms for the CSS transition
  onDone,
}: {
  finalSymbol: string;
  spinning: boolean;
  animDuration: number;
  onDone: () => void;
}) {
  const stripRef = useRef<HTMLDivElement>(null);
  const doneRef  = useRef(onDone);
  doneRef.current = onDone;

  // Kick off animation whenever a new spin starts
  useEffect(() => {
    if (!spinning || !stripRef.current) return;

    const el = stripRef.current;
    // ① Reset to top (no transition)
    el.style.transition = "none";
    el.style.transform  = "translateY(0px)";

    // ② Force a reflow so the browser sees the reset
    el.getBoundingClientRect();

    // ③ Animate to the position where strip[PRE+1] (= finalSymbol) is centred
    const targetY = -(PRE * CELL);
    el.style.transition = `transform ${animDuration}ms cubic-bezier(0.12, 0, 0.18, 1)`;
    el.style.transform  = `translateY(${targetY}px)`;

    const t = setTimeout(() => doneRef.current(), animDuration);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spinning]);   // re-run only when a new spin starts

  // Memoize the strip so positions 0-PRE don't re-randomise on every render.
  // When finalSymbol changes (API returned mid-spin), the strip is rebuilt with
  // the correct symbol at position PRE+1 while positions 0-PRE stay stable.
  const strip = useMemo(() => buildStrip(finalSymbol), [finalSymbol]);

  return (
    <div
      style={{
        height: CELL * 3,
        overflow: "hidden",
        borderRadius: 12,
        position: "relative",
        background: "hsl(228 80% 4%)",
        border: "1px solid hsl(228 40% 12%)",
      }}
    >
      {/* Top shadow */}
      <div style={{
        position: "absolute", inset: 0, top: 0, height: CELL * 0.9,
        background: "linear-gradient(to bottom, hsl(228 80% 2% / 0.95), transparent)",
        zIndex: 2, pointerEvents: "none",
      }} />
      {/* Bottom shadow */}
      <div style={{
        position: "absolute", inset: 0, top: "auto", height: CELL * 0.9,
        background: "linear-gradient(to top, hsl(228 80% 2% / 0.95), transparent)",
        zIndex: 2, pointerEvents: "none",
      }} />
      {/* Payline highlight */}
      <div style={{
        position: "absolute", top: CELL, height: CELL, left: 0, right: 0,
        border: "1px solid hsl(160 60% 40% / 0.35)",
        background: "hsl(160 60% 40% / 0.04)",
        zIndex: 1, pointerEvents: "none",
      }} />

      {/* Symbol strip */}
      <div ref={stripRef} style={{ willChange: "transform" }}>
        {strip.map((sym, i) => (
          <div
            key={i}
            style={{
              height: CELL,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 42,
              userSelect: "none",
            }}
          >
            {EMOJI[sym] ?? sym}
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Slots page ───────────────────────────────────────────────────────────────
export default function Slots() {
  const [bet, setBet] = useState(10);
  const [spinning, setSpinning] = useState(false);
  const [spinId, setSpinId] = useState(0); // increments only at spin start, not end
  const [result, setResult] = useState<{
    reels: string[][];
    payline: string[];
    outcome: string;
    winAmount: number;
    newBalance: number;
  } | null>(null);

  // Track which reels have finished their animation
  const [stoppedCount, setStoppedCount] = useState(0);
  const resultRef = useRef<typeof result>(null);

  const queryClient = useQueryClient();
  const { data: player } = useGetPlayer({ query: { queryKey: getGetPlayerQueryKey() } });

  const spinMutation = useSpinSlots({
    mutation: {
      onSuccess: (data) => {
        resultRef.current = data as typeof result;
      },
      onError: () => {
        setSpinning(false);
        setStoppedCount(0);
      },
    },
  });

  // When all 3 reels have stopped, reveal result
  useEffect(() => {
    if (stoppedCount === 3 && resultRef.current) {
      setResult(resultRef.current);
      setSpinning(false);
      setStoppedCount(0);
      queryClient.invalidateQueries({ queryKey: getGetPlayerQueryKey() });
      queryClient.invalidateQueries({ queryKey: getGetHistoryQueryKey() });
    }
  }, [stoppedCount, queryClient]);

  const handleSpin = () => {
    if (spinning) return;
    setSpinId((id) => id + 1); // new key → remount reels, but only on spin START
    setSpinning(true);
    setResult(null);
    setStoppedCount(0);
    resultRef.current = null;
    spinMutation.mutate({ data: { amount: bet } });
  };

  // The payline symbols (middle row of each reel) from the result
  const finalSymbols = result?.payline ?? (resultRef.current?.payline ?? ["Cherry", "Cherry", "Cherry"]);
  // Each reel's final middle symbol
  const reel0Final = finalSymbols[0] ?? "Cherry";
  const reel1Final = finalSymbols[1] ?? "Cherry";
  const reel2Final = finalSymbols[2] ?? "Cherry";

  // Staggered stop times (ms)
  const DURATIONS = [1100, 1600, 2100];

  const won = result && result.winAmount > 0;

  return (
    <div className="max-w-lg mx-auto space-y-6 px-4 py-6">
      <div className="text-center">
        <h1 className="text-3xl font-bold mb-1 text-emerald-400">Slot Machine</h1>
        <p className="text-sm text-gray-400">Match symbols on the centre payline</p>
      </div>

      {/* Machine body */}
      <div
        className="rounded-2xl border border-gray-700 p-5"
        style={{ background: "hsl(228 40% 6%)" }}
      >
        {/* Reels */}
        <div className="grid grid-cols-3 gap-3 mb-4">
          <Reel
            key={`r0-${spinId}`}
            finalSymbol={reel0Final}
            spinning={spinning}
            animDuration={DURATIONS[0]}
            onDone={() => setStoppedCount((c) => c + 1)}
          />
          <Reel
            key={`r1-${spinId}`}
            finalSymbol={reel1Final}
            spinning={spinning}
            animDuration={DURATIONS[1]}
            onDone={() => setStoppedCount((c) => c + 1)}
          />
          <Reel
            key={`r2-${spinId}`}
            finalSymbol={reel2Final}
            spinning={spinning}
            animDuration={DURATIONS[2]}
            onDone={() => setStoppedCount((c) => c + 1)}
          />
        </div>

        {/* Payline label */}
        <div className="flex items-center justify-center gap-2 text-xs text-gray-500 mb-3">
          <div className="h-px w-14 bg-emerald-800" />
          <span className="text-emerald-600 font-semibold tracking-widest uppercase">Payline</span>
          <div className="h-px w-14 bg-emerald-800" />
        </div>

        {/* Result banner */}
        <AnimatePresence mode="wait">
          {result ? (
            <motion.div
              key="result"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className={`rounded-xl py-3 px-4 text-center border ${
                won
                  ? "bg-emerald-950 border-emerald-600/40"
                  : "bg-gray-900 border-gray-700"
              }`}
            >
              <div className="text-lg font-bold mb-0.5" style={{ color: won ? GLOW[reel1Final] ?? "#10b981" : "#6b7280" }}>
                {result.outcome}
              </div>
              {won && (
                <div className="text-2xl font-extrabold text-emerald-400">
                  +${result.winAmount.toFixed(2)}
                </div>
              )}
            </motion.div>
          ) : spinning ? (
            <motion.div
              key="spinning"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="rounded-xl py-3 text-center text-gray-500 text-sm"
            >
              Spinning…
            </motion.div>
          ) : (
            <div className="rounded-xl py-3 text-center text-gray-600 text-sm">
              Place your bet and spin
            </div>
          )}
        </AnimatePresence>
      </div>

      {/* Controls */}
      <div className="rounded-xl border border-gray-700 bg-gray-900 p-4 space-y-4">
        <div>
          <label className="text-xs text-gray-400 uppercase tracking-wider mb-2 block">Bet Amount</label>
          <div className="flex items-center gap-3">
            <input
              type="number"
              min={1}
              max={player?.balance ?? 500}
              value={bet}
              onChange={(e) => setBet(Math.max(1, Number(e.target.value)))}
              className="flex-1 bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-emerald-500"
            />
            <div className="flex gap-1">
              {[5, 10, 25, 50, 100].map((v) => (
                <button
                  key={v}
                  onClick={() => setBet(v)}
                  className={`px-2 py-1 rounded text-xs border transition-colors ${
                    bet === v
                      ? "border-emerald-500 bg-emerald-900/40 text-emerald-400"
                      : "border-gray-600 text-gray-400 hover:border-gray-500"
                  }`}
                >
                  ${v}
                </button>
              ))}
              <button
                onClick={() => setBet(Math.floor(player?.balance ?? 1))}
                disabled={!player || (player?.balance ?? 0) < 1}
                className="px-2 py-1 rounded text-xs border border-red-700 text-red-400 hover:bg-red-900/30 disabled:opacity-40 transition-colors font-bold"
              >
                🔥 Max
              </button>
            </div>
          </div>
        </div>

        <button
          onClick={handleSpin}
          disabled={spinning || !player || bet > (player?.balance ?? 0)}
          className="w-full py-3 rounded-xl font-bold text-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed text-white"
          style={{
            background: spinning
              ? "hsl(228 30% 20%)"
              : "hsl(160 60% 36%)",
          }}
        >
          {spinning ? "Spinning…" : "SPIN"}
        </button>
      </div>
    </div>
  );
}
