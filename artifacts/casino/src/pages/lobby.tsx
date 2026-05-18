import { useState } from "react";
import { useListGames, useGetPlayer, useGetHistory, useResetPlayer, getGetPlayerQueryKey, getGetHistoryQueryKey } from "@workspace/api-client-react";
import { useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { motion } from "framer-motion";

const GAME_ICONS: Record<string, string> = {
  slots: "🎰",
  blackjack: "🃏",
  roulette: "🎡",
  videopoker: "♠",
  dice: "🎲",
  baccarat: "🎴",
  war: "⚔",
  coinflip: "🪙",
  hilo: "↕",
  keno: "🔢",
};

const CATEGORY_COLORS: Record<string, string> = {
  Cards: "hsl(var(--primary))",
  Dice: "hsl(150 80% 40%)",
  Wheel: "hsl(var(--accent))",
  Instant: "hsl(200 80% 50%)",
};

export default function Lobby() {
  const [search, setSearch] = useState("");
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();
  const { data: games = [] } = useListGames();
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

  const filtered = games.filter((g) =>
    g.name.toLowerCase().includes(search.toLowerCase()) ||
    g.category.toLowerCase().includes(search.toLowerCase())
  );

  const categories = [...new Set(filtered.map((g) => g.category))];
  const isBroke = player && player.balance < 1;

  return (
    <div className="space-y-8">
      {isBroke && (
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          className="rounded-xl border border-destructive/50 bg-destructive/10 p-6 text-center"
        >
          <div className="text-2xl font-bold mb-2" style={{ fontFamily: "var(--app-font-serif)", color: "hsl(var(--destructive))" }}>
            You're Broke!
          </div>
          <p className="text-muted-foreground mb-4">Your balance has hit zero. Start fresh with $1,000?</p>
          <button
            onClick={() => resetMutation.mutate({})}
            className="px-6 py-2 rounded-lg font-semibold transition-all"
            style={{ background: "hsl(var(--primary))", color: "hsl(var(--primary-foreground))" }}
          >
            Reset Balance to $1,000
          </button>
        </motion.div>
      )}

      <div className="text-center space-y-2">
        <h1 className="text-4xl font-bold tracking-widest" style={{ fontFamily: "var(--app-font-serif)", color: "hsl(var(--primary))" }}>
          ROYAL FLUSH CASINO
        </h1>
        <p className="text-muted-foreground">Choose your game and test your luck</p>
      </div>

      {player && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: "Balance", value: `$${player.balance.toFixed(2)}`, color: "hsl(var(--primary))" },
            { label: "Total Won", value: `$${player.totalWon.toFixed(2)}`, color: "hsl(150 80% 40%)" },
            { label: "Total Lost", value: `$${player.totalLost.toFixed(2)}`, color: "hsl(var(--destructive))" },
            { label: "Games Played", value: player.gamesPlayed.toString(), color: "hsl(200 80% 50%)" },
          ].map((stat) => (
            <div key={stat.label} className="rounded-xl border border-border bg-card p-4 text-center">
              <div className="text-xs text-muted-foreground uppercase tracking-wider mb-1">{stat.label}</div>
              <div className="text-xl font-bold" style={{ color: stat.color }}>{stat.value}</div>
            </div>
          ))}
        </div>
      )}

      <div className="relative">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search games..."
          className="w-full px-4 py-3 rounded-xl border border-border bg-card text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
        />
      </div>

      <div className="space-y-8">
        {categories.map((cat) => (
          <div key={cat}>
            <div className="flex items-center gap-3 mb-4">
              <div className="h-px flex-1 bg-border/40" />
              <span className="text-xs font-semibold uppercase tracking-widest px-3" style={{ color: CATEGORY_COLORS[cat] || "hsl(var(--primary))" }}>
                {cat}
              </span>
              <div className="h-px flex-1 bg-border/40" />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filtered.filter((g) => g.category === cat).map((game, i) => (
                <motion.button
                  key={game.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.05 }}
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.97 }}
                  onClick={() => navigate(`/${game.id}`)}
                  className="rounded-xl border border-border bg-card text-left p-5 hover:border-primary/50 transition-all group"
                >
                  <div className="text-3xl mb-3">{GAME_ICONS[game.id] || "🎮"}</div>
                  <div className="font-semibold text-foreground group-hover:text-primary transition-colors" style={{ fontFamily: "var(--app-font-serif)" }}>
                    {game.name}
                  </div>
                  <div className="text-xs text-muted-foreground mt-1 line-clamp-2">{game.description}</div>
                  <div className="flex items-center justify-between mt-3 pt-3 border-t border-border/40">
                    <span className="text-xs text-muted-foreground">Min: ${game.minBet}</span>
                    <span className="text-xs" style={{ color: CATEGORY_COLORS[game.category] || "hsl(var(--primary))" }}>
                      House: {game.houseEdge}
                    </span>
                  </div>
                </motion.button>
              ))}
            </div>
          </div>
        ))}
      </div>

      {history.length > 0 && (
        <div className="rounded-xl border border-border bg-card p-5">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground mb-4">Recent History</h3>
          <div className="space-y-2 max-h-60 overflow-y-auto">
            {history.slice(0, 10).map((h) => (
              <div key={h.id} className="flex items-center justify-between text-sm py-1 border-b border-border/30 last:border-0">
                <span className="text-muted-foreground">{h.game}</span>
                <span className="text-muted-foreground text-xs">{h.outcome}</span>
                <span style={{ color: h.winAmount > 0 ? "hsl(150 80% 40%)" : "hsl(var(--destructive))" }}>
                  {h.winAmount > 0 ? `+$${h.winAmount.toFixed(2)}` : `-$${h.betAmount.toFixed(2)}`}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
