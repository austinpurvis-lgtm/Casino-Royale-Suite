import { useState } from "react";
import { useDealBlackjack, useHitBlackjack, useStandBlackjack, useDoubleBlackjack, useGetPlayer, getGetPlayerQueryKey, getGetHistoryQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";

interface Card { suit: string; rank: string; value: number; }

const SUIT_SYMBOLS: Record<string, string> = { spades: "♠", hearts: "♥", diamonds: "♦", clubs: "♣" };
const RED_SUITS = ["hearts", "diamonds"];

function PlayingCard({ card, faceDown = false, delay = 0 }: { card?: Card; faceDown?: boolean; delay?: number }) {
  const isRed = card && RED_SUITS.includes(card.suit);
  return (
    <motion.div
      initial={{ opacity: 0, y: -20, rotateY: 90 }}
      animate={{ opacity: 1, y: 0, rotateY: 0 }}
      transition={{ delay, duration: 0.3 }}
      className="w-14 h-20 rounded-lg border-2 flex flex-col items-center justify-center text-sm font-bold shadow-lg flex-shrink-0"
      style={{
        background: faceDown ? "hsl(228 60% 15%)" : "hsl(0 0% 97%)",
        borderColor: faceDown ? "hsl(var(--border))" : "hsl(0 0% 80%)",
        color: faceDown ? "hsl(var(--border))" : (isRed ? "hsl(0 80% 45%)" : "hsl(220 20% 10%)"),
      }}
    >
      {faceDown ? (
        <span className="text-2xl" style={{ color: "hsl(var(--primary))" }}>?</span>
      ) : (
        <>
          <span className="text-xs leading-none">{card?.rank}</span>
          <span className="text-lg leading-none">{card ? SUIT_SYMBOLS[card.suit] : ""}</span>
        </>
      )}
    </motion.div>
  );
}

export default function Blackjack() {
  const [bet, setBet] = useState(20);
  const [gameState, setGameState] = useState<any>(null);
  const queryClient = useQueryClient();
  const { data: player } = useGetPlayer({ query: { queryKey: getGetPlayerQueryKey() } });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: getGetPlayerQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetHistoryQueryKey() });
  };

  const dealMutation = useDealBlackjack({ mutation: { onSuccess: (d) => setGameState(d) } });
  const hitMutation = useHitBlackjack({ mutation: { onSuccess: (d) => { setGameState(d); if (d.status !== "playing") invalidate(); } } });
  const standMutation = useStandBlackjack({ mutation: { onSuccess: (d) => { setGameState(d); invalidate(); } } });
  const doubleMutation = useDoubleBlackjack({ mutation: { onSuccess: (d) => { setGameState(d); invalidate(); } } });

  const playing = gameState?.status === "playing";
  const finished = gameState && !playing;

  const statusColor = () => {
    if (!gameState) return "hsl(var(--foreground))";
    if (["won", "blackjack"].includes(gameState.status)) return "hsl(150 80% 50%)";
    if (["lost", "bust"].includes(gameState.status)) return "hsl(var(--destructive))";
    return "hsl(var(--primary))";
  };

  const statusText = () => {
    const s = gameState?.status;
    if (s === "won") return "You Win!";
    if (s === "lost") return "Dealer Wins";
    if (s === "bust") return "Bust!";
    if (s === "push") return "Push";
    if (s === "blackjack") return "Blackjack!";
    return "";
  };

  return (
    <div className="max-w-xl mx-auto space-y-6">
      <div className="text-center">
        <h1 className="text-3xl font-bold mb-1" style={{ fontFamily: "var(--app-font-serif)", color: "hsl(var(--primary))" }}>Blackjack</h1>
        <p className="text-muted-foreground text-sm">Beat the dealer to 21</p>
      </div>

      <div className="rounded-2xl border border-border bg-card p-6 min-h-64 space-y-6" style={{ background: "linear-gradient(135deg, hsl(150 60% 8%), hsl(150 40% 5%))" }}>
        {gameState ? (
          <>
            <div>
              <div className="text-xs text-muted-foreground uppercase tracking-wider mb-2">
                Dealer {finished ? `— ${gameState.dealerScore}` : ""}
              </div>
              <div className="flex gap-2 flex-wrap">
                {gameState.dealerCards.map((card: Card, i: number) =>
                  <PlayingCard key={i} card={card} faceDown={playing && i === 1} delay={i * 0.1} />
                )}
              </div>
            </div>
            <div>
              <div className="text-xs text-muted-foreground uppercase tracking-wider mb-2">
                You — {gameState.playerScore}
              </div>
              <div className="flex gap-2 flex-wrap">
                {gameState.playerCards.map((card: Card, i: number) =>
                  <PlayingCard key={i} card={card} delay={i * 0.1 + 0.2} />
                )}
              </div>
            </div>
            <AnimatePresence>
              {finished && (
                <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} className="text-center">
                  <div className="text-2xl font-bold" style={{ color: statusColor(), fontFamily: "var(--app-font-serif)" }}>{statusText()}</div>
                  {gameState.winAmount > 0 && (
                    <div className="text-xl font-bold mt-1" style={{ color: "hsl(var(--primary))" }}>+${gameState.winAmount.toFixed(2)}</div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </>
        ) : (
          <div className="flex items-center justify-center h-40 text-muted-foreground">Place your bet and deal to start</div>
        )}
      </div>

      <div className="rounded-xl border border-border bg-card p-4 space-y-4">
        {!playing ? (
          <>
            <div>
              <label className="text-xs text-muted-foreground uppercase tracking-wider mb-2 block">Bet Amount</label>
              <div className="flex items-center gap-2">
                <input
                  type="number" min={5} max={player?.balance ?? 1000} value={bet}
                  onChange={(e) => setBet(Math.max(5, Number(e.target.value)))}
                  className="flex-1 bg-background border border-border rounded-lg px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary/50"
                />
                <div className="flex gap-1">
                  {[10, 25, 50, 100].map((v) => (
                    <button key={v} onClick={() => setBet(v)}
                      className={`px-2 py-1 rounded text-xs border ${bet === v ? "border-primary bg-primary/10 text-primary" : "border-border text-muted-foreground"}`}
                    >${v}</button>
                  ))}
                  <button
                    onClick={() => setBet(Math.floor(player?.balance ?? 5))}
                    disabled={!player || (player?.balance ?? 0) < 5}
                    className="px-2 py-1 rounded text-xs border border-red-700 text-red-400 hover:bg-red-900/20 disabled:opacity-40 transition-colors font-bold"
                  >🔥 Max</button>
                </div>
              </div>
            </div>
            <button
              onClick={() => dealMutation.mutate({ data: { amount: bet } })}
              disabled={!player || bet > player.balance}
              className="w-full py-3 rounded-xl font-bold text-lg disabled:opacity-50"
              style={{ background: "hsl(var(--primary))", color: "hsl(var(--primary-foreground))" }}
            >
              {finished ? "Deal Again" : "Deal"}
            </button>
          </>
        ) : (
          <div className="flex gap-3">
            <button onClick={() => hitMutation.mutate({ data: { sessionId: gameState.sessionId } })}
              className="flex-1 py-2 rounded-lg font-semibold border border-primary text-primary hover:bg-primary/10 transition-colors">
              Hit
            </button>
            <button onClick={() => standMutation.mutate({ data: { sessionId: gameState.sessionId } })}
              className="flex-1 py-2 rounded-lg font-semibold"
              style={{ background: "hsl(var(--primary))", color: "hsl(var(--primary-foreground))" }}>
              Stand
            </button>
            {gameState.canDouble && (
              <button onClick={() => doubleMutation.mutate({ data: { sessionId: gameState.sessionId } })}
                className="flex-1 py-2 rounded-lg font-semibold border border-accent text-accent hover:bg-accent/10 transition-colors">
                Double
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
