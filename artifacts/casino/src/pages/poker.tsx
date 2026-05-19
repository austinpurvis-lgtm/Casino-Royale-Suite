import { useState, useCallback } from "react";
import { useNewHandPoker, useActionPoker, useGetPlayer, getGetPlayerQueryKey } from "@workspace/api-client-react";
import type { PokerGameState, PokerBotState, PokerCardState } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { motion, AnimatePresence } from "framer-motion";

const SUIT_SYMBOLS: Record<string, string> = { spades: "♠", hearts: "♥", diamonds: "♦", clubs: "♣" };
const SUIT_COLOR: Record<string, string> = { spades: "#1a1a2e", hearts: "#c0392b", diamonds: "#c0392b", clubs: "#1a1a2e" };
const SUIT_BG: Record<string, string> = { spades: "#f8f8f8", hearts: "#fff5f5", diamonds: "#fff5f5", clubs: "#f8f8f8" };

const STAGE_LABELS: Record<string, string> = {
  preflop: "Pre-Flop", flop: "Flop", turn: "Turn", river: "River", showdown: "Showdown",
};

const BOT_AVATARS = ["🎩", "🤠", "😎", "🦊"];

function PlayingCard({ card, hidden = false, small = false, delay = 0 }: {
  card?: PokerCardState; hidden?: boolean; small?: boolean; delay?: number;
}) {
  const w = small ? 32 : 52;
  const h = small ? 46 : 74;
  const fontSize = small ? 11 : 15;
  const suitSize = small ? 14 : 22;

  if (hidden || !card) {
    return (
      <motion.div
        initial={{ rotateY: 90, scale: 0.8 }}
        animate={{ rotateY: 0, scale: 1 }}
        transition={{ duration: 0.3, delay }}
        style={{
          width: w, height: h, borderRadius: 5,
          background: "linear-gradient(135deg, #1a3a6e 0%, #0f2247 60%, #1a3a6e 100%)",
          border: "1.5px solid #2a5298",
          display: "flex", alignItems: "center", justifyContent: "center",
          boxShadow: "0 2px 6px rgba(0,0,0,0.5), inset 0 1px 0 rgba(255,255,255,0.1)",
          flexShrink: 0,
        }}
      >
        <div style={{ fontSize: small ? 16 : 22, opacity: 0.3 }}>🂠</div>
      </motion.div>
    );
  }

  const color = SUIT_COLOR[card.suit] ?? "#1a1a2e";
  const bg = SUIT_BG[card.suit] ?? "#f8f8f8";
  const sym = SUIT_SYMBOLS[card.suit] ?? "?";

  return (
    <motion.div
      initial={{ rotateY: 90, scale: 0.8 }}
      animate={{ rotateY: 0, scale: 1 }}
      transition={{ duration: 0.3, delay }}
      style={{
        width: w, height: h, borderRadius: 5,
        background: bg,
        border: "1.5px solid rgba(0,0,0,0.15)",
        display: "flex", flexDirection: "column",
        justifyContent: "space-between", padding: "3px 4px",
        boxShadow: "0 3px 8px rgba(0,0,0,0.45), 0 1px 2px rgba(0,0,0,0.3)",
        flexShrink: 0, position: "relative",
      }}
    >
      <div style={{ color, fontSize, fontWeight: 800, lineHeight: 1 }}>{card.rank}</div>
      <div style={{ color, fontSize: suitSize, textAlign: "center", lineHeight: 1 }}>{sym}</div>
      <div style={{ color, fontSize, fontWeight: 800, lineHeight: 1, transform: "rotate(180deg)", alignSelf: "flex-end" }}>{card.rank}</div>
    </motion.div>
  );
}

