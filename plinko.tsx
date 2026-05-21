import { useState, useRef, useCallback, useEffect } from "react";
import { useGetPlayer, getGetPlayerQueryKey, getGetHistoryQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";

// ─── Multiplier Tables ────────────────────────────────────────────────────────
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

// ─── Color Helpers ────────────────────────────────────────────────────────────
function multiplierColor(m: number): string {
  if (m >= 100) return "#ff2244";
  if (m >= 20)  return "#ff4d00";
  if (m >= 8)   return "#ff8c00";
  if (m >= 3)   return "#f5c518";
  if (m >= 1.2) return "#7cc47f";
  return "#4a5568";
}

function multiplierGlow(m: number): string {
  if (m >= 100) return "rgba(255,34,68,0.55)";
  if (m >= 20)  return "rgba(255,77,0,0.45)";
  if (m >= 8)   return "rgba(255,140,0,0.40)";
  if (m >= 3)   return "rgba(245,197,24,0.35)";
  if (m >= 1.2) return "rgba(124,196,127,0.30)";
  return "rgba(74,85,104,0.15)";
}

// ─── Physics Constants ────────────────────────────────────────────────────────
const W          = 480;
const PEG_R      = 5;
const BALL_R     = 7.5;
const GRAVITY    = 0.42;
const TOP_PAD    = 56;
const BOTTOM_PAD = 64;
const TRAIL_LEN  = 12;

function getRowHeight(rows: number): number {
  return rows === 8 ? 40 : rows === 12 ? 32 : 26;
}
function getBoardH(rows: number): number {
  return TOP_PAD + rows * getRowHeight(rows) + BOTTOM_PAD;
}
function getPegX(row: number, col: number, rows: number): number {
  const spacing = W / (rows + 2);
  const count   = row + 2;
  const startX  = (W - (count - 1) * spacing) / 2;
  return startX + col * spacing;
}
function getPegY(row: number, rows: number): number {
  return TOP_PAD + (row + 0.5) * getRowHeight(rows);
}
function getSlotX(slot: number, rows: number): number {
  const slotW = W / (rows + 1);
  return slotW * slot + slotW / 2;
}

// ─── Ball Types ───────────────────────────────────────────────────────────────
interface PegFlash { x: number; y: number; age: number; maxAge: number; color: string }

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
  landedAge: number;
  color: string;
  trailX: number[];
  trailY: number[];
  spin: number;   // rotation angle for visual
  spinV: number;  // spin velocity
}

function makeBall(
  id: number,
  data: { path: string[]; slot: number; multiplier: number; winAmount: number },
  bet: number,
  staggerDelay: number
): Ball {
  return {
    id,
    x: W / 2 + (Math.random() - 0.5) * 4,
    y: TOP_PAD - BALL_R * 2 - staggerDelay * 3,  // stagger start heights
    vx: (Math.random() - 0.5) * 0.3,
    vy: 0.2,
    path: data.path,
    pathRow: 0,
    currentCol: 0,
    slot: data.slot,
    multiplier: data.multiplier,
    winAmount: data.winAmount,
    betAmount: bet,
    landed: false,
    landedAge: 0,
    color: multiplierColor(data.multiplier),
    trailX: [],
    trailY: [],
    spin: 0,
    spinV: (Math.random() - 0.5) * 0.15,
  };
}

