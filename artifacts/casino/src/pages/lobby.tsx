import { useGetPlayer, useGetHistory, useResetPlayer, getGetPlayerQueryKey, getGetHistoryQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";

export default function Lobby() {
  const queryClient = useQueryClient();
  const { data: player } = useGetPlayer({ query: { queryKey: getGetPlayerQueryKey() } });
  const { data: history = [] } = useGetHistory({ query: { queryKey: getGetHistoryQueryKey() } });

  const resetMutation = useResetPlayer({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetPlayerQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetHistoryQueryKey() });
      },
    },
  });

  const isBroke = player && player.balance < 1;
  const netPnL = player ? player.totalWon - player.totalLost : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold" style={{ color: "hsl(var(--foreground))" }}>Dashboard</h1>
        <p className="text-sm mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
          Pick a game from the sidebar to start playing
        </p>
      </div>

      <AnimatePresence>
        {isBroke && (
          <motion.div
            initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}
            className="rounded-xl p-4 border"
            style={{ background: "hsl(0 72% 10%)", borderColor: "hsl(0 72% 30%)" }}
          >
            <div className="font-semibold mb-1" style={{ color: "hsl(0 72% 65%)" }}>You've run out of chips</div>
            <p className="text-sm mb-3" style={{ color: "hsl(var(--muted-foreground))" }}>
              Your balance is empty. Reset to start fresh with $1,000.
            </p>
            <button
              onClick={() => resetMutation.mutate({})}
              disabled={resetMutation.isPending}
              className="px-4 py-1.5 rounded-lg text-sm font-semibold disabled:opacity-50"
              style={{ background: "hsl(var(--primary))", color: "white" }}
            >
              Reset to $1,000
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Stats */}
      {player && (
        <div className="grid grid-cols-2 gap-3">
          {[
            { label: "Balance", value: `$${player.balance.toFixed(2)}`, color: player.balance < 50 ? "hsl(0 72% 51%)" : "hsl(var(--primary))" },
            { label: "Net P&L", value: `${netPnL >= 0 ? "+" : ""}$${netPnL.toFixed(2)}`, color: netPnL >= 0 ? "hsl(var(--primary))" : "hsl(0 72% 51%)" },
            { label: "Total Won", value: `$${player.totalWon.toFixed(2)}`, color: "hsl(var(--foreground))" },
            { label: "Games Played", value: player.gamesPlayed.toString(), color: "hsl(var(--foreground))" },
          ].map((stat) => (
            <div key={stat.label} className="rounded-xl p-4 border" style={{ background: "hsl(var(--card))", borderColor: "hsl(var(--border))" }}>
              <div className="text-xs uppercase tracking-wider mb-1" style={{ color: "hsl(var(--muted-foreground))" }}>{stat.label}</div>
              <div className="text-lg font-bold tabular-nums" style={{ color: stat.color }}>{stat.value}</div>
            </div>
          ))}
        </div>
      )}

      {/* Recent history */}
      {history.length > 0 && (
        <div className="rounded-xl border" style={{ background: "hsl(var(--card))", borderColor: "hsl(var(--border))" }}>
          <div className="px-4 pt-4 pb-3 border-b" style={{ borderColor: "hsl(var(--border))" }}>
            <h2 className="text-sm font-semibold" style={{ color: "hsl(var(--foreground))" }}>Recent Activity</h2>
          </div>
          <div className="divide-y" style={{ borderColor: "hsl(var(--border))" }}>
            {history.slice(0, 12).map((h) => {
              const won = h.winAmount > h.betAmount;
              const push = h.winAmount === h.betAmount && h.winAmount > 0;
              const delta = h.winAmount - h.betAmount;
              return (
                <div key={h.id} className="flex items-center px-4 py-2.5 gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate" style={{ color: "hsl(var(--foreground))" }}>{h.game}</div>
                    <div className="text-xs truncate" style={{ color: "hsl(var(--muted-foreground))" }}>{h.outcome}</div>
                  </div>
                  <div className="text-sm font-semibold tabular-nums shrink-0"
                    style={{ color: push ? "hsl(var(--muted-foreground))" : won ? "hsl(var(--primary))" : "hsl(0 72% 51%)" }}>
                    {push ? "Push" : `${delta >= 0 ? "+" : ""}$${delta.toFixed(2)}`}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {history.length === 0 && player && (
        <div className="rounded-xl border p-8 text-center" style={{ background: "hsl(var(--card))", borderColor: "hsl(var(--border))" }}>
          <div className="text-3xl mb-2">🎲</div>
          <div className="text-sm" style={{ color: "hsl(var(--muted-foreground))" }}>No games played yet — pick one from the sidebar!</div>
        </div>
      )}
    </div>
  );
}
