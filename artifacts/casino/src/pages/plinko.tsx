import { useState, useRef, useCallback, useEffect } from "react";
import { useGetPlayer, getGetPlayerQueryKey, getGetHistoryQueryKey } from "@workspace/api-client-react";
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
  if (m >= 100) return "#ff1a1a";
  if (m >= 10)  return "#ff4d4d";
  if (m >= 3)   return "#ff8c00";
  if (m >= 1.5) return "#f5c518";
  if (m >= 1)   return "#7cc47f";
  return "#6b7280";
}

const W = 480;
const PEG_R = 4.5;
const BALL_R = 7;
const GRAVITY = 0.38;
const TOP_PAD = 48;
const BOTTOM_PAD = 58;
const SPRING_K = 0.033;
const KICK = 1.9;

function getRowHeight(rows: number): number {
  return rows === 8 ? 38 : rows === 12 ? 30 : 26;
}

function getBoardH(rows: number): number {
  return TOP_PAD + rows * getRowHeight(rows) + BOTTOM_PAD;
}

function getPegX(row: number, col: number, rows: number): number {
  const spacing = W / (rows + 2);
  const count = row + 2;
  const startX = (W - (count - 1) * spacing) / 2;
  return startX + col * spacing;
}

function getPegY(row: number, rows: number): number {
  return TOP_PAD + (row + 0.5) * getRowHeight(rows);
}

function getSlotX(slot: number, rows: number): number {
  const slotW = W / (rows + 1);
  return slotW * slot + slotW / 2;
}

interface Ball {
  id: number;
  x: number; y: number;
  vx: number; vy: number;
  path: string[];
  pathRow: number;
  currentCol: number;
  slot: number;
  multiplier: number;
  winAmount: number;
  betAmount: number;
  landed: boolean;
  color: string;
  trailX: number[];
  trailY: number[];
}

function makeBall(id: number, data: { path: string[]; slot: number; multiplier: number; winAmount: number }, bet: number): Ball {
  return {
    id,
    x: W / 2 + (Math.random() - 0.5) * 8,
    y: TOP_PAD - BALL_R * 2,
    vx: (Math.random() - 0.5) * 0.8,
    vy: 1.2 + Math.random() * 0.5,
    path: data.path,
    pathRow: 0,
    currentCol: 0,
    slot: data.slot,
    multiplier: data.multiplier,
    winAmount: data.winAmount,
    betAmount: bet,
    landed: false,
    color: multiplierColor(data.multiplier),
    trailX: [],
    trailY: [],
  };
}

function stepBall(ball: Ball, rows: number): void {
  if (ball.landed) return;
  const H = getBoardH(rows);

  ball.trailX.push(ball.x);
  ball.trailY.push(ball.y);
  if (ball.trailX.length > 8) { ball.trailX.shift(); ball.trailY.shift(); }

  ball.vy += GRAVITY;

  if (ball.pathRow < rows) {
    const targetX = getPegX(ball.pathRow, ball.currentCol, rows);
    const targetY = getPegY(ball.pathRow, rows);

    ball.vx += (targetX - ball.x) * SPRING_K;
    ball.vx *= 0.94;

    if (ball.y + BALL_R >= targetY - 1) {
      ball.vy = -(Math.abs(ball.vy) * 0.22 + 0.6);
      const dir = ball.path[ball.pathRow];
      if (dir === "right") {
        ball.vx += KICK + Math.random() * 0.5;
        ball.currentCol++;
      } else {
        ball.vx -= KICK + Math.random() * 0.5;
      }
      ball.pathRow++;
    }
  } else {
    const slotX = getSlotX(ball.slot, rows);
    ball.vx += (slotX - ball.x) * 0.08;
    ball.vx *= 0.87;
    const slotY = H - BOTTOM_PAD + 10;
    if (ball.y >= slotY) {
      ball.y = slotY;
      ball.vy = 0; ball.vx = 0;
      ball.landed = true;
    }
  }

  ball.x += ball.vx;
  ball.y += ball.vy;
  ball.x = Math.max(BALL_R + 2, Math.min(W - BALL_R - 2, ball.x));
}

