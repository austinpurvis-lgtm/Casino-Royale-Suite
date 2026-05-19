import { useState, useEffect, useRef, useMemo } from "react";
import { useSpinSlots, useGetPlayer, getGetPlayerQueryKey, getGetHistoryQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";

const ALL_SYMS = ["7", "BAR", "Cherry", "Lemon", "Orange", "Grape"];

const rand = () => ALL_SYMS[Math.floor(Math.random() * ALL_SYMS.length)];

// ─── Realistic SVG Symbols ─────────────────────────────────────────────────
function SymSeven() {
  return (
    <svg viewBox="0 0 80 80" width="58" height="58">
      <defs>
        <linearGradient id="s7g" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#991b1b" />
          <stop offset="40%" stopColor="#b91c1c" />
          <stop offset="60%" stopColor="#7f1d1d" />
          <stop offset="100%" stopColor="#450a0a" />
        </linearGradient>
        <filter id="s7s"><feDropShadow dx="0" dy="2" stdDeviation="2" floodColor="#000" floodOpacity="0.5"/></filter>
        <filter id="s7b"><feDropShadow dx="0" dy="0" stdDeviation="1.5" floodColor="#fca5a5" floodOpacity="0.4"/></filter>
      </defs>
      <text x="50%" y="65" textAnchor="middle" fill="url(#s7g)"
        fontSize="64" fontFamily="'Arial Black',sans-serif" fontWeight="900"
        filter="url(#s7s)">7</text>
      <text x="50%" y="65" textAnchor="middle" fill="#dc2626"
        fontSize="64" fontFamily="'Arial Black',sans-serif" fontWeight="900"
        opacity="0.25" filter="url(#s7b)">7</text>
    </svg>
  );
}

function SymBar() {
  return (
    <svg viewBox="0 0 80 80" width="58" height="58">
      <defs>
        <linearGradient id="brg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#1c1917" />
          <stop offset="50%" stopColor="#44403c" />
          <stop offset="100%" stopColor="#0c0a09" />
        </linearGradient>
        <linearGradient id="brg2" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ca8a04" />
          <stop offset="50%" stopColor="#a16207" />
          <stop offset="100%" stopColor="#713f12" />
        </linearGradient>
        <filter id="brs"><feDropShadow dx="0" dy="1.5" stdDeviation="1.5" floodColor="#000" floodOpacity="0.6"/></filter>
      </defs>
      <rect x="6" y="20" width="68" height="40" rx="5" fill="url(#brg)" stroke="url(#brg2)" strokeWidth="2" filter="url(#brs)" />
      <rect x="10" y="24" width="60" height="32" rx="3" fill="#1c1917" opacity="0.3" />
      <text x="50%" y="47" textAnchor="middle" fill="#d4d4d4"
        fontSize="20" fontFamily="'Arial Black',sans-serif" fontWeight="900"
        letterSpacing="2.5" filter="url(#brs)">BAR</text>
      <text x="50%" y="47" textAnchor="middle" fill="#fef08a"
        fontSize="20" fontFamily="'Arial Black',sans-serif" fontWeight="900"
        letterSpacing="2.5" opacity="0.15">BAR</text>
    </svg>
  );
}

function SymCherry() {
  return (
    <svg viewBox="0 0 80 80" width="58" height="58">
      <defs>
        <radialGradient id="ch1" cx="30%" cy="25%" r="70%">
          <stop offset="0%" stopColor="#7f1d1d" />
          <stop offset="60%" stopColor="#450a0a" />
          <stop offset="100%" stopColor="#1a0505" />
        </radialGradient>
        <radialGradient id="ch2" cx="30%" cy="25%" r="70%">
          <stop offset="0%" stopColor="#991b1b" />
          <stop offset="60%" stopColor="#5a1818" />
          <stop offset="100%" stopColor="#220505" />
        </radialGradient>
        <filter id="chs"><feDropShadow dx="0" dy="1.5" stdDeviation="2" floodColor="#000" floodOpacity="0.5"/></filter>
      </defs>
      <path d="M40 48 Q35 28 22 20" stroke="#1a3a1a" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      <path d="M40 48 Q45 28 58 20" stroke="#1a3a1a" strokeWidth="2.2" fill="none" strokeLinecap="round" />
      <ellipse cx="40" cy="34" rx="7" ry="4" fill="#1e3a1e" transform="rotate(-15 40 34)" filter="url(#chs)" />
      <circle cx="20" cy="58" r="12" fill="url(#ch1)" filter="url(#chs)" />
      <circle cx="60" cy="58" r="12" fill="url(#ch2)" filter="url(#chs)" />
      <circle cx="15" cy="53" r="2.5" fill="white" opacity="0.12" />
      <circle cx="55" cy="53" r="2.5" fill="white" opacity="0.12" />
    </svg>
  );
}

function SymLemon() {
  return (
    <svg viewBox="0 0 80 80" width="58" height="58">
      <defs>
        <radialGradient id="le1" cx="30%" cy="25%" r="70%">
          <stop offset="0%" stopColor="#a16207" />
          <stop offset="60%" stopColor="#713f12" />
          <stop offset="100%" stopColor="#451a03" />
        </radialGradient>
        <filter id="les"><feDropShadow dx="0" dy="1.5" stdDeviation="2" floodColor="#000" floodOpacity="0.5"/></filter>
      </defs>
      <ellipse cx="40" cy="42" rx="26" ry="21" fill="url(#le1)" filter="url(#les)" />
      <ellipse cx="14" cy="42" rx="5" ry="3.5" fill="#5a3a08" />
      <ellipse cx="66" cy="42" rx="5" ry="3.5" fill="#5a3a08" />
      <ellipse cx="32" cy="30" rx="6" ry="3.5" fill="white" opacity="0.08" />
      <ellipse cx="40" cy="16" rx="7" ry="4" fill="#1e3a1e" transform="rotate(-30 40 16)" />
      <path d="M40 10 Q45 14 47 16" stroke="#1e3a1e" strokeWidth="1.5" fill="none" />
    </svg>
  );
}

function SymOrange() {
  return (
    <svg viewBox="0 0 80 80" width="58" height="58">
      <defs>
        <radialGradient id="or1" cx="30%" cy="25%" r="75%">
          <stop offset="0%" stopColor="#9a3412" />
          <stop offset="60%" stopColor="#5a1a08" />
          <stop offset="100%" stopColor="#2a0a02" />
        </radialGradient>
        <filter id="ors"><feDropShadow dx="0" dy="1.5" stdDeviation="2" floodColor="#000" floodOpacity="0.5"/></filter>
      </defs>
      <circle cx="40" cy="46" r="28" fill="url(#or1)" filter="url(#ors)" />
      <line x1="40" y1="18" x2="40" y2="74" stroke="#5a1a08" strokeWidth="0.8" opacity="0.25" />
      <line x1="12" y1="46" x2="68" y2="46" stroke="#5a1a08" strokeWidth="0.8" opacity="0.25" />
      <ellipse cx="30" cy="34" rx="7" ry="4.5" fill="white" opacity="0.08" />
      <ellipse cx="48" cy="12" rx="9" ry="5" fill="#1e3a1e" transform="rotate(20 48 12)" />
      <rect x="38" y="10" width="4" height="10" rx="2" fill="#451a03" />
    </svg>
  );
}

function SymGrape() {
  return (
    <svg viewBox="0 0 80 80" width="58" height="58">
      <defs>
        <radialGradient id="gr1" cx="30%" cy="25%" r="70%">
          <stop offset="0%" stopColor="#4c1d95" />
          <stop offset="60%" stopColor="#2a0a5a" />
          <stop offset="100%" stopColor="#14052e" />
        </radialGradient>
        <filter id="grs"><feDropShadow dx="0" dy="1.5" stdDeviation="2" floodColor="#000" floodOpacity="0.5"/></filter>
      </defs>
      <path d="M40 10 Q48 18 52 20" stroke="#1a3a1a" strokeWidth="2" fill="none" strokeLinecap="round" />
      <ellipse cx="50" cy="16" rx="8" ry="5" fill="#1e3a1e" transform="rotate(20 50 16)" />
      <circle cx="28" cy="30" r="10" fill="url(#gr1)" filter="url(#grs)" />
      <circle cx="40" cy="26" r="10" fill="url(#gr1)" filter="url(#grs)" />
      <circle cx="52" cy="30" r="10" fill="url(#gr1)" filter="url(#grs)" />
      <circle cx="22" cy="46" r="10" fill="url(#gr1)" filter="url(#grs)" />
      <circle cx="34" cy="44" r="10" fill="url(#gr1)" filter="url(#grs)" />
      <circle cx="46" cy="44" r="10" fill="url(#gr1)" filter="url(#grs)" />
      <circle cx="58" cy="46" r="10" fill="url(#gr1)" filter="url(#grs)" />
      <circle cx="34" cy="60" r="10" fill="url(#gr1)" filter="url(#grs)" />
      <circle cx="46" cy="60" r="10" fill="url(#gr1)" filter="url(#grs)" />
      <circle cx="40" cy="72" r="10" fill="url(#gr1)" filter="url(#grs)" />
      <circle cx="36" cy="22" r="3" fill="white" opacity="0.1" />
      <circle cx="24" cy="42" r="3" fill="white" opacity="0.1" />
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

// ─── Reel ─────────────────────────────────────────────────────────────────────
const CELL = 94;
const PRE  = 22;

function buildStrip(finalSym: string): string[] {
  return [...Array.from({ length: PRE }, rand), rand(), finalSym, rand()];
}

function Reel({ finalSymbol, spinning, animDuration, onDone }: {
  finalSymbol: string; spinning: boolean; animDuration: number; onDone: () => void;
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
      background: "hsl(230 40% 4%)",
      border: "1px solid hsl(230 20% 12%)",
    }}>
      <div style={{
        position: "absolute", inset: 0, top: 0, height: CELL * 0.9,
        background: "linear-gradient(to bottom, hsl(230 40% 3% / 0.95), transparent)",
        zIndex: 2, pointerEvents: "none",
      }} />
      <div style={{
        position: "absolute", inset: 0, top: "auto", height: CELL * 0.9,
        background: "linear-gradient(to top, hsl(230 40% 3% / 0.95), transparent)",
        zIndex: 2, pointerEvents: "none",
      }} />
      <div style={{
        position: "absolute", top: CELL, height: CELL, left: 0, right: 0,
        border: "1px solid hsl(220 20% 25% / 0.35)",
        background: "hsl(220 20% 25% / 0.03)",
        zIndex: 1, pointerEvents: "none",
      }} />
      <div ref={stripRef} style={{ willChange: "transform" }}>
        {strip.map((sym, i) => (
          <div key={i} style={{
            height: CELL, display: "flex", alignItems: "center", justifyContent: "center",
            userSelect: "none",
          }}>
            <SlotSymbol sym={sym} />
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Slots page ──────────────────────────────────────────────────────────────
export default function Slots() {
  const [bet, setBet] = useState(10);
  const [spinning, setSpinning] = useState(false);
  const [spinId, setSpinId] = useState(0);
  const [result, setResult] = useState<{
    reels: string[][]; payline: string[]; outcome: string;
    winAmount: number; newBalance: number;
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
        <h1 className="text-3xl font-bold mb-1 text-gray-300">Slot Machine</h1>
        <p className="text-sm text-gray-500">Match symbols on the centre payline</p>
      </div>

      <div className="rounded-2xl border border-gray-800 p-5" style={{ background: "hsl(230 30% 6%)" }}>
        <div className="grid grid-cols-3 gap-3 mb-4">
          <Reel key={`r0-${spinId}`} finalSymbol={reel0Final} spinning={spinning} animDuration={DURATIONS[0]} onDone={() => setStoppedCount((c) => c + 1)} />
          <Reel key={`r1-${spinId}`} finalSymbol={reel1Final} spinning={spinning} animDuration={DURATIONS[1]} onDone={() => setStoppedCount((c) => c + 1)} />
          <Reel key={`r2-${spinId}`} finalSymbol={reel2Final} spinning={spinning} animDuration={DURATIONS[2]} onDone={() => setStoppedCount((c) => c + 1)} />
        </div>

        <div className="flex items-center justify-center gap-2 text-xs text-gray-600 mb-3">
          <div className="h-px w-14 bg-gray-800" />
          <span className="text-gray-500 font-medium tracking-widest uppercase">Payline</span>
          <div className="h-px w-14 bg-gray-800" />
        </div>

        <AnimatePresence mode="wait">
          {result ? (
            won ? (
              <motion.div
                key="win"
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                className="rounded-xl py-4 px-4 text-center border border-gray-700 bg-gray-900/60"
              >
                <div className="text-sm font-semibold text-gray-400 uppercase tracking-widest mb-1">{result.outcome}</div>
                <div className="text-3xl font-extrabold text-gray-200">+${result.winAmount.toFixed(2)}</div>
              </motion.div>
            ) : (
              <motion.div
                key="lose"
                initial={{ opacity: 0, scale: 0.92 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                className="rounded-xl py-4 px-4 text-center border border-gray-800 bg-gray-900/40"
              >
                <div className="text-2xl font-extrabold text-red-900/80 mb-1">You Lose!</div>
                <div className="text-base text-gray-600">-${betAtSpinRef.current.toFixed(2)}</div>
                <div className="text-xs text-gray-700 mt-1">Better luck next spin</div>
              </motion.div>
            )
          ) : spinning ? (
            <motion.div
              key="spinning"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="rounded-xl py-3 text-center text-gray-700 text-sm"
            >Spinning…</motion.div>
          ) : (
            <div className="rounded-xl py-3 text-center text-gray-800 text-sm">Place your bet and spin</div>
          )}
        </AnimatePresence>
      </div>

      <div className="rounded-xl border border-gray-800 bg-gray-900/50 p-4 space-y-4">
        <div>
          <label className="text-xs text-gray-500 uppercase tracking-wider mb-2 block">Bet Amount</label>
          <div className="flex items-center gap-3">
            <input
              type="number" min={1} max={player?.balance ?? 500} value={bet}
              onChange={(e) => setBet(Math.max(1, Number(e.target.value)))}
              className="flex-1 bg-gray-900 border border-gray-700 rounded-lg px-3 py-2 text-gray-300 text-sm focus:outline-none focus:border-gray-500"
            />
            <div className="flex gap-1 flex-wrap">
              {[5, 10, 25, 50, 100].map((v) => (
                <button key={v} onClick={() => setBet(v)}
                  className={`px-2 py-1 rounded text-xs border transition-colors ${
                    bet === v
                      ? "border-gray-500 bg-gray-800 text-gray-300"
                      : "border-gray-700 text-gray-500 hover:border-gray-600"
                  }`}
                >${v}</button>
              ))}
              <button
                onClick={() => setBet(Math.floor(player?.balance ?? 1))}
                disabled={!player || (player?.balance ?? 0) < 1}
                className="px-2 py-1 rounded text-xs border border-red-900 text-red-700 hover:bg-red-950/30 disabled:opacity-40 transition-colors font-bold"
              >♥ Max</button>
            </div>
          </div>
        </div>

        <button
          onClick={handleSpin}
          disabled={spinning || !player || bet > (player?.balance ?? 0)}
          className="w-full py-3 rounded-xl font-bold text-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed text-gray-200 bg-gray-800 hover:bg-gray-700 border border-gray-700"
        >
          {spinning ? "Spinning…" : "SPIN"}
        </button>
      </div>
    </div>
  );
}