function stepBall(ball: Ball, rows: number, pegFlashes: PegFlash[]): void {
  if (ball.landed) {
    ball.landedAge++;
    return;
  }
  const H = getBoardH(rows);
  const rh = getRowHeight(rows);

  // Record trail
  ball.trailX.push(ball.x);
  ball.trailY.push(ball.y);
  if (ball.trailX.length > TRAIL_LEN) { ball.trailX.shift(); ball.trailY.shift(); }

  // Gravity
  ball.vy += GRAVITY;

  if (ball.pathRow < rows) {
    const targetX = getPegX(ball.pathRow, ball.currentCol, rows);
    const targetY = getPegY(ball.pathRow, rows);

    // Gentle horizontal nudge toward peg column
    const dx = targetX - ball.x;
    ball.vx += dx * 0.028;
    ball.vx *= 0.96;

    // Peg collision: trigger when ball centre reaches peg Y
    if (ball.y + BALL_R >= targetY - 1) {
      // Bounce up lightly
      ball.vy = -(Math.abs(ball.vy) * 0.28 + 0.5);

      // Emit peg flash particle
      pegFlashes.push({ x: targetX, y: targetY, age: 0, maxAge: 18, color: ball.color });

      // Apply directional kick
      const dir = ball.path[ball.pathRow];
      const kickMag = 1.6 + Math.random() * 0.7;
      if (dir === "right") {
        ball.vx = Math.abs(ball.vx) + kickMag;
        ball.currentCol++;
      } else {
        ball.vx = -(Math.abs(ball.vx) + kickMag);
      }
      ball.spinV = (dir === "right" ? 1 : -1) * (0.18 + Math.random() * 0.12);
      ball.pathRow++;
    }
  } else {
    // Guide ball into its destination slot
    const slotX = getSlotX(ball.slot, rows);
    ball.vx += (slotX - ball.x) * 0.10;
    ball.vx *= 0.85;
    const slotY = H - BOTTOM_PAD + 14;
    if (ball.y >= slotY) {
      ball.y  = slotY;
      ball.vy = 0;
      ball.vx = 0;
      ball.landed = true;
    }
  }

  ball.x += ball.vx;
  ball.y += ball.vy;
  ball.spin += ball.spinV;
  ball.spinV *= 0.97;
  ball.x = Math.max(BALL_R + 2, Math.min(W - BALL_R - 2, ball.x));
}

