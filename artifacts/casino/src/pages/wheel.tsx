import { useState, useRef } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useGetPlayer, getGetPlayerQueryKey, getGetHistoryQueryKey } from "@workspace/api-client-react";
import { motion, AnimatePresence } from "framer-motion";

type WheelResult = { segmentIndex: number; multiplier: number; outcome: string; winAmount: number; newBalance: number };

const SEGMENTS = [
  { label: "0×",   mult: 0,   color: "#1f1f2e", text: "#6b7280" },
  { label: "0.5×", mult: 0.5, color: "#1e3a5f", text: "#60a5fa" },
  { label: "1.5×", mult: 1.5, color: "#14532d", text: "#4ade80" },
  { label: "2×",   mult: 2,   color: "#3b1d8a", text: "#a78bfa" },
  { label: "3×",   mult: 3,   color: "#7c1d1d", text: "#f87171" },
  { label: "0.5×", mult: 0.5, color: "#1e3a5f", text: "#60a5fa" },
  { label: "0×",   mult: 0,   color: "#1f1f2e", text: "#6b7280" },
  { label: "1.5×", mult: 1.5, color: "#14532d", text: "#4ade80" },
  { label: "5×",   mult: 5,   color: "#78350f", text: "#fcd34d" },
  { label: "2×",   mult: 2,   color: "#3b1d8a", text: "#a78bfa" },
  { label: "0.5×", mult: 0.5, color: "#1e3a5f", text: "#60a5fa" },
  { label: "3×",   mult: 3,   color: "#7c1d1d", text: "#f87171" },
];

const N = SEGMENTS.length;
const DEG = 360 / N;