function drawFrame(
  ctx: CanvasRenderingContext2D,
  rows: number,
  multipliers: number[],
  balls: Ball[],
  landedSlots: Set<number>
): void {
  const H = getBoardH(rows);
  ctx.clearRect(0, 0, W, H);

  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#060b1a");
  bg.addColorStop(1, "#0d1630");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  for (let row = 0; row < rows; row++) {
    const count = row + 2;
    for (let col = 0; col < count; col++) {
      const x = getPegX(row, col, rows);
      const y = getPegY(row, rows);

      ctx.beginPath();
      ctx.arc(x, y, PEG_R + 5, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(210,185,100,0.06)";
      ctx.fill();

      ctx.beginPath();
      ctx.arc(x, y, PEG_R, 0, Math.PI * 2);
      const pg = ctx.createRadialGradient(x - 1.2, y - 1.2, 0.4, x, y, PEG_R);
      pg.addColorStop(0, "#e0c070");
      pg.addColorStop(0.6, "#b89040");
      pg.addColorStop(1, "#705020");
      ctx.fillStyle = pg;
      ctx.fill();
    }
  }

  const numSlots = rows + 1;
  const slotW = W / numSlots;

  ctx.strokeStyle = "rgba(255,255,255,0.05)";
  ctx.lineWidth = 1;
  for (let i = 1; i < numSlots; i++) {
    ctx.beginPath();
    ctx.moveTo(slotW * i, H - BOTTOM_PAD + 6);
    ctx.lineTo(slotW * i, H - 12);
    ctx.stroke();
  }

  for (let i = 0; i < numSlots; i++) {
    const m = multipliers[i];
    const color = multiplierColor(m);
    const active = landedSlots.has(i);
    const rx = slotW * i + 2;
    const ry = H - BOTTOM_PAD + 6;
    const rw = slotW - 4;
    const rh = BOTTOM_PAD - 14;

    ctx.beginPath();
    // @ts-ignore
    ctx.roundRect(rx, ry, rw, rh, 4);
    ctx.fillStyle = active ? color + "55" : color + "18";
    ctx.fill();
    ctx.strokeStyle = active ? color : color + "50";
    ctx.lineWidth = active ? 1.5 : 0.7;
    ctx.stroke();

    const fontSize = numSlots > 12 ? 7 : numSlots > 9 ? 8 : 9;
    ctx.fillStyle = active ? "#fff" : color;
    ctx.font = `bold ${fontSize}px system-ui,sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`${m}x`, rx + rw / 2, ry + rh / 2);
  }

  for (const ball of balls) {
    for (let t = 0; t < ball.trailX.length; t++) {
      const a = ((t + 1) / ball.trailX.length) * 0.22;
      const r = BALL_R * ((t + 1) / ball.trailX.length) * 0.5;
      if (r < 0.5) continue;
      ctx.beginPath();
      ctx.arc(ball.trailX[t], ball.trailY[t], r, 0, Math.PI * 2);
      const hexA = Math.floor(a * 255).toString(16).padStart(2, "0");
      ctx.fillStyle = ball.color + hexA;
      ctx.fill();
    }

    const glow = ctx.createRadialGradient(ball.x, ball.y, 0, ball.x, ball.y, BALL_R + 6);
    glow.addColorStop(0, ball.color + "50");
    glow.addColorStop(1, "transparent");
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, BALL_R + 6, 0, Math.PI * 2);
    ctx.fillStyle = glow;
    ctx.fill();

    ctx.beginPath();
    ctx.arc(ball.x, ball.y, BALL_R, 0, Math.PI * 2);
    const ballG = ctx.createRadialGradient(ball.x - 2, ball.y - 2, 0.5, ball.x, ball.y, BALL_R);
    ballG.addColorStop(0, "rgba(255,255,255,0.92)");
    ballG.addColorStop(0.3, ball.color);
    ballG.addColorStop(1, ball.color + "cc");
    ctx.fillStyle = ballG;
    ctx.fill();
  }
}

export default function Plinko() {
  const [bet, setBet]     = useState(5);
  const [ballCount, setBallCount] = useState(1);
  const [rows, setRows]   = useState<8 | 12 | 16>(8);
  const [risk, setRisk]   = useState<"low" | "medium" | "high">("medium");
  const [dropping, setDropping]     = useState(false);
  const [summary, setSummary]       = useState<{ totalBet: number; totalWin: number; count: number } | null>(null);
  const [landedSlots, setLandedSlots] = useState<Set<number>>(new Set());

  const canvasRef = useRef<HTMLCanvasElement>(null);
  const ballsRef  = useRef<Ball[]>([]);
  const rafRef    = useRef<number>(0);
  const queryClient = useQueryClient();
  const { data: player } = useGetPlayer({ query: { queryKey: getGetPlayerQueryKey() } });

  const multipliers = MULTIPLIERS[risk][rows];

  const runLoop = useCallback((rowsSnapshot: number, multipliersSnapshot: number[]) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const activeLandedSlots = new Set<number>();
    let anyActive = false;

    for (const ball of ballsRef.current) {
      if (!ball.landed) {
        stepBall(ball, rowsSnapshot);
        anyActive = true;
      }
      if (ball.landed) activeLandedSlots.add(ball.slot);
    }

    drawFrame(ctx, rowsSnapshot, multipliersSnapshot, ballsRef.current, activeLandedSlots);
    setLandedSlots(new Set(activeLandedSlots));

    if (anyActive) {
      rafRef.current = requestAnimationFrame(() => runLoop(rowsSnapshot, multipliersSnapshot));
    } else {
      const totalWin = ballsRef.current.reduce((s, b) => s + b.winAmount, 0);
      const totalBet = ballsRef.current.reduce((s, b) => s + b.betAmount, 0);
      setSummary({ totalBet, totalWin, count: ballsRef.current.length });
      setDropping(false);
      queryClient.invalidateQueries({ queryKey: getGetPlayerQueryKey() });
      queryClient.invalidateQueries({ queryKey: getGetHistoryQueryKey() });
    }
  }, [queryClient]);

  const handleDrop = useCallback(async () => {
    if (dropping || !player) return;
    const totalBet = bet * ballCount;
    if (totalBet > player.balance || totalBet <= 0) return;

    setDropping(true);
    setSummary(null);
    setLandedSlots(new Set());
    ballsRef.current = [];

    cancelAnimationFrame(rafRef.current);

    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext("2d");
      if (ctx) {
        const H = getBoardH(rows);
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, "#060b1a");
        bg.addColorStop(1, "#0d1630");
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);
      }
    }

    const rowsSnapshot = rows;
    const multipliersSnapshot = multipliers;
    const betSnapshot = bet;

    try {
      const results = await Promise.all(
        Array.from({ length: ballCount }, () =>
          fetch("/api/games/plinko/drop", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ amount: betSnapshot, rows: rowsSnapshot, risk }),
          }).then((r) => r.json())
        )
      );

      const validResults = results.filter((r) => r.path && Array.isArray(r.path));
      if (validResults.length === 0) { setDropping(false); return; }

      ballsRef.current = validResults.map((r, i) => makeBall(i, r, betSnapshot));
      rafRef.current = requestAnimationFrame(() => runLoop(rowsSnapshot, multipliersSnapshot));
    } catch {
      setDropping(false);
    }
  }, [dropping, player, bet, ballCount, rows, risk, multipliers, runLoop]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width = W;
    canvas.height = getBoardH(rows);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const H = getBoardH(rows);
    drawFrame(ctx, rows, multipliers, [], new Set());
  }, [rows, multipliers]);

  useEffect(() => () => cancelAnimationFrame(rafRef.current), []);

  const totalBet = bet * ballCount;
  const canAfford = !player || totalBet <= player.balance;

  const netPnL = summary ? summary.totalWin - summary.totalBet : 0;
  const pnlPositive = netPnL >= 0;

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      <div className="text-center">
        <h1 className="text-3xl font-bold mb-1" style={{ fontFamily: "var(--app-font-serif)", color: "hsl(var(--primary))" }}>
          Plinko
        </h1>
        <p className="text-sm" style={{ color: "hsl(var(--muted-foreground))" }}>Drop balls and watch physics decide your fate</p>
      </div>

      <div className="rounded-2xl border border-border overflow-hidden" style={{ background: "#060b1a" }}>
        <canvas
          ref={canvasRef}
          width={W}
          height={getBoardH(rows)}
          style={{ display: "block", width: "100%", height: "auto" }}
        />
      </div>

      <AnimatePresence mode="wait">
        {summary && !dropping && (
          <motion.div
            key="summary"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="rounded-xl border p-3 text-center"
            style={{
              borderColor: pnlPositive ? "hsl(150 80% 35%)" : "hsl(0 72% 40%)",
              background: pnlPositive ? "hsl(150 80% 8% / 0.4)" : "hsl(0 72% 8% / 0.4)",
            }}
          >
            <div className="flex items-center justify-center gap-4 flex-wrap">
              <span className="text-sm" style={{ color: "hsl(var(--muted-foreground))" }}>
                {summary.count} ball{summary.count > 1 ? "s" : ""}
              </span>
              <span className="text-sm" style={{ color: "hsl(var(--muted-foreground))" }}>
                Bet: <span className="text-foreground font-medium">${summary.totalBet.toFixed(2)}</span>
              </span>
              <span className="text-sm" style={{ color: "hsl(var(--muted-foreground))" }}>
                Won: <span className="text-foreground font-medium">${summary.totalWin.toFixed(2)}</span>
              </span>
              <span className="font-bold text-lg" style={{ color: pnlPositive ? "hsl(150 80% 55%)" : "hsl(0 72% 55%)" }}>
                {pnlPositive ? "+" : ""}{netPnL.toFixed(2)}
              </span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="rounded-xl border border-border bg-card p-4 space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-xs uppercase tracking-wider mb-2 block" style={{ color: "hsl(var(--muted-foreground))" }}>Rows</label>
            <div className="flex gap-1.5">
              {([8, 12, 16] as const).map((r) => (
                <button key={r} onClick={() => { setRows(r); setSummary(null); setLandedSlots(new Set()); }}
                  disabled={dropping}
                  className="flex-1 py-1.5 rounded-lg border text-sm font-semibold transition-all disabled:opacity-40"
                  style={{
                    borderColor: rows === r ? "hsl(var(--primary))" : "hsl(var(--border))",
                    background: rows === r ? "hsl(var(--primary) / 0.15)" : "transparent",
                    color: rows === r ? "hsl(var(--primary))" : "hsl(var(--muted-foreground))",
                  }}>{r}</button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-xs uppercase tracking-wider mb-2 block" style={{ color: "hsl(var(--muted-foreground))" }}>Risk</label>
            <div className="flex gap-1.5">
              {(["low", "medium", "high"] as const).map((r) => {
                const c = { low: "hsl(150 80% 40%)", medium: "hsl(45 85% 55%)", high: "hsl(0 80% 50%)" }[r];
                return (
                  <button key={r} onClick={() => { setRisk(r); setSummary(null); setLandedSlots(new Set()); }}
                    disabled={dropping}
                    className="flex-1 py-1.5 rounded-lg border text-xs font-semibold capitalize transition-all disabled:opacity-40"
                    style={{
                      borderColor: risk === r ? c : "hsl(var(--border))",
                      background: risk === r ? c + "22" : "transparent",
                      color: risk === r ? c : "hsl(var(--muted-foreground))",
                    }}>{r}</button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="text-xs uppercase tracking-wider mb-1.5 block" style={{ color: "hsl(var(--muted-foreground))" }}>
              Bet per Ball
            </label>
            <div className="flex gap-1 mb-1.5">
              {[1, 5, 10, 25].map((v) => (
                <button key={v} onClick={() => setBet(v)} disabled={dropping}
                  className={`flex-1 py-1 rounded text-xs border font-medium disabled:opacity-40 transition-all ${bet === v ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground"}`}
                >${v}</button>
              ))}
            </div>
            <input type="number" min={1} max={player?.balance ?? 9999} value={bet}
              onChange={(e) => setBet(Math.max(1, Number(e.target.value)))}
              disabled={dropping}
              className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary/50 disabled:opacity-50"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs uppercase tracking-wider" style={{ color: "hsl(var(--muted-foreground))" }}>
                Balls per Drop
              </label>
              <span className="text-xs font-bold" style={{ color: "hsl(var(--primary))" }}>{ballCount}</span>
            </div>
            <input type="range" min={1} max={100} value={ballCount}
              onChange={(e) => setBallCount(Number(e.target.value))}
              disabled={dropping}
              className="w-full accent-primary mb-1.5 disabled:opacity-50"
            />
            <div className="flex gap-1">
              {[1, 5, 10, 25, 50, 100].map((v) => (
                <button key={v} onClick={() => setBallCount(v)} disabled={dropping}
                  className={`flex-1 py-0.5 rounded text-xs border disabled:opacity-40 transition-all ${ballCount === v ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground"}`}
                >{v}</button>
              ))}
            </div>
          </div>
        </div>

        {ballCount > 1 && (
          <div className="text-center text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>
            Total bet:{" "}
            <span className="font-semibold" style={{ color: canAfford ? "hsl(var(--foreground))" : "hsl(0 72% 55%)" }}>
              ${totalBet.toFixed(2)}
            </span>
            {!canAfford && " — insufficient balance"}
          </div>
        )}

        <button onClick={handleDrop} disabled={dropping || !player || !canAfford}
          className="w-full py-3 rounded-xl font-bold text-lg disabled:opacity-50 transition-all"
          style={{ background: dropping ? "hsl(228 50% 18%)" : "hsl(var(--primary))", color: "hsl(var(--primary-foreground))" }}
        >
          {dropping ? `Dropping ${ballCount} ball${ballCount > 1 ? "s" : ""}…` : `Drop ${ballCount > 1 ? `${ballCount} Balls` : "Ball"}`}
        </button>
      </div>
    </div>
  );
}
