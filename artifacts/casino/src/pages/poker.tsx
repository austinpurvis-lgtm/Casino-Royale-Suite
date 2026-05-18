import { useState, useCallback } from "react";
import { useNewHandPoker, useActionPoker, useGetPlayer, getGetPlayerQueryKey } from "@workspace/api-client-react";
import type { PokerGameState, PokerBotState, PokerCardState } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";

const SUIT_SYMBOLS: Record<string, string> = { spades: "♠", hearts: "♥", diamonds: "♦", clubs: "♣" };
const SUIT_COLOR: Record<string, string> = { spades: "text-white", hearts: "text-red-400", diamonds: "text-red-400", clubs: "text-white" };

function PlayingCard({ card, hidden = false, small = false }: { card?: PokerCardState; hidden?: boolean; small?: boolean }) {
  const base = small ? "w-9 h-14 rounded text-xs" : "w-14 h-20 rounded-lg text-sm";
  if (hidden || !card) {
    return (
      <div className={`${base} bg-emerald-900 border border-emerald-700 flex items-center justify-center`}>
        <div className="text-emerald-600 text-lg">🂠</div>
      </div>
    );
  }
  const suitColor = SUIT_COLOR[card.suit] ?? "text-white";
  return (
    <div className={`${base} bg-white border border-gray-200 flex flex-col justify-between p-1 shadow-lg`}>
      <div className={`font-bold leading-none ${suitColor} ${small ? "text-xs" : "text-sm"}`}>
        {card.rank}
      </div>
      <div className={`text-center ${suitColor} ${small ? "text-base" : "text-xl"}`}>
        {SUIT_SYMBOLS[card.suit]}
      </div>
      <div className={`font-bold leading-none self-end rotate-180 ${suitColor} ${small ? "text-xs" : "text-sm"}`}>
        {card.rank}
      </div>
    </div>
  );
}

function ChipCount({ amount }: { amount: number }) {
  return (
    <span className={`font-bold text-sm ${amount > 0 ? "text-emerald-400" : "text-gray-400"}`}>
      ${amount.toFixed(0)}
    </span>
  );
}

const BOT_POSITIONS = [
  { label: "top-left", style: "absolute top-4 left-12" },
  { label: "top", style: "absolute top-4 left-1/2 -translate-x-1/2" },
  { label: "top-right", style: "absolute top-4 right-12" },
  { label: "right", style: "absolute top-1/2 right-6 -translate-y-1/2" },
];

function BotSeat({ bot, position }: { bot: PokerBotState; position: string }) {
  return (
    <div className={`${position} flex flex-col items-center gap-1`}>
      <div className={`flex gap-1`}>
        {bot.cards
          ? bot.cards.map((c, i) => <PlayingCard key={i} card={c} small />)
          : [0, 1].map((i) => <PlayingCard key={i} hidden small />)}
      </div>
      <div className={`bg-gray-800 border rounded px-2 py-1 text-center min-w-[80px] ${bot.folded ? "border-gray-700 opacity-50" : "border-gray-600"}`}>
        <div className={`text-xs font-semibold ${bot.folded ? "text-gray-500" : "text-gray-200"}`}>{bot.name}</div>
        {bot.handRank && <div className="text-xs text-emerald-400">{bot.handRank}</div>}
        {!bot.folded && (
          <div className="flex items-center justify-center gap-1">
            <span className="text-xs text-gray-400">💰</span>
            <ChipCount amount={bot.chips} />
          </div>
        )}
        {bot.folded && <div className="text-xs text-red-500">Folded</div>}
        {!bot.folded && bot.bet > 0 && (
          <div className="text-xs text-yellow-400">Bet: ${bot.bet}</div>
        )}
      </div>
    </div>
  );
}

