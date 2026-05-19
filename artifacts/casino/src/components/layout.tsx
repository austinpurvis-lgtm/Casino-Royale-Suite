import { useState, useEffect } from "react";
import { useGetPlayer, useListGames, getGetPlayerQueryKey, useClaimDailyBonus } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";

const BONUS_COOLDOWN_MS = 24 * 60 * 60 * 1000;
const BONUS_AMOUNT = 250;

function useDailyBonus(lastDailyBonus?: string | null) {
  const [secondsLeft, setSecondsLeft] = useState(0);

  useEffect(() => {
    const compute = () => {
      if (!lastDailyBonus) { setSecondsLeft(0); return; }
      const elapsed = Date.now() - new Date(lastDailyBonus).getTime();
      const remaining = Math.max(0, Math.ceil((BONUS_COOLDOWN_MS - elapsed) / 1000));
      setSecondsLeft(remaining);
    };
    compute();
    const t = setInterval(compute, 1000);
    return () => clearInterval(t);
  }, [lastDailyBonus]);

  const available = secondsLeft === 0;
  const hh = String(Math.floor(secondsLeft / 3600)).padStart(2, "0");
  const mm = String(Math.floor((secondsLeft % 3600) / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");
  const countdown = `${hh}:${mm}:${ss}`;

  return { available, countdown, secondsLeft };
}

const GAME_ICONS: Record<string, string> = {
  slots: "🎰",
  blackjack: "🃏",
  roulette: "🎡",
  poker: "♠️",
  dice: "🎲",
  baccarat: "🎴",
  war: "⚔️",
  coinflip: "🪙",
  hilo: "↕️",
  keno: "🔢",
  plinko: "⬇️",
  videopoker: "🂱",
  crash: "🚀",
  wheel: "🎠",
  dragontiger: "🐉",
  sicbo: "🎯",
};

const CATEGORY_ORDER = ["Instant", "Cards", "Dice", "Wheel"];

interface SidebarProps {
  player: { balance: number; lastDailyBonus?: string | null } | undefined;
  games: Array<{ id: string; name: string; category: string }>;
  location: string;
  search: string;
  setSearch: (v: string) => void;
  setSidebarOpen: (v: boolean) => void;
  bonusAvailable: boolean;
  countdown: string;
  bonusClaimed: boolean;
  claimMutation: { mutate: () => void; isPending: boolean };
  balanceColor: string;
}

function SidebarContent({
  player,
  games,
  location,
  search,
  setSearch,
  setSidebarOpen,
  bonusAvailable,
  countdown,
  bonusClaimed,
  claimMutation,
  balanceColor,
}: SidebarProps) {
  const balance = player?.balance ?? 0;

  const filtered = games.filter((g) =>
    g.name.toLowerCase().includes(search.toLowerCase())
  );
  const categories = CATEGORY_ORDER.filter((c) => filtered.some((g) => g.category === c));

  return (
    <div className="flex flex-col h-full">
      <div className="px-5 pt-6 pb-4 border-b shrink-0" style={{ borderColor: "hsl(var(--sidebar-border))" }}>
        <Link href="/" onClick={() => setSidebarOpen(false)}>
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg flex items-center justify-center text-sm font-bold"
              style={{ background: "hsl(var(--primary))", color: "white" }}>R</div>
            <span className="font-bold text-base tracking-wide" style={{ color: "hsl(var(--foreground))" }}>
              Royal Flush
            </span>
          </div>
        </Link>

        <div className="mt-4 rounded-lg px-3 py-2.5" style={{ background: "hsl(222 16% 6%)" }}>
          <div className="text-xs uppercase tracking-widest mb-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>Balance</div>
          <motion.div
            key={player?.balance}
            initial={{ opacity: 0.5 }}
            animate={{ opacity: 1 }}
            className="text-xl font-bold tabular-nums"
            style={{ color: balanceColor }}
          >
            ${balance.toFixed(2)}
          </motion.div>
        </div>
      </div>

      <div className="px-4 pt-3 pb-2 shrink-0">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search games…"
          className="w-full text-sm px-3 py-1.5 rounded-md focus:outline-none"
          style={{
            background: "hsl(222 16% 6%)",
            border: "1px solid hsl(var(--sidebar-border))",
            color: "hsl(var(--foreground))",
          }}
        />
      </div>

      <nav className="flex-1 overflow-y-auto px-3 pb-2">
        {categories.map((cat) => (
          <div key={cat} className="mb-1">
            <div className="px-2 pt-3 pb-1">
              <span className="text-[10px] font-semibold uppercase tracking-widest" style={{ color: "hsl(var(--muted-foreground))" }}>
                {cat}
              </span>
            </div>
            {filtered.filter((g) => g.category === cat).map((game) => {
              const active = location === `/${game.id}`;
              return (
                <Link key={game.id} href={`/${game.id}`} onClick={() => setSidebarOpen(false)}>
                  <div
                    className="flex items-center gap-2.5 px-2 py-1.5 rounded-md cursor-pointer transition-all text-sm"
                    style={{
                      background: active ? "hsl(var(--primary) / 0.12)" : "transparent",
                      color: active ? "hsl(var(--primary))" : "hsl(var(--muted-foreground))",
                      fontWeight: active ? 600 : 400,
                    }}
                    onMouseEnter={(e) => {
                      if (!active) (e.currentTarget as HTMLDivElement).style.background = "hsl(222 10% 12%)";
                    }}
                    onMouseLeave={(e) => {
                      if (!active) (e.currentTarget as HTMLDivElement).style.background = "transparent";
                    }}
                  >
                    <span className="text-base w-5 text-center">{GAME_ICONS[game.id] || "🎮"}</span>
                    <span>{game.name}</span>
                  </div>
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="px-3 pb-4 pt-2 border-t shrink-0" style={{ borderColor: "hsl(var(--sidebar-border))" }}>
        <AnimatePresence mode="wait">
          {bonusClaimed ? (
            <motion.div
              key="claimed"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="rounded-lg px-3 py-2.5 text-center"
              style={{ background: "hsl(160 60% 15% / 0.4)", border: "1px solid hsl(160 60% 30% / 0.5)" }}
            >
              <div className="text-emerald-400 font-bold text-sm">+${BONUS_AMOUNT} claimed!</div>
              <div className="text-emerald-600 text-xs mt-0.5">Come back tomorrow</div>
            </motion.div>
          ) : bonusAvailable ? (
            <motion.button
              key="available"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => claimMutation.mutate()}
              disabled={claimMutation.isPending}
              className="w-full rounded-lg px-3 py-2.5 text-sm font-bold transition-all disabled:opacity-60"
              style={{
                background: "linear-gradient(135deg, hsl(160 60% 28%), hsl(160 60% 20%))",
                border: "1px solid hsl(160 60% 36% / 0.6)",
                color: "hsl(160 80% 70%)",
                boxShadow: "0 0 12px hsl(160 60% 30% / 0.25)",
              }}
            >
              <div className="flex items-center justify-center gap-1.5">
                <span>🎁</span>
                <span>{claimMutation.isPending ? "Claiming…" : `Claim $${BONUS_AMOUNT} Bonus`}</span>
              </div>
              <div className="text-[10px] font-normal mt-0.5 opacity-70">Daily free chips</div>
            </motion.button>
          ) : (
            <motion.div
              key="cooldown"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="rounded-lg px-3 py-2.5"
              style={{ background: "hsl(222 16% 6%)", border: "1px solid hsl(var(--sidebar-border))" }}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] uppercase tracking-widest font-semibold" style={{ color: "hsl(var(--muted-foreground))" }}>
                  Daily Bonus
                </span>
                <span className="text-[10px]" style={{ color: "hsl(var(--muted-foreground))" }}>⏱</span>
              </div>
              <div className="font-mono text-sm font-bold tabular-nums" style={{ color: "hsl(var(--muted-foreground))" }}>
                {countdown}
              </div>
              <div className="text-[10px] mt-0.5" style={{ color: "hsl(var(--muted-foreground))" }}>
                until next $250 bonus
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}

export function Layout({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const { data: player } = useGetPlayer({ query: { queryKey: getGetPlayerQueryKey() } });
  const { data: games = [] } = useListGames();
  const [location] = useLocation();
  const [search, setSearch] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [bonusClaimed, setBonusClaimed] = useState(false);

  const { available: bonusAvailable, countdown } = useDailyBonus(player?.lastDailyBonus);

  const claimMutation = useClaimDailyBonus({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetPlayerQueryKey() });
        setBonusClaimed(true);
        setTimeout(() => setBonusClaimed(false), 3000);
      },
    },
  });

  const balance = player?.balance ?? 0;
  const balanceColor = balance < 50 ? "hsl(0 72% 51%)" : balance < 200 ? "hsl(38 92% 50%)" : "hsl(160 60% 40%)";

  const sidebarProps: SidebarProps = {
    player,
    games,
    location,
    search,
    setSearch,
    setSidebarOpen,
    bonusAvailable,
    countdown,
    bonusClaimed,
    claimMutation,
    balanceColor,
  };

  return (
    <div className="flex h-screen overflow-hidden" style={{ fontFamily: "var(--app-font-sans)" }}>
      <aside
        className="hidden md:flex flex-col w-56 shrink-0 border-r h-full"
        style={{ background: "hsl(var(--sidebar))", borderColor: "hsl(var(--sidebar-border))" }}
      >
        <SidebarContent {...sidebarProps} />
      </aside>

      <AnimatePresence>
        {sidebarOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 z-40 md:hidden"
              style={{ background: "rgba(0,0,0,0.6)" }}
              onClick={() => setSidebarOpen(false)}
            />
            <motion.aside
              initial={{ x: -224 }} animate={{ x: 0 }} exit={{ x: -224 }}
              transition={{ type: "spring", stiffness: 300, damping: 30 }}
              className="fixed left-0 top-0 bottom-0 z-50 w-56 md:hidden border-r flex flex-col"
              style={{ background: "hsl(var(--sidebar))", borderColor: "hsl(var(--sidebar-border))" }}
            >
              <SidebarContent {...sidebarProps} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        <header className="md:hidden flex items-center gap-3 px-4 h-12 border-b shrink-0"
          style={{ background: "hsl(var(--sidebar))", borderColor: "hsl(var(--sidebar-border))" }}>
          <button onClick={() => setSidebarOpen(true)} className="text-muted-foreground hover:text-foreground p-1 rounded">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="18" x2="21" y2="18" />
            </svg>
          </button>
          <span className="font-bold text-sm flex-1">Royal Flush</span>
          <span className="text-sm font-bold tabular-nums" style={{ color: balanceColor }}>${balance.toFixed(2)}</span>
        </header>

        <main className="flex-1 overflow-y-auto">
          <div className="max-w-2xl mx-auto px-4 py-8">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
