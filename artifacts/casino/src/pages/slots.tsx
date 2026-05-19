import { useState, useEffect, useRef, useMemo } from "react";
import { useSpinSlots, useGetPlayer, getGetPlayerQueryKey, getGetHistoryQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";

const ALL_SYMS = ["7", "BAR", "Cherry", "Lemon", "Orange", "Grape"];

const GLOW: Record<string, string> = {
  "7":      "#ef4444",
  "BAR":    "#10b981",
  "Cherry": "#f43f5e",
  "Lemon":  "#eab308",
  "Orange": "#f97316",
  "Grape":  "#a855f7",
};

const rand = () => ALL_SYMS[Math.floor(Math.random() * ALL_SYMS.length)];

// ─── SVG Symbol Components ────────────────────────────────────────────────────
function SymSeven() {
  return (
    <svg viewBox="0 0 80 80" width="58" height="58">
      <defs>
        <linearGradient id="sg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fde68a" />
          <stop offset="100%" stopColor="#ef4444" />
        </linearGradient>
      </defs>
      <text x="50%" y="66" textAnchor="middle" fill="url(#sg)"
        fontSize="66" fontFamily="'Arial Black', sans-serif" fontWeight="900"
        style={{ filter: "drop-shadow(0 0 6px #ef4444aa)" }}>7</text>
    </svg>
  );
}

function SymBar() {
  return (
    <svg viewBox="0 0 80 80" width="58" height="58">
      <defs>
        <linearGradient id="bg2" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#fde68a" />
          <stop offset="100%" stopColor="#b45309" />
        </linearGradient>
      </defs>
      <rect x="6" y="22" width="68" height="36" rx="6" fill="#1a1a1a" stroke="url(#bg2)" strokeWidth="2.5" />
      <text x="50%" y="48" textAnchor="middle" fill="url(#bg2)"
        fontSize="24" fontFamily="'Arial Black', sans-serif" fontWeight="900"
        letterSpacing="2">BAR</text>
    </svg>
  );
}

function SymCherry() {
  return (
    <svg viewBox="0 0 80 80" width="58" height="58">
      <defs>
        <radialGradient id="cg1" cx="35%" cy="30%">
          <stop offset="0%" stopColor="#fca5a5" />
          <stop offset="100%" stopColor="#b91c1c" />
        </radialGradient>
        <radialGradient id="cg2" cx="35%" cy="30%">
          <stop offset="0%" stopColor="#fca5a5" />
          <stop offset="100%" stopColor="#dc2626" />
        </radialGradient>
      </defs>
      {/* stems */}
      <path d="M40 50 Q35 30 22 22" stroke="#15803d" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <path d="M40 50 Q45 30 58 22" stroke="#15803d" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      {/* leaf */}
      <ellipse cx="40" cy="36" rx="8" ry="5" fill="#16a34a" transform="rotate(-15 40 36)" />
      {/* cherries */}
      <circle cx="20" cy="62" r="12" fill="url(#cg1)" stroke="#991b1b" strokeWidth="1" />
      <circle cx="60" cy="62" r="12" fill="url(#cg2)" stroke="#991b1b" strokeWidth="1" />
      {/* highlights */}
      <circle cx="16" cy="57" r="3" fill="white" opacity="0.35" />
      <circle cx="56" cy="57" r="3" fill="white" opacity="0.35" />
    </svg>
  );
}

function SymLemon() {
  return (
    <svg viewBox="0 0 80 80" width="58" height="58">
      <defs>
        <radialGradient id="lg" cx="35%" cy="30%">
          <stop offset="0%" stopColor="#fef08a" />
          <stop offset="100%" stopColor="#ca8a04" />
        </radialGradient>
      </defs>
      <ellipse cx="40" cy="40" rx="26" ry="22" fill="url(#lg)" stroke="#a16207" strokeWidth="1.5" />
      {/* nib left */}
      <ellipse cx="14" cy="40" rx="6" ry="4" fill="url(#lg)" stroke="#a16207" strokeWidth="1" />
      {/* nib right */}
      <ellipse cx="66" cy="40" rx="6" ry="4" fill="url(#lg)" stroke="#a16207" strokeWidth="1" />
      {/* highlight */}
      <ellipse cx="32" cy="32" rx="8" ry="5" fill="white" opacity="0.2" />
      {/* leaf */}
      <ellipse cx="40" cy="16" rx="7" ry="4" fill="#16a34a" transform="rotate(-30 40 16)" />
    </svg>
  );
}

function SymOrange() {
  return (
    <svg viewBox="0 0 80 80" width="58" height="58">
      <defs>
        <radialGradient id="og" cx="35%" cy="30%">
          <stop offset="0%" stopColor="#fed7aa" />
          <stop offset="100%" stopColor="#c2410c" />
        </radialGradient>
      </defs>
      <circle cx="40" cy="44" r="28" fill="url(#og)" stroke="#9a3412" strokeWidth="1.5" />
      {/* segments hint */}
      <line x1="40" y1="16" x2="40" y2="72" stroke="#9a3412" strokeWidth="0.8" opacity="0.3" />
      <line x1="12" y1="44" x2="68" y2="44" stroke="#9a3412" strokeWidth="0.8" opacity="0.3" />
      {/* highlight */}
      <ellipse cx="30" cy="32" rx="9" ry="6" fill="white" opacity="0.22" />
      {/* leaf + stem */}
      <rect x="38" y="10" width="4" height="10" rx="2" fill="#92400e" />
      <ellipse cx="48" cy="12" rx="9" ry="5" fill="#15803d" transform="rotate(20 48 12)" />
    </svg>
  );
}

function SymGrape() {
  return (
    <svg viewBox="0 0 80 80" width="58" height="58">
      <defs>
        <radialGradient id="gg1" cx="35%" cy="30%">
          <stop offset="0%" stopColor="#e9d5ff" />
          <stop offset="100%" stopColor="#7c3aed" />
        </radialGradient>
      </defs>
      {/* stem */}
      <path d="M40 10 Q48 18 52 20" stroke="#15803d" strokeWidth="2" fill="none" strokeLinecap="round" />
      {/* leaf */}
      <ellipse cx="50" cy="16" rx="8" ry="5" fill="#16a34a" transform="rotate(20 50 16)" />
      {/* top row */}
      <circle cx="28" cy="30" r="10" fill="url(#gg1)" stroke="#5b21b6" strokeWidth="1" />
      <circle cx="40" cy="26" r="10" fill="url(#gg1)" stroke="#5b21b6" strokeWidth="1" />
      <circle cx="52" cy="30" r="10" fill="url(#gg1)" stroke="#5b21b6" strokeWidth="1" />
      {/* mid row */}
      <circle cx="22" cy="46" r="10" fill="url(#gg1)" stroke="#5b21b6" strokeWidth="1" />
      <circle cx="34" cy="44" r="10" fill="url(#gg1)" stroke="#5b21b6" strokeWidth="1" />
      <circle cx="46" cy="44" r="10" fill="url(#gg1)" stroke="#5b21b6" strokeWidth="1" />
      <circle cx="58" cy="46" r="10" fill="url(#gg1)" stroke="#5b21b6" strokeWidth="1" />
      {/* bottom */}
      <circle cx="34" cy="60" r="10" fill="url(#gg1)" stroke="#5b21b6" strokeWidth="1" />
      <circle cx="46" cy="60" r="10" fill="url(#gg1)" stroke="#5b21b6" strokeWidth="1" />
      <circle cx="40" cy="72" r="10" fill="url(#gg1)" stroke="#5b21b6" strokeWidth="1" />
      {/* highlights */}
      <circle cx="36" cy="22" r="3" fill="white" opacity="0.3" />
      <circle cx="24" cy="42" r="3" fill="white" opacity="0.3" />
    </svg>
  );
}

const SYMBOL_COMPONENT: Record<string, () => JSX.Element> = {
  "7":      SymSeven,
  "BAR":    SymBar,
  "Cherry": SymCherry,
  "Lemon":  SymLemon,
  "Orange": SymOrange,
  "Grape":  SymGrape,
};

function SlotSymbol({ sym }: { sym: string }) {
  const Comp = SYMBOL_COMPONENT[sym];
  return Comp ? <Comp /> : <span style={{ fontSize: 38 }}>{sym}</span>;
}

// ─── Reel strip ───────────────────────────────────────────────────────────────
const CELL = 94;
const PRE  = 22;

function buildStrip(finalSym: string): string[] {
  return [...Array.from({ length: PRE }, rand), rand(), finalSym, rand()];
}

function Reel({
  finalSymbol, spinning, animDuration, onDone,
}: {
  finalSymbol: string;
  spinning: boolean;
  animDuration: number;
  onDone: () => void;
}) {
  const stripRef = useRef<HTMLDivElement>(null);
  const doneRef  = useRef(onDone);
  doneRef.current = onDone;

  useEffect(() => {
    if (!spinning || !stripRef.current) return;
    const el = stripRef.current;
    el.style.transition = "none";
    el.style.transform  = "translateY(0px)";
    el.getBoundingClientRect();
    const targetY = -(PRE * CELL);
    el.style.transition = `transform ${animDuration}ms cubic-bezier(0.12, 0, 0.18, 1)`;
    el.style.transform  = `translateY(${targetY}px)`;
    const t = setTimeout(() => doneRef.current(), animDuration);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spinning]);

  const strip = useMemo(() => buildStrip(finalSymbol), [finalSymbol]);

  return (
    <div style={{
      height: CELL * 3,
      overflow: "hidden",
      borderRadius: 12,
      position: "relative",
      background: "hsl(228 80% 4%)",
      border: "1px solid hsl(228 40% 12%)",
    }}>
      <div style={{
        position: "absolute", inset: 0, top: 0, height: CELL * 0.9,
        background: "linear-gradient(to bottom, hsl(228 80% 2% / 0.95), transparent)",
        zIndex: 2, pointerEvents: "none",
      }} />
      <div style={{
        position: "absolute", inset: 0, top: "auto", height: CELL * 0.9,
        background: "linear-gradient(to top, hsl(228 80% 2% / 0.95), transparent)",
        zIndex: 2, pointerEvents: "none",
      }} />
      <div style={{
        position: "absolute", top: CELL, height: CELL, left: 0, right: 0,
        border: "1px solid hsl(160 60% 40% / 0.35)",
        background: "hsl(160 60% 40% / 0.04)",
        zIndex: 1, pointerEvents: "none",
      }} />
      <div ref={stripRef} style={{ willChange: "transform" }}>
        {strip.map((sym, i) => (
          <div key={i} style={{
            height: CELL,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            userSelect: "none",
          }}>
            <SlotSymbol sym={sym} />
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
  const [spinId, setSpinId] = useState(0);
  const [result, setResult] = useState<{
    reels: string[][];
    payline: string[];
    outcome: string;
    winAmount: number;
    newBalance: number;
  } | null>(null);

  const [stoppedCount, setStoppedCount] = useState(0);
  const resultRef = useRef<typeof result>(null);
  const betAtSpinRef = useRef(bet);

  const queryClient = useQueryClient();
  const { data: player } = useGetPlayer({ query: { queryKey: getGetPlayerQueryKey() } });

  const spinMutation = useSpinSlots({
    mutation: {
      onSuccess: (data) => { resultRef.current = data as typeof result; },
      onError: () => { setSpinning(false); setStoppedCount(0); },
    },
  });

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
    betAtSpinRef.current = bet;
    setSpinId((id) => id + 1);
    setSpinning(true);
    setResult(null);
    setStoppedCount(0);
    resultRef.current = null;
    spinMutation.mutate({ data: { amount: bet } });
  };

  const finalSymbols = result?.payline ?? (resultRef.current?.payline ?? ["Cherry", "Cherry", "Cherry"]);
  const reel0Final = finalSymbols[0] ?? "Cherry";
  const reel1Final = finalSymbols[1] ?? "Cherry";
  const reel2Final = finalSymbols[2] ?? "Cherry";

  const DURATIONS = [1100, 1600, 2100];
  const won = result && result.winAmount > 0;

  return (
    <div className="max-w-lg mx-auto space-y-6 px-4 py-6">
      <div className="text-center">
        <h1 className="text-3xl font-bold mb-1 text-emerald-400">Slot Machine</h1>
        <p className="text-sm text-gray-400">Match symbols on the centre payline</p>
      </div>

      <div className="rounded-2xl border border-gray-700 p-5" style={{ background: "hsl(228 40% 6%)" }}>
        <div className="grid grid-cols-3 gap-3 mb-4">
          <Reel key={`r0-${spinId}`} finalSymbol={reel0Final} spinning={spinning} animDuration={DURATIONS[0]} onDone={() => setStoppedCount((c) => c + 1)} />
          <Reel key={`r1-${spinId}`} finalSymbol={reel1Final} spinning={spinning} animDuration={DURATIONS[1]} onDone={() => setStoppedCount((c) => c + 1)} />
          <Reel key={`r2-${spinId}`} finalSymbol={reel2Final} spinning={spinning} animDuration={DURATIONS[2]} onDone={() => setStoppedCount((c) => c + 1)} />
        </div>

        <div className="flex items-center justify-center gap-2 text-xs text-gray-500 mb-3">
          <div className="h-px w-14 bg-emerald-800" />
          <span className="text-emerald-600 font-semibold tracking-widest uppercase">Payline</span>
          <div className="h-px w-14 bg-emerald-800" />
        </div>

        <AnimatePresence mode="wait">
          {result ? (
            won ? (
              <motion.div
                key="win"
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                className="rounded-xl py-4 px-4 text-center border border-emerald-600/50 bg-emerald-950"
              >
                <div className="text-sm font-semibold text-emerald-500 uppercase tracking-widest mb-1">{result.outcome}</div>
                <div className="text-3xl font-extrabold text-emerald-400" style={{ textShadow: `0 0 18px ${GLOW[reel1Final] ?? "#10b981"}` }}>
                  +${result.winAmount.toFixed(2)}
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="lose"
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                className="rounded-xl py-4 px-4 text-center border border-red-800/50 bg-red-950/40"
              >
                <div className="text-2xl font-extrabold text-red-400 mb-1">You Lose!</div>
                <div className="text-base text-red-500">-${betAtSpinRef.current.toFixed(2)}</div>
                <div className="text-xs text-gray-500 mt-1">Better luck next spin</div>
              </motion.div>
            )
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
            <div className="flex gap-1 flex-wrap">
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
          style={{ background: spinning ? "hsl(228 30% 20%)" : "hsl(160 60% 36%)" }}
        >
          {spinning ? "Spinning…" : "SPIN"}
        </button>
      </div>
    </div>
  );
}