const STAGE_LABELS: Record<string, string> = {
  preflop: "Pre-Flop",
  flop: "Flop",
  turn: "Turn",
  river: "River",
  showdown: "Showdown",
};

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
          title: won ? "🏆 You Win!" : result.result.winner === "You" ? "🏆 You Win!" : `${result.result.winner} Wins`,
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
    <div className="max-w-3xl mx-auto px-4 py-6">
      <h1 className="text-3xl font-bold text-emerald-400 text-center mb-1">Texas Hold'em</h1>
      <p className="text-gray-400 text-center mb-6">Outplay 4 AI opponents and take the pot</p>

      {!game || game.handOver ? (
        <div className="space-y-6">
          {game?.handOver && game.result && (
            <div className={`rounded-xl border p-5 text-center ${game.result.playerProfit > 0 ? "border-emerald-500 bg-emerald-950" : "border-red-800 bg-red-950/30"}`}>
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
                      <span className="text-gray-500">—</span>
                      <span className="text-emerald-300">{h.handRank}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="bg-gray-900 border border-gray-700 rounded-xl p-5 space-y-4">
            <h2 className="font-semibold text-white text-lg">New Hand</h2>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-gray-400 mb-1 uppercase tracking-wider">Buy-In Amount</label>
                <input
                  type="number"
                  value={buyIn}
                  onChange={(e) => setBuyIn(Math.max(20, Number(e.target.value)))}
                  className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-emerald-500"
                />
                <div className="flex gap-2 mt-2">
                  {[100, 200, 500, 1000].map((v) => (
                    <button key={v} onClick={() => setBuyIn(v)} className={`flex-1 text-xs py-1 rounded border ${buyIn === v ? "bg-emerald-600 border-emerald-500 text-white" : "border-gray-600 text-gray-400 hover:border-gray-500"}`}>
                      ${v}
                    </button>
                  ))}
                </div>
                <button
                  onClick={() => setBuyIn(allInAmount)}
                  disabled={balance <= 10}
                  className={`w-full mt-2 py-1.5 rounded-lg border text-xs font-bold transition-colors ${buyIn === allInAmount && balance > 10 ? "bg-red-700 border-red-500 text-white" : "border-red-800 text-red-400 hover:bg-red-900 hover:border-red-600 hover:text-red-300 disabled:opacity-40 disabled:cursor-not-allowed"}`}
                >
                  🔥 All In — ${allInAmount.toLocaleString()} (keep $10)
                </button>
              </div>
              <div>
                <label className="block text-xs text-gray-400 mb-1 uppercase tracking-wider">Big Blind</label>
                <input
                  type="number"
                  value={bigBlind}
                  onChange={(e) => setBigBlind(Math.max(2, Number(e.target.value)))}
                  className="w-full bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-emerald-500"
                />
                <div className="flex gap-2 mt-2">
                  {[5, 10, 20, 50].map((v) => (
                    <button key={v} onClick={() => setBigBlind(v)} className={`flex-1 text-xs py-1 rounded border ${bigBlind === v ? "bg-emerald-600 border-emerald-500 text-white" : "border-gray-600 text-gray-400 hover:border-gray-500"}`}>
                      ${v}
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <button
              onClick={startHand}
              disabled={isLoading}
              className="w-full bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white font-bold py-3 rounded-xl transition-colors text-lg"
            >
              {isLoading ? "Dealing..." : "Deal Cards"}
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Table */}
          <div className="relative bg-emerald-950 border-2 border-emerald-800 rounded-2xl" style={{ minHeight: 400 }}>
            {/* Bot seats */}
            {game.bots.map((bot, i) => (
              <BotSeat key={bot.name} bot={bot} position={BOT_POSITIONS[i]?.style ?? ""} />
            ))}

            {/* Center: stage + pot + community cards */}
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-3">
              <div className="flex items-center gap-3">
                <span className="text-xs text-emerald-400 uppercase tracking-widest">{STAGE_LABELS[game.stage] ?? game.stage}</span>
                <span className="text-white font-bold text-lg">Pot: <span className="text-yellow-400">${game.pot}</span></span>
              </div>

              {/* Community cards */}
              <div className="flex gap-2">
                {game.communityCards.length === 0
                  ? <div className="text-emerald-700 text-sm">Community cards appear after pre-flop</div>
                  : game.communityCards.map((c, i) => <PlayingCard key={i} card={c} />)}
              </div>
            </div>

            {/* Player area */}
            <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2">
              <div className="flex gap-2">
                {game.playerCards.map((c, i) => <PlayingCard key={i} card={c} />)}
              </div>
              <div className="bg-gray-800/90 border border-emerald-700 rounded-lg px-3 py-1 text-center">
                <div className="text-sm font-semibold text-emerald-400">You</div>
                <div className="text-xs text-gray-300">
                  Stack: <ChipCount amount={game.playerChips} />
                  {game.playerBet > 0 && <span className="ml-2 text-yellow-400">Bet: ${game.playerBet}</span>}
                </div>
              </div>
            </div>
          </div>

          {/* Player hand rank */}
          {game.communityCards.length > 0 && !game.playerFolded && (
            <div className="text-center text-sm text-emerald-300 font-medium">
              Your hand: calculating best combination with community cards
            </div>
          )}

          {/* Action log */}
          <div className="bg-gray-900 border border-gray-700 rounded-xl p-3 max-h-28 overflow-y-auto">
            {game.actions.length === 0
              ? <div className="text-gray-500 text-sm text-center">Hand in progress...</div>
              : [...game.actions].reverse().map((a, i) => (
                <div key={i} className={`text-sm py-0.5 ${a.startsWith("---") ? "text-emerald-400 font-semibold text-center" : a.startsWith("You") ? "text-white" : "text-gray-400"}`}>
                  {a}
                </div>
              ))}
          </div>

          {/* Betting controls */}
          {!game.playerFolded && !game.handOver && (
            <div className="bg-gray-900 border border-gray-700 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between text-sm text-gray-400">
                <span>Stage: <span className="text-white">{STAGE_LABELS[game.stage]}</span></span>
                <span>To call: <span className="text-yellow-400">${game.toCall}</span></span>
                <span>Your stack: <ChipCount amount={game.playerChips} /></span>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <button
                  onClick={() => sendAction("fold")}
                  disabled={isLoading}
                  className="bg-red-900 hover:bg-red-800 disabled:opacity-50 text-white font-bold py-3 rounded-xl transition-colors border border-red-700"
                >
                  Fold
                </button>
                {game.canCheck ? (
                  <button
                    onClick={() => sendAction("check")}
                    disabled={isLoading}
                    className="bg-gray-700 hover:bg-gray-600 disabled:opacity-50 text-white font-bold py-3 rounded-xl transition-colors border border-gray-600"
                  >
                    Check
                  </button>
                ) : (
                  <button
                    onClick={() => sendAction("call")}
                    disabled={isLoading || game.toCall === 0}
                    className="bg-blue-800 hover:bg-blue-700 disabled:opacity-50 text-white font-bold py-3 rounded-xl transition-colors border border-blue-700"
                  >
                    Call ${game.toCall}
                  </button>
                )}
                <button
                  onClick={() => sendAction("raise", raiseAmount)}
                  disabled={isLoading || raiseAmount > game.playerChips + game.playerBet}
                  className="bg-emerald-700 hover:bg-emerald-600 disabled:opacity-50 text-white font-bold py-3 rounded-xl transition-colors border border-emerald-600"
                >
                  Raise ${raiseAmount}
                </button>
              </div>

              {/* Raise slider */}
              <div className="space-y-1">
                <div className="flex justify-between text-xs text-gray-500">
                  <span>Min: ${game.minRaise}</span>
                  <span>Raise: ${raiseAmount}</span>
                  <span>All-in: ${game.playerChips + game.playerBet}</span>
                </div>
                <input
                  type="range"
                  min={game.minRaise}
                  max={game.playerChips + game.playerBet}
                  value={raiseAmount}
                  onChange={(e) => setRaiseAmount(Number(e.target.value))}
                  className="w-full accent-emerald-500"
                />
                <div className="flex gap-2">
                  {[0.33, 0.5, 0.75, 1].map((pct) => {
                    const val = Math.min(game.playerChips + game.playerBet, Math.max(game.minRaise, Math.floor(game.pot * pct)));
                    const label = pct === 1 ? "All-in" : `${Math.round(pct * 100)}% pot`;
                    return (
                      <button
                        key={pct}
                        onClick={() => setRaiseAmount(val)}
                        className="flex-1 text-xs py-1 rounded border border-gray-600 text-gray-400 hover:border-emerald-600 hover:text-emerald-400 transition-colors"
                      >
                        {label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {game.playerFolded && !game.handOver && (
            <div className="bg-gray-900 border border-gray-700 rounded-xl p-4 text-center text-gray-400">
              You folded. Waiting for opponents to finish...
            </div>
          )}
        </div>
      )}
    </div>
  );
}