function polarToXY(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function segmentPath(cx: number, cy: number, r: number, start: number, end: number) {
  const s = polarToXY(cx, cy, r, start);
  const e = polarToXY(cx, cy, r, end);
  const large = end - start > 180 ? 1 : 0;
  return `M${cx},${cy} L${s.x},${s.y} A${r},${r} 0 ${large} 1 ${e.x},${e.y} Z`;
}

function WheelSVG({ rotation }: { rotation: number }) {
  const CX = 150, CY = 150, R = 138, LABEL_R = 108;
  return (
    <svg viewBox="0 0 300 300" width={280} height={280} style={{ display: "block" }}>
      <defs>
        <filter id="wglow">
          <feGaussianBlur stdDeviation="3" result="blur" />
          <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>
      <g transform={`rotate(${rotation}, ${CX}, ${CY})`} style={{ transition: "transform 3.5s cubic-bezier(0.17,0.67,0.21,0.99)" }}>
        {SEGMENTS.map((seg, i) => {
          const startAngle = i * DEG;
          const endAngle = startAngle + DEG;
          const mid = startAngle + DEG / 2;
          const lp = polarToXY(CX, CY, LABEL_R, mid);
          return (
            <g key={i}>
              <path d={segmentPath(CX, CY, R, startAngle, endAngle)}
                fill={seg.color} stroke="#0a0a14" strokeWidth="1.5" />
              <text x={lp.x} y={lp.y} textAnchor="middle" dominantBaseline="middle"
                fill={seg.text} fontSize="13" fontWeight="800"
                transform={`rotate(${mid}, ${lp.x}, ${lp.y})`}
                style={{ fontFamily: "'Arial Black', sans-serif" }}
              >{seg.label}</text>
            </g>
          );
        })}
        {/* Inner ring */}
        <circle cx={CX} cy={CY} r={28} fill="#0a0a14" stroke="#374151" strokeWidth="2" />
        <circle cx={CX} cy={CY} r={20} fill="#111827" />
        <text x={CX} y={CY + 1} textAnchor="middle" dominantBaseline="middle"
          fill="#9ca3af" fontSize="10" fontWeight="700">SPIN</text>
      </g>
      {/* Outer ring */}
      <circle cx={CX} cy={CY} r={140} fill="none" stroke="#374151" strokeWidth="3" />
      {/* Pointer */}
      <polygon points={`${CX - 10},8 ${CX + 10},8 ${CX},28`} fill="#fcd34d"
        filter="url(#wglow)" stroke="#b45309" strokeWidth="1" />
    </svg>
  );
}

export default function Wheel() {
  const [bet, setBet] = useState(10);
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [result, setResult] = useState<WheelResult | null>(null);
  const rotationRef = useRef(0);

  const queryClient = useQueryClient();
  const { data: player } = useGetPlayer({ query: { queryKey: getGetPlayerQueryKey() } });

  const spinMutation = useMutation({
    mutationFn: async (amount: number): Promise<WheelResult> => {
      const r = await fetch("/api/games/wheel/spin", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ amount }),
      });
      if (!r.ok) throw new Error(await r.text());
      return r.json();
    },
    onSuccess: (data) => {
      // Segment i center is at angle i*DEG + DEG/2
      // To land at top (pointing up), we need that angle to be at 0 (=top)
      // The pointer is at the top, so segment center should be at 0°
      // Current rotation means segment 0 center is at DEG/2 = 15° from top
      // Final rotation: we need rotation such that segment[i] center points to top
      // segCenter = i * DEG + DEG/2
      // After rotation R, that segment center is at (segCenter + R) mod 360
      // We want (segCenter + R) mod 360 == 0, so R = -segCenter + 360k
      const segCenter = data.segmentIndex * DEG + DEG / 2;
      const spins = 5;
      const targetAngle = spins * 360 - segCenter;
      const newRotation = rotationRef.current + targetAngle + (360 - (rotationRef.current % 360));
      rotationRef.current = newRotation;
      setRotation(newRotation);
      setSpinning(true);
      setTimeout(() => {
        setResult(data);
        setSpinning(false);
        queryClient.invalidateQueries({ queryKey: getGetPlayerQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetHistoryQueryKey() });
      }, 3700);
    },
  });

  const won = result && result.winAmount > 0;

  return (
    <div className="max-w-lg mx-auto px-4 py-6 space-y-5">
      <div className="text-center">
        <h1 className="text-3xl font-bold text-purple-400 mb-1">Fortune Wheel</h1>
        <p className="text-sm text-gray-400">Spin the wheel — land on multipliers up to 5×</p>
      </div>

      {/* Wheel */}
      <div className="rounded-2xl border border-gray-700 p-5 flex flex-col items-center gap-4"
        style={{ background: "hsl(228 40% 5%)" }}>
        <WheelSVG rotation={rotation} />

        <AnimatePresence mode="wait">
          {result && !spinning ? (
            <motion.div key="result" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className={`w-full rounded-xl py-4 text-center border ${won ? "border-emerald-600/50 bg-emerald-950" : "border-red-800/50 bg-red-950/40"}`}
            >
              {won ? (
                <>
                  <div className="text-2xl font-extrabold text-emerald-400">+${result.winAmount.toFixed(2)}</div>
                  <div className="text-sm text-emerald-600 mt-0.5">{result.multiplier}× — {SEGMENTS[result.segmentIndex].label}</div>
                </>
              ) : (
                <>
                  <div className="text-2xl font-extrabold text-red-400">You Lose!</div>
                  <div className="text-sm text-gray-500 mt-0.5">Landed on 0× — Better luck!</div>
                </>
              )}
            </motion.div>
          ) : spinning ? (
            <motion.div key="spin" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="w-full rounded-xl py-4 text-center text-gray-500 text-sm"
            >Spinning…</motion.div>
          ) : (
            <div className="w-full rounded-xl py-4 text-center text-gray-600 text-sm">
              Place your bet and spin the wheel
            </div>
          )}
        </AnimatePresence>
      </div>

      {/* Controls */}
      <div className="rounded-xl border border-gray-700 bg-gray-900 p-4 space-y-3">
        <div>
          <label className="text-xs text-gray-400 uppercase tracking-wider mb-2 block">Bet Amount</label>
          <div className="flex items-center gap-2">
            <input type="number" min={1} max={player?.balance ?? 500} value={bet}
              onChange={(e) => setBet(Math.max(1, Number(e.target.value)))}
              disabled={spinning}
              className="flex-1 bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-white text-sm focus:outline-none focus:border-purple-500 disabled:opacity-50"
            />
            <div className="flex gap-1">
              {[5, 10, 25, 50, 100].map((v) => (
                <button key={v} onClick={() => setBet(v)} disabled={spinning}
                  className={`px-2 py-1 rounded text-xs border transition-colors disabled:opacity-40 ${bet === v ? "border-purple-500 bg-purple-900/40 text-purple-400" : "border-gray-600 text-gray-400 hover:border-gray-500"}`}
                >${v}</button>
              ))}
              <button onClick={() => setBet(Math.floor(player?.balance ?? 1))}
                disabled={!player || (player?.balance ?? 0) < 1 || spinning}
                className="px-2 py-1 rounded text-xs border border-red-700 text-red-400 hover:bg-red-900/20 disabled:opacity-40 transition-colors font-bold"
              >🔥 Max</button>
            </div>
          </div>
        </div>

        <button onClick={() => { setResult(null); spinMutation.mutate(bet); }}
          disabled={spinning || spinMutation.isPending || !player || bet > (player?.balance ?? 0)}
          className="w-full py-3 rounded-xl font-bold text-lg text-white disabled:opacity-50 transition-all"
          style={{ background: spinning ? "hsl(228 30% 20%)" : "hsl(270 70% 45%)" }}
        >
          {spinning ? "Spinning…" : "SPIN"}
        </button>
      </div>

      {/* Segment legend */}
      <div className="rounded-xl border border-gray-700 bg-gray-900 p-3">
        <div className="text-xs text-gray-500 uppercase tracking-widest mb-2">Segments</div>
        <div className="flex flex-wrap gap-2">
          {[...new Map(SEGMENTS.map(s => [s.label, s])).values()].map((seg) => (
            <div key={seg.label} className="flex items-center gap-1.5 px-2 py-1 rounded-lg border border-gray-700 bg-gray-800">
              <div className="w-3 h-3 rounded-full" style={{ background: seg.text }} />
              <span className="text-xs" style={{ color: seg.text }}>{seg.label}</span>
              <span className="text-xs text-gray-500">
                ×{SEGMENTS.filter(s => s.label === seg.label).length}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