// ─── Drawing ──────────────────────────────────────────────────────────────────
function drawFrame(
  ctx: CanvasRenderingContext2D,
  rows: number,
  multipliers: number[],
  balls: Ball[],
  landedSlots: Set<number>,
  pegFlashes: PegFlash[],
  time: number
): void {
  const H = getBoardH(rows);
  ctx.clearRect(0, 0, W, H);

  // Background gradient
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0,   "#050a18");
  bg.addColorStop(0.5, "#080f22");
  bg.addColorStop(1,   "#060b1c");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Subtle vignette edges
  const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.85);
  vig.addColorStop(0, "rgba(0,0,0,0)");
  vig.addColorStop(1, "rgba(0,0,0,0.45)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);

  // ─ Pegs ─
  for (let row = 0; row < rows; row++) {
    const count = row + 2;
    for (let col = 0; col < count; col++) {
      const x = getPegX(row, col, rows);
      const y = getPegY(row, rows);

      // Outer soft glow
      const outerGlow = ctx.createRadialGradient(x, y, PEG_R, x, y, PEG_R + 9);
      outerGlow.addColorStop(0, "rgba(200,170,80,0.10)");
      outerGlow.addColorStop(1, "rgba(200,170,80,0)");
      ctx.beginPath();
      ctx.arc(x, y, PEG_R + 9, 0, Math.PI * 2);
      ctx.fillStyle = outerGlow;
      ctx.fill();

      // Peg body with metallic gradient
      ctx.beginPath();
      ctx.arc(x, y, PEG_R, 0, Math.PI * 2);
      const pg = ctx.createRadialGradient(x - 1.5, y - 1.5, 0.5, x, y, PEG_R);
      pg.addColorStop(0,   "#f0d888");
      pg.addColorStop(0.4, "#c89840");
      pg.addColorStop(0.85,"#8a6020");
      pg.addColorStop(1,   "#604010");
      ctx.fillStyle = pg;
      ctx.fill();

      // Specular highlight
      ctx.beginPath();
      ctx.arc(x - 1.4, y - 1.4, PEG_R * 0.38, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255,248,200,0.55)";
      ctx.fill();
    }
  }

  // ─ Peg flash particles ─
  for (const f of pegFlashes) {
    const progress = f.age / f.maxAge;
    const alpha = (1 - progress) * 0.8;
    const radius = PEG_R + progress * 12;
    const ring = ctx.createRadialGradient(f.x, f.y, PEG_R * 0.5, f.x, f.y, radius);
    ring.addColorStop(0, f.color + Math.floor(alpha * 200).toString(16).padStart(2, "0"));
    ring.addColorStop(1, f.color + "00");
    ctx.beginPath();
    ctx.arc(f.x, f.y, radius, 0, Math.PI * 2);
    ctx.fillStyle = ring;
    ctx.fill();
  }

  // ─ Slot dividers ─
  const numSlots = rows + 1;
  const slotW    = W / numSlots;
  ctx.strokeStyle = "rgba(255,255,255,0.06)";
  ctx.lineWidth   = 1;
  for (let i = 1; i < numSlots; i++) {
    ctx.beginPath();
    ctx.moveTo(slotW * i, H - BOTTOM_PAD + 8);
    ctx.lineTo(slotW * i, H - 10);
    ctx.stroke();
  }

  // ─ Slot buckets ─
  for (let i = 0; i < numSlots; i++) {
    const m      = multipliers[i];
    const color  = multiplierColor(m);
    const glow   = multiplierGlow(m);
    const active = landedSlots.has(i);
    const rx     = slotW * i + 2.5;
    const ry     = H - BOTTOM_PAD + 8;
    const rw     = slotW - 5;
    const rh     = BOTTOM_PAD - 18;

    // Glow halo when active
    if (active) {
      ctx.shadowColor = color;
      ctx.shadowBlur  = 18;
    }

    ctx.beginPath();
    // @ts-ignore
    ctx.roundRect(rx, ry, rw, rh, 5);
    ctx.fillStyle = active ? color + "55" : color + "1a";
    ctx.fill();

    if (active) ctx.shadowBlur = 0;

    ctx.strokeStyle = active ? color : color + "55";
    ctx.lineWidth   = active ? 1.8 : 0.8;
    ctx.stroke();

    // Multiplier label
    const fontSize = numSlots > 13 ? 6.5 : numSlots > 10 ? 7.5 : 9;
    ctx.fillStyle = active ? "#ffffff" : color;
    ctx.font      = `bold ${fontSize}px 'Courier New', monospace`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`${m}x`, rx + rw / 2, ry + rh / 2);
  }

  // ─ Balls ─
  for (const ball of balls) {
    // Smooth trail with tapering width + opacity
    const tLen = ball.trailX.length;
    if (tLen > 1) {
      for (let t = 1; t < tLen; t++) {
        const progress  = t / tLen;
        const alpha     = progress * progress * 0.45;
        const lineWidth = BALL_R * 1.8 * progress;
        if (lineWidth < 0.8) continue;
        ctx.beginPath();
        ctx.moveTo(ball.trailX[t - 1], ball.trailY[t - 1]);
        ctx.lineTo(ball.trailX[t], ball.trailY[t]);
        ctx.strokeStyle = ball.color + Math.floor(alpha * 255).toString(16).padStart(2, "0");
        ctx.lineWidth   = lineWidth;
        ctx.lineCap     = "round";
        ctx.stroke();
      }
    }

    // Outer ambient glow
    const outerR = BALL_R + 10;
    const aGlow  = ctx.createRadialGradient(ball.x, ball.y, BALL_R * 0.4, ball.x, ball.y, outerR);
    aGlow.addColorStop(0, ball.color + "55");
    aGlow.addColorStop(1, ball.color + "00");
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, outerR, 0, Math.PI * 2);
    ctx.fillStyle = aGlow;
    ctx.fill();

    // Ball body
    ctx.save();
    ctx.translate(ball.x, ball.y);
    ctx.rotate(ball.spin);

    ctx.beginPath();
    ctx.arc(0, 0, BALL_R, 0, Math.PI * 2);
    const ballG = ctx.createRadialGradient(-2.5, -2.5, 0.5, 0, 0, BALL_R);
    ballG.addColorStop(0,   "rgba(255,255,255,0.95)");
    ballG.addColorStop(0.25, ball.color + "ee");
    ballG.addColorStop(0.75, ball.color + "bb");
    ballG.addColorStop(1,   ball.color + "77");
    ctx.fillStyle = ballG;
    ctx.fill();

    // Inner rim shadow
    ctx.beginPath();
    ctx.arc(0, 0, BALL_R, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(0,0,0,0.30)";
    ctx.lineWidth   = 1.2;
    ctx.stroke();

    // Specular highlight dot
    ctx.beginPath();
    ctx.arc(-2.2, -2.2, BALL_R * 0.28, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(255,255,255,0.75)";
    ctx.fill();

    ctx.restore();

    // Landing pulse ring
    if (ball.landed && ball.landedAge < 30) {
      const lp = ball.landedAge / 30;
      const ringR = BALL_R + lp * 22;
      const ringA = (1 - lp) * 0.7;
      const lGlow = ctx.createRadialGradient(ball.x, ball.y, BALL_R, ball.x, ball.y, ringR);
      lGlow.addColorStop(0, ball.color + Math.floor(ringA * 255).toString(16).padStart(2, "0"));
      lGlow.addColorStop(1, ball.color + "00");
      ctx.beginPath();
      ctx.arc(ball.x, ball.y, ringR, 0, Math.PI * 2);
      ctx.fillStyle = lGlow;
      ctx.fill();
    }
  }
}