function ChipStack({ amount, active = false }: { amount: number; active?: boolean }) {
  if (amount <= 0) return null;
  return (
    <div style={{
      display: "flex", alignItems: "center", gap: 4,
      background: "rgba(0,0,0,0.65)",
      border: `1.5px solid ${active ? "#f5c518" : "rgba(255,255,255,0.18)"}`,
      borderRadius: 20, padding: "3px 8px",
      fontSize: 11, fontWeight: 700,
      color: active ? "#f5c518" : "#d4d4d4",
      backdropFilter: "blur(4px)",
      whiteSpace: "nowrap",
    }}>
      <span>🟡</span>
      <span>${amount}</span>
    </div>
  );
}

function DealerButton() {
  return (
    <div style={{
      width: 22, height: 22, borderRadius: "50%",
      background: "linear-gradient(135deg, #f5c518, #d4a010)",
      border: "2px solid #fff",
      display: "flex", alignItems: "center", justifyContent: "center",
      fontSize: 9, fontWeight: 900, color: "#000",
      boxShadow: "0 2px 6px rgba(0,0,0,0.5)",
    }}>D</div>
  );
}

function BotSeat({ bot, index, isDealer }: { bot: PokerBotState; index: number; isDealer: boolean }) {
  const folded = bot.folded;

  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
      <div style={{ display: "flex", gap: 3 }}>
        {bot.cards
          ? bot.cards.map((c, i) => (
              <PlayingCard key={i} card={c} small delay={i * 0.08} />
            ))
          : [0, 1].map((i) => (
              <PlayingCard key={i} hidden small delay={i * 0.08} />
            ))}
      </div>

      <div style={{
        background: folded ? "rgba(20,20,30,0.8)" : "rgba(10,20,40,0.92)",
        border: `1.5px solid ${folded ? "rgba(255,255,255,0.1)" : "rgba(80,130,220,0.5)"}`,
        borderRadius: 10, padding: "5px 10px",
        textAlign: "center", minWidth: 80,
        opacity: folded ? 0.55 : 1,
        boxShadow: folded ? "none" : "0 2px 12px rgba(60,100,200,0.2)",
        backdropFilter: "blur(6px)",
      }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 5, marginBottom: 2 }}>
          <span style={{ fontSize: 16 }}>{BOT_AVATARS[index]}</span>
          {isDealer && <DealerButton />}
        </div>
        <div style={{
          fontSize: 11, fontWeight: 700,
          color: folded ? "#666" : "#e8e8f0",
          marginBottom: 2,
        }}>{bot.name}</div>
        {bot.handRank && (
          <div style={{ fontSize: 9, color: "#50c878", fontWeight: 600, marginBottom: 2 }}>{bot.handRank}</div>
        )}
        {folded ? (
          <div style={{ fontSize: 10, color: "#e05050", fontWeight: 600 }}>Folded</div>
        ) : (
          <div style={{ fontSize: 11, color: "#a0a8c0" }}>${bot.chips}</div>
        )}
      </div>

      {!folded && bot.bet > 0 && (
        <ChipStack amount={bot.bet} active />
      )}
    </div>
  );
}

function PlayerSeat({ game, isDealer }: { game: PokerGameState; isDealer: boolean }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 6 }}>
      <div style={{
        background: "rgba(10,20,40,0.95)",
        border: "2px solid rgba(80,200,130,0.6)",
        borderRadius: 12, padding: "6px 14px",
        textAlign: "center", minWidth: 90,
        boxShadow: "0 0 20px rgba(80,200,130,0.15)",
        backdropFilter: "blur(8px)",
      }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 5, marginBottom: 3 }}>
          <span style={{ fontSize: 18 }}>🎯</span>
          {isDealer && <DealerButton />}
        </div>
        <div style={{ fontSize: 12, fontWeight: 800, color: "#50c878", marginBottom: 2 }}>You</div>
        <div style={{ fontSize: 11, color: "#a0a8c0" }}>${game.playerChips}</div>
      </div>

      {game.playerBet > 0 && <ChipStack amount={game.playerBet} active />}

      <div style={{ display: "flex", gap: 5, flexWrap: "wrap", justifyContent: "center" }}>
        {game.playerCards.map((c, i) => (
          <PlayingCard key={i} card={c} delay={i * 0.1} />
        ))}
      </div>

      {game.playerFolded && (
        <div style={{
          fontSize: 11, fontWeight: 700, color: "#e05050",
          background: "rgba(200,50,50,0.15)", borderRadius: 6, padding: "2px 8px",
          border: "1px solid rgba(200,50,50,0.3)",
        }}>Folded</div>
      )}
    </div>
  );
}

