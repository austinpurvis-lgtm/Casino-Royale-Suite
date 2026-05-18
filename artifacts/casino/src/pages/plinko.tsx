import { useState, useEffect, useRef } from "react";
import { useDropPlinko, useGetPlayer, getGetPlayerQueryKey, getGetHistoryQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";

const MULTIPLIERS: Record<string, Record<number, number[]>> = {
  low: {
    8:  [5.6, 2.1, 1.1, 1.0, 0.5, 1.0, 1.1, 2.1, 5.6],
    12: [8.9, 3.0, 1.4, 1.1, 1.0, 0.5, 1.0, 1.1, 1.4, 3.0, 8.9],
    16: [16, 9.0, 2.1, 1.4, 1.1, 1.0, 0.5, 0.3, 0.5, 1.0, 1.1, 1.4, 2.1, 9.0, 16],
  },
  medium: {
    8:  [13, 3.0, 1.3, 0.7, 0.4, 0.7, 1.3, 3.0, 13],
    12: [33, 11, 4.0, 2.0, 1.1, 0.6, 0.3, 0.6, 1.1, 2.0, 4.0, 11, 33],
    16: [85, 31, 16, 7.0, 3.0, 1.5, 0.7, 0.2, 0.2, 0.7, 1.5, 3.0, 7.0, 16, 31, 85],
  },
  high: {
    8:  [29, 4.0, 1.5, 0.3, 0.2, 0.3, 1.5, 4.0, 29],
    12: [170, 24, 8.1, 2.0, 0.7, 0.2, 0.2, 0.2, 0.7, 2.0, 8.1, 24, 170],
    16: [1000, 130, 26, 9.0, 4.0, 2.0, 0.2, 0.2, 0.2, 0.2, 2.0, 4.0, 9.0, 26, 130, 1000],
  },
};

function multiplierColor(m: number): string {
  if (m >= 10)  return "#ff4d4d";
  if (m >= 3)   return "#ff8c00";
  if (m >= 1.5) return "#f5c518";
  if (m >= 1)   return "#a8e06b";
  return "#6b7280";
}

interface BallPos { x: number; y: number; row: number; step: number; }

export default function Plinko() {
  const [bet, setBet]   = useState(10);
  const [rows, setRows] = useState<8 | 12 | 16>(8);
  const [risk, setRisk] = useState<"low" | "medium" | "high">("medium");
  const [result, setResult] = useState<any>(null);
  const [dropping, setDropping] = useState(false);
  const [ballPos, setBallPos] = useState<BallPos | null>(null);
  const [landedSlot, setLandedSlot] = useState<number | null>(null);
  const pathRef = useRef<string[]>([]);
  const queryClient = useQueryClient();
  const { data: player } = useGetPlayer({ query: { queryKey: getGetPlayerQueryKey() } });

  const multipliers = MULTIPLIERS[risk][rows];
  const numSlots = rows + 1;

  // Canvas dimensions
  const W = 360;
  const H = 340;
  const pegSpacing = W / (rows + 2);
  const rowHeight = (H - 60) / (rows + 1);

  const pegPositions = (row: number) => {
    const count = row + 2;
    const totalWidth = (count - 1) * pegSpacing;
    const startX = (W - totalWidth) / 2;
    return Array.from({ length: count }, (_, i) => startX + i * pegSpacing);
  };

  // Animate ball along path after result comes back
  useEffect(() => {
    if (!result || pathRef.current.length === 0) return;
    const path = pathRef.current;
    let step = 0;
    setBallPos({ x: W / 2, y: 8, row: -1, step: -1 });
    setLandedSlot(null);

    const animate = () => {
      if (step >= path.length) {
        // Land in the slot
        const slotCount = rows + 1;
        const slotWidth = W / slotCount;
        const slotX = slotWidth * result.slot + slotWidth / 2;
        setBallPos({ x: slotX, y: H - 22, row: rows, step });
        setLandedSlot(result.slot);
        setDropping(false);
        queryClient.invalidateQueries({ queryKey: getGetPlayerQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetHistoryQueryKey() });
        return;
      }
      const currentRow = step;
      const pegs = pegPositions(currentRow);
      // Ball position between pegs
      let slot = 0;
      for (let i = 0; i <= step; i++) {
        if (path[i] === "right") slot++;
      }
      const pegX = pegs[slot] ?? W / 2;
      const y = 8 + (currentRow + 1) * rowHeight;
      setBallPos({ x: pegX, y, row: currentRow, step });
      step++;
      setTimeout(animate, 80);
    };

    setTimeout(animate, 200);
  }, [result]);

  const dropMutation = useDropPlinko({
    mutation: {
      onSuccess: (data) => {
        setResult(data);
      },
      onError: () => setDropping(false),
    },
  });

  const handleDrop = () => {
    if (dropping) return;
    setDropping(true);
    setResult(null);
    setLandedSlot(null);
    setBallPos(null);
    pathRef.current = [];
    dropMutation.mutate(
      { data: { amount: bet, rows, risk } },
      {
        onSuccess: (data) => {
          pathRef.current = data.path;
        },
      }
    );
  };

  return (
    <div className="max-w-xl mx-auto space-y-5">
      <div className="text-center">
        <h1 className="text-3xl font-bold mb-1" style={{ fontFamily: "var(--app-font-serif)", color: "hsl(var(--primary))" }}>
          Plinko
        </h1>
        <p className="text-muted-foreground text-sm">Drop the ball and watch it find its multiplier</p>
      </div>

      {/* Board */}
      <div className="rounded-2xl border border-border overflow-hidden" style={{ background: "linear-gradient(180deg, hsl(228 80% 4%), hsl(228 60% 7%))" }}>
        <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ display: "block", margin: "0 auto" }}>
          {/* Pegs */}
          {Array.from({ length: rows }, (_, row) =>
            pegPositions(row).map((x, i) => (
              <circle key={`${row}-${i}`} cx={x} cy={8 + (row + 1) * rowHeight - rowHeight / 2} r={3.5}
                fill="hsl(45 50% 55%)" opacity={0.7} />
            ))
          )}

          {/* Slot labels */}
          {multipliers.map((m, i) => {
            const slotWidth = W / numSlots;
            const x = slotWidth * i + slotWidth / 2;
            const isLanded = landedSlot === i;
            return (
              <g key={i}>
                <rect x={slotWidth * i + 2} y={H - 32} width={slotWidth - 4} height={26}
                  rx={4} fill={isLanded ? multiplierColor(m) : `${multiplierColor(m)}30`}
                  stroke={multiplierColor(m)} strokeWidth={isLanded ? 2 : 0.5} />
                <text x={x} y={H - 14} textAnchor="middle" dominantBaseline="middle"
                  fontSize={numSlots > 12 ? 8 : numSlots > 8 ? 9 : 10}
                  fontWeight="bold" fill={isLanded ? "#fff" : multiplierColor(m)}>
                  {m}x
                </text>
              </g>
            );
          })}

          {/* Ball */}
          {ballPos && (
            <motion.circle
              cx={ballPos.x}
              cy={ballPos.y}
              r={7}
              fill="hsl(var(--primary))"
              style={{ filter: "drop-shadow(0 0 6px hsl(45 100% 55%))" }}
            />
          )}
        </svg>
      </div>

      {/* Result Banner */}
      <AnimatePresence>
        {result && !dropping && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="rounded-xl border p-3 text-center"
            style={{
              borderColor: result.winAmount >= bet ? "hsl(150 80% 40%)" : "hsl(var(--destructive))",
              background: result.winAmount >= bet ? "hsl(150 80% 10% / 0.3)" : "hsl(0 80% 10% / 0.3)",
            }}
          >
            <span className="font-bold text-lg" style={{ color: result.winAmount >= bet ? "hsl(150 80% 50%)" : "hsl(var(--destructive))" }}>
              {result.multiplier}x
            </span>
            <span className="text-muted-foreground text-sm mx-2">—</span>
            <span className="font-semibold" style={{ color: result.winAmount >= bet ? "hsl(150 80% 50%)" : "hsl(var(--destructive))" }}>
              {result.winAmount >= bet ? `+$${(result.winAmount - bet).toFixed(2)}` : `-$${(bet - result.winAmount).toFixed(2)}`}
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Controls */}
      <div className="rounded-xl border border-border bg-card p-4 space-y-4">
        {/* Rows selector */}
        <div>
          <label className="text-xs text-muted-foreground uppercase tracking-wider mb-2 block">Rows</label>
          <div className="flex gap-2">
            {([8, 12, 16] as const).map((r) => (
              <button key={r} onClick={() => { setRows(r); setResult(null); setLandedSlot(null); setBallPos(null); }}
                className="flex-1 py-1.5 rounded-lg border text-sm font-semibold transition-all"
                style={{
                  borderColor: rows === r ? "hsl(var(--primary))" : "hsl(var(--border))",
                  background: rows === r ? "hsl(var(--primary) / 0.15)" : "transparent",
                  color: rows === r ? "hsl(var(--primary))" : "hsl(var(--muted-foreground))",
                }}>{r}</button>
            ))}
          </div>
        </div>

        {/* Risk selector */}
        <div>
          <label className="text-xs text-muted-foreground uppercase tracking-wider mb-2 block">Risk</label>
          <div className="flex gap-2">
            {(["low", "medium", "high"] as const).map((r) => {
              const colors = { low: "hsl(150 80% 40%)", medium: "hsl(45 85% 55%)", high: "hsl(0 80% 50%)" };
              return (
                <button key={r} onClick={() => { setRisk(r); setResult(null); setLandedSlot(null); setBallPos(null); }}
                  className="flex-1 py-1.5 rounded-lg border text-sm font-semibold capitalize transition-all"
                  style={{
                    borderColor: risk === r ? colors[r] : "hsl(var(--border))",
                    background: risk === r ? `${colors[r]}20` : "transparent",
                    color: risk === r ? colors[r] : "hsl(var(--muted-foreground))",
                  }}>{r}</button>
              );
            })}
          </div>
        </div>

        {/* Bet + Drop */}
        <div className="flex items-center gap-3">
          <div className="flex-1">
            <label className="text-xs text-muted-foreground uppercase tracking-wider mb-1 block">Bet</label>
            <input type="number" min={1} max={player?.balance ?? 500} value={bet}
              onChange={(e) => setBet(Math.max(1, Number(e.target.value)))}
              className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary/50"
            />
          </div>
          <div className="flex gap-1 pt-5">
            {[5, 10, 25, 100].map((v) => (
              <button key={v} onClick={() => setBet(v)}
                className={`px-2 py-1 rounded text-xs border ${bet === v ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground"}`}
              >${v}</button>
            ))}
          </div>
        </div>

        <button onClick={handleDrop} disabled={dropping || !player || bet > player.balance}
          className="w-full py-3 rounded-xl font-bold text-lg disabled:opacity-50 transition-all"
          style={{ background: dropping ? "hsl(228 50% 20%)" : "hsl(var(--primary))", color: "hsl(var(--primary-foreground))" }}
        >
          {dropping ? "Dropping..." : "DROP BALL"}
        </button>
      </div>
    </div>
  );
}