// ─── Component ────────────────────────────────────────────────────────────────
export default function Plinko() {
  const [bet,       setBet]       = useState(5);
  const [ballCount, setBallCount] = useState(1);
  const [rows,      setRows]      = useState<8 | 12 | 16>(8);
  const [risk,      setRisk]      = useState<"low" | "medium" | "high">("medium");
  const [dropping,  setDropping]  = useState(false);
  const [summary,   setSummary]   = useState<{ totalBet: number; totalWin: number; count: number } | null>(null);
  const [landedSlots, setLandedSlots] = useState<Set<number>>(new Set());

  const canvasRef   = useRef<HTMLCanvasElement>(null);
  const ballsRef    = useRef<Ball[]>([]);
  const flashesRef  = useRef<PegFlash[]>([]);
  const rafRef      = useRef<number>(0);
  const frameRef    = useRef<number>(0);
  const queryClient = useQueryClient();
  const { data: player } = useGetPlayer({ query: { queryKey: getGetPlayerQueryKey() } });

  const multipliers = MULTIPLIERS[risk][rows];

  // ── Animation loop ──────────────────────────────────────────────────────────
  const runLoop = useCallback((rowsSnap: number, multiSnap: number[]) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    frameRef.current++;

    // Age and cull peg flash particles
    for (const f of flashesRef.current) f.age++;
    flashesRef.current = flashesRef.current.filter(f => f.age < f.maxAge);

    const activeLanded = new Set<number>();
    let anyActive = false;

    for (const ball of ballsRef.current) {
      if (!ball.landed) {
        stepBall(ball, rowsSnap, flashesRef.current);
        anyActive = true;
      } else {
        ball.landedAge++;
        if (ball.landedAge < 35) anyActive = true; // keep looping for landing pulse
      }
      if (ball.landed) activeLanded.add(ball.slot);
    }

    drawFrame(ctx, rowsSnap, multiSnap, ballsRef.current, activeLanded, flashesRef.current, frameRef.current);
    setLandedSlots(new Set(activeLanded));

    if (anyActive || flashesRef.current.length > 0) {
      rafRef.current = requestAnimationFrame(() => runLoop(rowsSnap, multiSnap));
    } else {
      const totalWin = ballsRef.current.reduce((s, b) => s + b.winAmount, 0);
      const totalBet = ballsRef.current.reduce((s, b) => s + b.betAmount, 0);
      setSummary({ totalBet, totalWin, count: ballsRef.current.length });
      setDropping(false);
      queryClient.invalidateQueries({ queryKey: getGetPlayerQueryKey() });
      queryClient.invalidateQueries({ queryKey: getGetHistoryQueryKey() });
    }
  }, [queryClient]);

  // ── Drop handler ────────────────────────────────────────────────────────────
  const handleDrop = useCallback(async () => {
    if (dropping || !player) return;
    const totalBet = bet * ballCount;
    if (totalBet > player.balance || totalBet <= 0) return;

    setDropping(true);
    setSummary(null);
    setLandedSlots(new Set());
    ballsRef.current  = [];
    flashesRef.current = [];
    frameRef.current   = 0;

    cancelAnimationFrame(rafRef.current);

    // Clear canvas
    const canvas = canvasRef.current;
    if (canvas) {
      const ctx = canvas.getContext("2d");
      if (ctx) drawFrame(ctx, rows, multipliers, [], new Set(), [], 0);
    }

    const rowsSnap  = rows;
    const multiSnap = multipliers;
    const betSnap   = bet;

    try {
      const results = await Promise.all(
        Array.from({ length: ballCount }, () =>
          fetch("/api/games/plinko/drop", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ amount: betSnap, rows: rowsSnap, risk }),
          }).then(r => r.json())
        )
      );

      const valid = results.filter(r => r.path && Array.isArray(r.path));
      if (valid.length === 0) { setDropping(false); return; }

      // Stagger balls so they don't all start at the same height
      ballsRef.current = valid.map((r, i) => makeBall(i, r, betSnap, i));
      rafRef.current = requestAnimationFrame(() => runLoop(rowsSnap, multiSnap));
    } catch {
      setDropping(false);
    }
  }, [dropping, player, bet, ballCount, rows, risk, multipliers, runLoop]);

  // ── Init canvas when rows change ────────────────────────────────────────────
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.width  = W;
    canvas.height = getBoardH(rows);
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    drawFrame(ctx, rows, multipliers, [], new Set(), [], 0);
  }, [rows, multipliers]);

  useEffect(() => () => cancelAnimationFrame(rafRef.current), []);

  // ── Derived state ───────────────────────────────────────────────────────────
  const totalBet   = bet * ballCount;
  const canAfford  = !player || totalBet <= player.balance;
  const netPnL     = summary ? summary.totalWin - summary.totalBet : 0;
  const pnlPositive = netPnL >= 0;

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      {/* Title */}
      <div className="text-center">
        <h1
          className="text-3xl font-bold mb-1"
          style={{ fontFamily: "var(--app-font-serif)", color: "hsl(var(--primary))" }}
        >
          Plinko
        </h1>
        <p className="text-sm" style={{ color: "hsl(var(--muted-foreground))" }}>
          Drop balls and watch physics decide your fate
        </p>
      </div>

      {/* Canvas board */}
      <div
        className="rounded-2xl border border-border overflow-hidden"
        style={{ background: "#050a18", boxShadow: "0 0 40px rgba(0,0,0,0.6)" }}
      >
        <canvas
          ref={canvasRef}
          width={W}
          height={getBoardH(rows)}
          style={{ display: "block", width: "100%", height: "auto" }}
        />
      </div>

      {/* Result summary */}
      <AnimatePresence mode="wait">
        {summary && !dropping && (
          <motion.div
            key="summary"
            initial={{ opacity: 0, y: -10, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 300, damping: 25 }}
            className="rounded-xl border p-3 text-center"
            style={{
              borderColor: pnlPositive ? "hsl(150 80% 35%)" : "hsl(0 72% 40%)",
              background:  pnlPositive ? "hsl(150 80% 8% / 0.4)" : "hsl(0 72% 8% / 0.4)",
              boxShadow:   pnlPositive
                ? "0 0 20px rgba(80,200,120,0.15)"
                : "0 0 20px rgba(220,60,60,0.15)",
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
              <motion.span
                className="font-bold text-lg"
                initial={{ scale: 0.8 }}
                animate={{ scale: [1.2, 1.0] }}
                transition={{ type: "spring", stiffness: 400, damping: 15 }}
                style={{ color: pnlPositive ? "hsl(150 80% 55%)" : "hsl(0 72% 55%)" }}
              >
                {pnlPositive ? "+" : ""}{netPnL.toFixed(2)}
              </motion.span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Controls */}
      <div className="rounded-xl border border-border bg-card p-4 space-y-4">
        <div className="grid grid-cols-2 gap-4">

          {/* Rows selector */}
          <div>
            <label
              className="text-xs uppercase tracking-wider mb-2 block"
              style={{ color: "hsl(var(--muted-foreground))" }}
            >Rows</label>
            <div className="flex gap-1.5">
              {([8, 12, 16] as const).map(r => (
                <button
                  key={r}
                  onClick={() => { setRows(r); setSummary(null); setLandedSlots(new Set()); }}
                  disabled={dropping}
                  className="flex-1 py-1.5 rounded-lg border text-sm font-semibold transition-all disabled:opacity-40"
                  style={{
                    borderColor: rows === r ? "hsl(var(--primary))"     : "hsl(var(--border))",
                    background:  rows === r ? "hsl(var(--primary) / 0.15)" : "transparent",
                    color:       rows === r ? "hsl(var(--primary))"     : "hsl(var(--muted-foreground))",
                  }}
                >{r}</button>
              ))}
            </div>
          </div>

          {/* Risk selector */}
          <div>
            <label
              className="text-xs uppercase tracking-wider mb-2 block"
              style={{ color: "hsl(var(--muted-foreground))" }}
            >Risk</label>
            <div className="flex gap-1.5">
              {(["low", "medium", "high"] as const).map(r => {
                const c = { low: "hsl(150 80% 40%)", medium: "hsl(45 85% 55%)", high: "hsl(0 80% 50%)" }[r];
                return (
                  <button
                    key={r}
                    onClick={() => { setRisk(r); setSummary(null); setLandedSlots(new Set()); }}
                    disabled={dropping}
                    className="flex-1 py-1.5 rounded-lg border text-xs font-semibold capitalize transition-all disabled:opacity-40"
                    style={{
                      borderColor: risk === r ? c : "hsl(var(--border))",
                      background:  risk === r ? c + "22" : "transparent",
                      color:       risk === r ? c : "hsl(var(--muted-foreground))",
                    }}
                  >{r}</button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          {/* Bet amount */}
          <div>
            <label
              className="text-xs uppercase tracking-wider mb-1.5 block"
              style={{ color: "hsl(var(--muted-foreground))" }}
            >Bet per Ball</label>
            <div className="flex gap-1 mb-1.5">
              {[1, 5, 10, 25].map(v => (
                <button
                  key={v}
                  onClick={() => setBet(v)}
                  disabled={dropping}
                  className={`flex-1 py-1 rounded text-xs border font-medium disabled:opacity-40 transition-all ${
                    bet === v
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border text-muted-foreground"
                  }`}
                >${v}</button>
              ))}
            </div>
            <input
              type="number"
              min={1}
              max={player?.balance ?? 9999}
              value={bet}
              onChange={e => setBet(Math.max(1, Number(e.target.value)))}
              disabled={dropping}
              className="w-full bg-background border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary/50 disabled:opacity-50"
            />
          </div>

          {/* Balls per drop */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label
                className="text-xs uppercase tracking-wider"
                style={{ color: "hsl(var(--muted-foreground))" }}
              >Balls per Drop</label>
              <span className="text-xs font-bold" style={{ color: "hsl(var(--primary))" }}>
                {ballCount}
              </span>
            </div>
            <input
              type="range"
              min={1}
              max={100}
              value={ballCount}
              onChange={e => setBallCount(Number(e.target.value))}
              disabled={dropping}
              className="w-full accent-primary mb-1.5 disabled:opacity-50"
            />
            <div className="flex gap-1">
              {[1, 5, 10, 25, 50, 100].map(v => (
                <button
                  key={v}
                  onClick={() => setBallCount(v)}
                  disabled={dropping}
                  className={`flex-1 py-0.5 rounded text-xs border disabled:opacity-40 transition-all ${
                    ballCount === v
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border text-muted-foreground"
                  }`}
                >{v}</button>
              ))}
            </div>
          </div>
        </div>

        {/* Total bet warning */}
        {ballCount > 1 && (
          <div className="text-center text-xs" style={{ color: "hsl(var(--muted-foreground))" }}>
            Total bet:{" "}
            <span
              className="font-semibold"
              style={{ color: canAfford ? "hsl(var(--foreground))" : "hsl(0 72% 55%)" }}
            >
              ${totalBet.toFixed(2)}
            </span>
            {!canAfford && " — insufficient balance"}
          </div>
        )}

        {/* Drop button */}
        <motion.button
          onClick={handleDrop}
          disabled={dropping || !player || !canAfford}
          whileTap={(!dropping && player && canAfford) ? { scale: 0.97 } : {}}
          className="w-full py-3 rounded-xl font-bold text-lg disabled:opacity-50 transition-colors"
          style={{
            background: dropping ? "hsl(228 50% 18%)" : "hsl(var(--primary))",
            color: "hsl(var(--primary-foreground))",
            boxShadow: dropping ? "none" : "0 0 20px hsl(var(--primary) / 0.35)",
          }}
        >
          {dropping
            ? `Dropping ${ballCount} ball${ballCount > 1 ? "s" : ""}…`
            : `Drop ${ballCount > 1 ? `${ballCount} Balls` : "Ball"}`
          }
        </motion.button>
      </div>
    </div>
  );
}
