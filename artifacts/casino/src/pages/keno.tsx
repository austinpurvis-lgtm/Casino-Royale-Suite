import { useState } from "react";
import { usePlayKeno, useGetPlayer, getGetPlayerQueryKey, getGetHistoryQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";

export default function Keno() {
  const [bet, setBet] = useState(5);
  const [picks, setPicks] = useState<Set<number>>(new Set());
  const [result, setResult] = useState<any>(null);
  const [playing, setPlaying] = useState(false);
  const queryClient = useQueryClient();
  const { data: player } = useGetPlayer({ query: { queryKey: getGetPlayerQueryKey() } });

  const kenoMutation = usePlayKeno({
    mutation: {
      onSuccess: (data) => {
        setResult(data);
        setPlaying(false);
        queryClient.invalidateQueries({ queryKey: getGetPlayerQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetHistoryQueryKey() });
      },
      onError: () => setPlaying(false),
    },
  });

  const togglePick = (n: number) => {
    if (result) return;
    setPicks((prev) => {
      const next = new Set(prev);
      if (next.has(n)) { next.delete(n); return next; }
      if (next.size >= 10) return prev;
      next.add(n);
      return next;
    });
  };

  const handlePlay = () => {
    if (picks.size === 0) return;
    setPlaying(true);
    setResult(null);
    kenoMutation.mutate({ data: { amount: bet, picks: [...picks] } });
  };

  const handleReset = () => {
    setPicks(new Set());
    setResult(null);
  };

  const isDrawn = (n: number) => result?.drawn?.includes(n);
  const isMatch = (n: number) => result?.matches?.includes(n);
  const isPick = (n: number) => picks.has(n);

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="text-center">
        <h1 className="text-3xl font-bold mb-1" style={{ fontFamily: "var(--app-font-serif)", color: "hsl(var(--primary))" }}>Keno</h1>
        <p className="text-muted-foreground text-sm">Pick up to 10 numbers from 1–80</p>
      </div>

      <div className="rounded-2xl border border-border bg-card p-4" style={{ background: "linear-gradient(135deg, hsl(228 60% 4%), hsl(150 40% 4%))" }}>
        <div className="grid grid-cols-10 gap-1.5">
          {Array.from({ length: 80 }, (_, i) => i + 1).map((n) => {
            const match = isMatch(n);
            const drawn = isDrawn(n);
            const picked = isPick(n);
            let bg = "transparent";
            let border = "hsl(var(--border))";
            let color = "hsl(var(--muted-foreground))";
            if (match) { bg = "hsl(150 80% 35%)"; border = "hsl(150 80% 50%)"; color = "white"; }
            else if (drawn && result) { bg = "hsl(0 60% 20%)"; border = "hsl(0 60% 35%)"; color = "hsl(var(--muted-foreground))"; }
            else if (picked) { bg = "hsl(var(--primary) / 0.2)"; border = "hsl(var(--primary))"; color = "hsl(var(--primary))"; }

            return (
              <motion.button key={n}
                onClick={() => togglePick(n)}
                animate={playing && drawn ? { scale: [1, 1.3, 1] } : {}}
                transition={{ delay: Math.random() * 0.5 }}
                className="h-7 rounded text-xs font-semibold border transition-all"
                style={{ background: bg, borderColor: border, color }}
              >{n}</motion.button>
            );
          })}
        </div>
        <div className="flex justify-between items-center mt-3 text-xs text-muted-foreground">
          <span>{picks.size}/10 picked</span>
          {result && <span style={{ color: result.winAmount > 0 ? "hsl(150 80% 50%)" : "hsl(var(--destructive))" }}>
            {result.matchCount} matches {result.winAmount > 0 ? `— +$${result.winAmount.toFixed(2)}` : "— No win"}
          </span>}
        </div>
      </div>

      <div className="rounded-xl border border-border bg-card p-4 space-y-3">
        <div className="flex items-center gap-3">
          <label className="text-xs text-muted-foreground uppercase tracking-wider">Bet $</label>
          <input type="number" min={1} max={player?.balance ?? 100} value={bet}
            onChange={(e) => setBet(Math.max(1, Number(e.target.value)))}
            className="w-24 bg-background border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none"
          />
          <div className="flex gap-1">
            {[1, 5, 10, 25].map((v) => (
              <button key={v} onClick={() => setBet(v)}
                className={`px-2 py-1 rounded text-xs border ${bet === v ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground"}`}
              >${v}</button>
            ))}
            <button
              onClick={() => setBet(Math.floor(player?.balance ?? 1))}
              disabled={!player || (player?.balance ?? 0) < 1}
              className="px-2 py-1 rounded text-xs border border-red-700 text-red-400 hover:bg-red-900/20 disabled:opacity-40 transition-colors font-bold"
            >🔥 Max</button>
          </div>
        </div>
        <div className="flex gap-3">
          {result ? (
            <button onClick={handleReset} className="flex-1 py-3 rounded-xl font-bold border border-border text-foreground hover:bg-card/80 transition-colors">
              Pick Again
            </button>
          ) : (
            <button onClick={handlePlay} disabled={picks.size === 0 || playing || !player || bet > player.balance}
              className="flex-1 py-3 rounded-xl font-bold disabled:opacity-50"
              style={{ background: "hsl(var(--primary))", color: "hsl(var(--primary-foreground))" }}
            >
              {playing ? "Drawing..." : `Play (${picks.size} numbers)`}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
