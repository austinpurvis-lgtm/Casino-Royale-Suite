import { useGetPlayer, getGetPlayerQueryKey } from "@workspace/api-client-react";
import { Link, useLocation } from "wouter";
import { motion } from "framer-motion";

export function Layout({ children }: { children: React.ReactNode }) {
  const { data: player } = useGetPlayer({ query: { queryKey: getGetPlayerQueryKey() } });
  const [location] = useLocation();
  const isLobby = location === "/";

  return (
    <div className="min-h-screen bg-background text-foreground" style={{ fontFamily: "var(--app-font-sans)" }}>
      <header className="sticky top-0 z-50 border-b border-border/40 backdrop-blur-md bg-background/90">
        <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between">
          <Link href="/">
            <span className="text-xl font-bold tracking-wider" style={{ fontFamily: "var(--app-font-serif)", color: "hsl(var(--primary))" }}>
              ROYAL FLUSH
            </span>
          </Link>
          <div className="flex items-center gap-4">
            {!isLobby && (
              <Link href="/">
                <button className="text-sm text-muted-foreground hover:text-foreground transition-colors px-3 py-1 rounded border border-border/40 hover:border-border">
                  Back to Lobby
                </button>
              </Link>
            )}
            <div className="flex items-center gap-2 bg-card border border-border rounded-lg px-3 py-1.5">
              <span className="text-xs text-muted-foreground uppercase tracking-wider">Balance</span>
              <motion.span
                key={player?.balance}
                initial={{ scale: 1.2, color: "hsl(var(--primary))" }}
                animate={{ scale: 1, color: "hsl(45 100% 80%)" }}
                transition={{ duration: 0.3 }}
                className="font-bold text-sm"
                style={{ color: "hsl(45 100% 80%)" }}
              >
                ${(player?.balance ?? 1000).toFixed(2)}
              </motion.span>
            </div>
          </div>
        </div>
      </header>
      <main className="max-w-7xl mx-auto px-4 py-6">
        {children}
      </main>
    </div>
  );
}
