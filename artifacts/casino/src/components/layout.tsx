import { useState } from "react";
import { useGetPlayer, useListGames, getGetPlayerQueryKey } from "@workspace/api-client-react";
import { Link, useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";

const GAME_ICONS: Record<string, string> = {
  slots: "🎰",
  blackjack: "🃏",
  roulette: "🎡",
  videopoker: "♠️",
  dice: "🎲",
  baccarat: "🎴",
  war: "⚔️",
  coinflip: "🪙",
  hilo: "↕️",
  keno: "🔢",
  plinko: "⬇️",
};

const CATEGORY_ORDER = ["Instant", "Cards", "Dice", "Wheel"];

export function Layout({ children }: { children: React.ReactNode }) {
  const { data: player } = useGetPlayer({ query: { queryKey: getGetPlayerQueryKey() } });
  const { data: games = [] } = useListGames();
  const [location] = useLocation();
  const [search, setSearch] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const filtered = games.filter((g) =>
    g.name.toLowerCase().includes(search.toLowerCase())
  );

  const categories = CATEGORY_ORDER.filter((c) => filtered.some((g) => g.category === c));

  const balance = player?.balance ?? 0;
  const balanceColor = balance < 50 ? "hsl(0 72% 51%)" : balance < 200 ? "hsl(38 92% 50%)" : "hsl(160 60% 40%)";

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className="px-5 pt-6 pb-4 border-b" style={{ borderColor: "hsl(var(--sidebar-border))" }}>
        <Link href="/" onClick={() => setSidebarOpen(false)}>
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg flex items-center justify-center text-sm font-bold"
              style={{ background: "hsl(var(--primary))", color: "white" }}>R</div>
            <span className="font-bold text-base tracking-wide" style={{ color: "hsl(var(--foreground))" }}>
              Royal Flush
            </span>
          </div>
        </Link>

        {/* Balance */}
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

      {/* Search */}
      <div className="px-4 pt-3 pb-2">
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

      {/* Game list */}
      <nav className="flex-1 overflow-y-auto px-3 pb-4">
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
    </div>
  );

  return (
    <div className="flex h-screen overflow-hidden" style={{ fontFamily: "var(--app-font-sans)" }}>
      {/* Desktop sidebar */}
      <aside
        className="hidden md:flex flex-col w-56 shrink-0 border-r h-full"
        style={{ background: "hsl(var(--sidebar))", borderColor: "hsl(var(--sidebar-border))" }}
      >
        <SidebarContent />
      </aside>

      {/* Mobile sidebar overlay */}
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
              <SidebarContent />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Main content */}
      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        {/* Topbar (mobile only) */}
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