function PokerTable({ game }: { game: PokerGameState }) {
  const dealerIndex = 0;

  const seatPositions: Array<{ top: string; left: string; transform?: string }> = [
    { top: "8%",  left: "10%"  },
    { top: "8%",  left: "50%",  transform: "translateX(-50%)" },
    { top: "8%",  left: "auto", right: "10%" } as any,
    { top: "42%", left: "auto", right: "4%",  transform: "translateY(-50%)" } as any,
  ];

  return (
    <div style={{ position: "relative", width: "100%", paddingBottom: "64%", userSelect: "none" }}>
      <div style={{
        position: "absolute", inset: 0,
        display: "flex", alignItems: "center", justifyContent: "center",
      }}>
        <svg viewBox="0 0 700 380" style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}>
          <defs>
            <radialGradient id="feltGrad" cx="50%" cy="50%" r="55%">
              <stop offset="0%" stopColor="#1a5c38" />
              <stop offset="70%" stopColor="#144d2e" />
              <stop offset="100%" stopColor="#0d3820" />
            </radialGradient>
            <filter id="tableShadow">
              <feDropShadow dx="0" dy="6" stdDeviation="12" floodColor="#000" floodOpacity="0.7" />
            </filter>
          </defs>
          <ellipse cx="350" cy="190" rx="318" ry="162" fill="#8B6914" filter="url(#tableShadow)" />
          <ellipse cx="350" cy="190" rx="310" ry="155" fill="#6B4F10" />
          <ellipse cx="350" cy="190" rx="300" ry="148" fill="url(#feltGrad)" />
          <ellipse cx="350" cy="190" rx="300" ry="148" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
          <ellipse cx="350" cy="190" rx="285" ry="134" fill="none" stroke="rgba(255,255,255,0.04)" strokeWidth="1" />
        </svg>

        <div style={{ position: "absolute", inset: 0 }}>
          {game.bots.map((bot, i) => {
            const positions = [
              { top: "4%", left: "10%" },
              { top: "4%", left: "50%", transform: "translateX(-50%)" },
              { top: "4%", right: "10%", left: "auto" },
              { top: "46%", right: "2%", left: "auto", transform: "translateY(-50%)" },
            ];
            const pos = positions[i] ?? positions[0];
            return (
              <div key={bot.name} style={{ position: "absolute", ...pos }}>
                <BotSeat bot={bot} index={i} isDealer={i === dealerIndex} />
              </div>
            );
          })}

          <div style={{
            position: "absolute",
            top: "50%", left: "50%",
            transform: "translate(-50%, -55%)",
            display: "flex", flexDirection: "column", alignItems: "center", gap: 8,
          }}>
            <div style={{
              display: "flex", alignItems: "center", gap: 12,
              background: "rgba(0,0,0,0.4)", borderRadius: 20,
              padding: "4px 16px", backdropFilter: "blur(4px)",
            }}>
              <span style={{ fontSize: 10, fontWeight: 700, color: "#a0c8a0", letterSpacing: "0.1em", textTransform: "uppercase" }}>
                {STAGE_LABELS[game.stage] ?? game.stage}
              </span>
              <span style={{ color: "rgba(255,255,255,0.3)" }}>•</span>
              <span style={{ fontSize: 12, fontWeight: 700, color: "#fff" }}>
                Pot: <span style={{ color: "#f5c518" }}>${game.pot}</span>
              </span>
            </div>

            <div style={{ display: "flex", gap: 6, justifyContent: "center", flexWrap: "wrap" }}>
              {game.communityCards.length === 0 ? (
                <div style={{ fontSize: 11, color: "rgba(255,255,255,0.3)", padding: "4px 10px" }}>
                  cards appear after pre-flop
                </div>
              ) : (
                game.communityCards.map((c, i) => (
                  <PlayingCard key={i} card={c} delay={i * 0.1} />
                ))
              )}
            </div>
          </div>

          <div style={{
            position: "absolute",
            bottom: "4%", left: "50%",
            transform: "translateX(-50%)",
          }}>
            <PlayerSeat game={game} isDealer={false} />
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Poker() {
  const { toast } = useToast();
  const [game, setGame] = useState<PokerGameState | null>(null);
  const [buyIn, setBuyIn] = useState(200);
  const [bigBlind, setBigBlind] = useState(10);
  const [raiseAmount, setRaiseAmount] = useState(0);

  const { data: player } = useGetPlayer({ query: { queryKey: getGetPlayerQueryKey() } });
  const balance = player?.balance ?? 0;
  const allInAmount = Math.max(20, Math.floor(balance - 10));

  const newHandMutation = useNewHandPoker();
  const actionMutation = useActionPoker();

  const startHand = useCallback(async () => {
    try {
      const result = await newHandMutation.mutateAsync({ data: { amount: buyIn, bigBlind } });
      setGame(result);
      setRaiseAmount(result.minRaise);
    } catch {
      toast({ title: "Error", description: "Could not start hand. Check your balance.", variant: "destructive" });
    }
  }, [buyIn, bigBlind, newHandMutation, toast]);

  const sendAction = useCallback(async (action: "fold" | "check" | "call" | "raise", ra?: number) => {
    if (!game) return;
    try {
      const result = await actionMutation.mutateAsync({
        data: { sessionId: game.sessionId, action, raiseAmount: ra },
      });
      setGame(result);
      if (result.handOver && result.result) {
        const profit = result.result.playerProfit;
        const won = profit > 0;
        toast({
          title: won ? "🏆 You Win!" : `${result.result.winner} Wins`,
          description: won
            ? `+$${profit.toFixed(0)} — ${result.result.revealedHands.find(h => h.name === "You")?.handRank ?? ""}`
            : `${Math.abs(profit) > 0 ? `-$${Math.abs(profit).toFixed(0)}` : "Break even"} — ${result.result.revealedHands.find(h => h.name === "You")?.handRank ?? "folded"}`,
          variant: won ? "default" : "destructive",
        });
      }
    } catch {
      toast({ title: "Error", description: "Action failed", variant: "destructive" });
    }
  }, [game, actionMutation, toast]);

  const isLoading = newHandMutation.isPending || actionMutation.isPending;

  return (
    <div className="max-w-3xl mx-auto px-2 py-4">
      <div className="text-center mb-4">
        <h1 className="text-3xl font-bold mb-1" style={{ color: "#50c878" }}>Texas Hold'em</h1>
        <p className="text-sm" style={{ color: "rgba(255,255,255,0.4)" }}>Outplay 4 AI opponents</p>
      </div>

      {(!game || game.handOver) ? (
        <div className="space-y-4">
          <AnimatePresence>
            {game?.handOver && game.result && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className={`rounded-xl border p-5 text-center ${game.result.playerProfit > 0 ? "border-emerald-600 bg-emerald-950/60" : "border-red-800 bg-red-950/30"}`}
              >
                <div className="text-2xl font-bold mb-1">
                  {game.result.winner === "You" ? "🏆 You Win!" : `${game.result.winner} Wins`}
                </div>
                {game.result.playerProfit !== 0 && (
                  <div className={`text-xl font-semibold ${game.result.playerProfit > 0 ? "text-emerald-400" : "text-red-400"}`}>
                    {game.result.playerProfit > 0 ? "+" : ""}${game.result.playerProfit.toFixed(0)}
                  </div>
                )}
                {game.result.revealedHands.length > 0 && (
                  <div className="mt-3 space-y-1">
                    {game.result.revealedHands.map((h) => (
                      <div key={h.name} className="text-sm text-gray-300 flex items-center justify-center gap-2">
                        <span className={h.name === game.result!.winner ? "text-yellow-400 font-bold" : ""}>{h.name}</span>
                        <span className="text-gray-600">—</span>
                        <span className="text-emerald-300">{h.handRank}</span>
                      </div>
                    ))}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          <div className="rounded-xl border border-gray-700 bg-gray-900/80 p-5 space-y-4" style={{ backdropFilter: "blur(8px)" }}>
            <h2 className="font-bold text-white text-lg">New Hand</h2>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-gray-400 mb-1 uppercase tracking-wider">Buy-In</label>
                <input
                  type="number"
                  value={buyIn}
                  onChange={(e) => setBuyIn(Math.max(20, Number(e.target.value)))}
                  className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-emerald-500 text-sm"
                />
                <div className="flex gap-1.5 mt-2">
                  {[100, 200, 500, 1000].map((v) => (
                    <button key={v} onClick={() => setBuyIn(v)}
                      className={`flex-1 text-xs py-1 rounded border transition-colors ${buyIn === v ? "bg-emerald-700 border-emerald-500 text-white" : "border-gray-600 text-gray-400 hover:border-gray-500"}`}>
                      ${v}
                    </button>
                  ))}
                </div>
                <button
                  onClick={() => setBuyIn(allInAmount)}
                  disabled={balance <= 10}
                  className="w-full mt-2 py-1.5 rounded-lg border text-xs font-bold transition-colors border-red-800 text-red-400 hover:bg-red-900 hover:border-red-600 disabled:opacity-40"
                >
                  🔥 All In — ${allInAmount.toLocaleString()}
                </button>
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1 uppercase tracking-wider">Big Blind</label>
                <input
                  type="number"
                  value={bigBlind}
                  onChange={(e) => setBigBlind(Math.max(2, Number(e.target.value)))}
                  className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-emerald-500 text-sm"
                />
                <div className="flex gap-1.5 mt-2">
                  {[5, 10, 20, 50].map((v) => (
                    <button key={v} onClick={() => setBigBlind(v)}
                      className={`flex-1 text-xs py-1 rounded border transition-colors ${bigBlind === v ? "bg-emerald-700 border-emerald-500 text-white" : "border-gray-600 text-gray-400 hover:border-gray-500"}`}>
                      ${v}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <button
              onClick={startHand}
              disabled={isLoading || balance < buyIn}
              className="w-full bg-emerald-700 hover:bg-emerald-600 disabled:opacity-50 text-white font-bold py-3 rounded-xl transition-colors text-base"
            >
              {isLoading ? "Dealing…" : "Deal Cards"}
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div className="rounded-2xl overflow-hidden border border-gray-800"
            style={{ background: "linear-gradient(180deg, #0a0f1e 0%, #060b14 100%)" }}>
            <PokerTable game={game} />
          </div>

          <div className="rounded-xl border border-gray-800 bg-gray-900/80 p-3 max-h-24 overflow-y-auto"
            style={{ backdropFilter: "blur(6px)" }}>
            {game.actions.length === 0
              ? <div className="text-gray-600 text-xs text-center py-1">Hand in progress…</div>
              : [...game.actions].reverse().slice(0, 8).map((a, i) => (
                  <div key={i} className={`text-xs py-0.5 ${a.startsWith("---") ? "text-emerald-500 font-semibold text-center" : a.startsWith("You") ? "text-white" : "text-gray-400"}`}>
                    {a}
                  </div>
                ))}
          </div>

          {!game.playerFolded && !game.handOver && (
            <div className="rounded-xl border border-gray-700 bg-gray-900/90 p-4 space-y-3"
              style={{ backdropFilter: "blur(8px)" }}>
              <div className="flex items-center justify-between text-xs text-gray-400 flex-wrap gap-2">
                <span>Stage: <span className="text-white font-medium">{STAGE_LABELS[game.stage]}</span></span>
                <span>To call: <span className="text-yellow-400 font-bold">${game.toCall}</span></span>
                <span>Stack: <span className="text-emerald-400 font-bold">${game.playerChips}</span></span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <button
                  onClick={() => sendAction("fold")}
                  disabled={isLoading}
                  className="flex flex-col items-center py-3 rounded-xl font-bold transition-colors disabled:opacity-50 border"
                  style={{ background: "rgba(200,50,50,0.15)", borderColor: "rgba(200,50,50,0.4)", color: "#e05050" }}
                >
                  <span className="text-lg">✕</span>
                  <span className="text-xs mt-0.5">Fold</span>
                </button>

                {game.canCheck ? (
                  <button
                    onClick={() => sendAction("check")}
                    disabled={isLoading}
                    className="flex flex-col items-center py-3 rounded-xl font-bold transition-colors disabled:opacity-50 border"
                    style={{ background: "rgba(100,100,150,0.15)", borderColor: "rgba(100,100,180,0.4)", color: "#a0a8d0" }}
                  >
                    <span className="text-lg">✓</span>
                    <span className="text-xs mt-0.5">Check</span>
                  </button>
                ) : (
                  <button
                    onClick={() => sendAction("call")}
                    disabled={isLoading || game.toCall === 0}
                    className="flex flex-col items-center py-3 rounded-xl font-bold transition-colors disabled:opacity-50 border"
                    style={{ background: "rgba(50,100,200,0.15)", borderColor: "rgba(50,100,200,0.4)", color: "#5080e0" }}
                  >
                    <span className="text-base font-bold">${game.toCall}</span>
                    <span className="text-xs mt-0.5">Call</span>
                  </button>
                )}

                <button
                  onClick={() => sendAction("raise", raiseAmount)}
                  disabled={isLoading || raiseAmount > game.playerChips + game.playerBet}
                  className="flex flex-col items-center py-3 rounded-xl font-bold transition-colors disabled:opacity-50 border"
                  style={{ background: "rgba(50,180,100,0.15)", borderColor: "rgba(50,180,100,0.4)", color: "#50c878" }}
                >
                  <span className="text-base font-bold">${raiseAmount}</span>
                  <span className="text-xs mt-0.5">Raise</span>
                </button>
              </div>

              <div className="space-y-2">
                <input
                  type="range"
                  min={game.minRaise}
                  max={game.playerChips + game.playerBet}
                  value={raiseAmount}
                  onChange={(e) => setRaiseAmount(Number(e.target.value))}
                  className="w-full accent-emerald-500"
                />
                <div className="flex gap-1.5">
                  {[0.33, 0.5, 0.75, 1].map((pct) => {
                    const val = Math.min(game.playerChips + game.playerBet, Math.max(game.minRaise, Math.floor(game.pot * pct)));
                    const label = pct === 1 ? "All-in" : `${Math.round(pct * 100)}%`;
                    return (
                      <button key={pct} onClick={() => setRaiseAmount(val)}
                        className="flex-1 text-xs py-1 rounded border border-gray-700 text-gray-400 hover:border-emerald-600 hover:text-emerald-400 transition-colors">
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {game.playerFolded && !game.handOver && (
            <div className="rounded-xl border border-gray-800 bg-gray-900/60 p-4 text-center text-sm text-gray-500">
              You folded — watching the hand play out…
            </div>
          )}
        </div>
      )}
    </div>
  );
}
