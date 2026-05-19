import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useGetPlayer, getGetPlayerQueryKey, getGetHistoryQueryKey } from "@workspace/api-client-react";
import { motion, AnimatePresence } from "framer-motion";

type Card = { suit: string; rank: string; value: number };
type DTResult = { dragonCard: Card; tigerCard: Card; winner: string; outcome: string; winAmount: number; newBalance: number };

const SUIT_SYM: Record<string, string> = { Hearts: "♥", Diamonds: "♦", Clubs: "♣", Spades: "♠" };
const RED = new Set(["Hearts", "Diamonds"]);

function PlayingCard({ card, label, delay = 0, glow = false }: { card: Card; label: string; delay?: number; glow?: boolean }) {
  const red = RED.has(card.suit);
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="text-xs font-bold uppercase tracking-widest text-gray-400">{label}</div>
      <motion.div
        initial={{ rotateY: 90, opacity: 0 }}
        animate={{ rotateY: 0, opacity: 1 }}
        transition={{ delay, duration: 0.4 }}
        className="rounded-xl border-2 flex flex-col justify-between p-3 select-none"
        style={{
          width: 90, height: 130,
          background: "hsl(0 0% 96%)",
          borderColor: glow ? (red ? "#f43f5e" : "#60a5fa") : "#9ca3af",
          boxShadow: glow ? `0 0 20px ${red ? "#f43f5e66" : "#60a5fa66"}` : "none",
        }}
      >
        <div className={`text-xl font-black leading-none ${red ? "text-red-500" : "text-gray-900"}`}>
          {card.rank}<span className="text-base">{SUIT_SYM[card.suit]}</span>
        </div>
        <div className={`text-4xl text-center ${red ? "text-red-500" : "text-gray-900"}`}>
          {SUIT_SYM[card.suit]}
        </div>
        <div className={`text-xl font-black leading-none self-end rotate-180 ${red ? "text-red-500" : "text-gray-900"}`}>
          {card.rank}<span className="text-base">{SUIT_SYM[card.suit]}</span>
        </div>
      </motion.div>
    </div>
  );
}

function EmptyCard({ label }: { label: string }) {
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="text-xs font-bold uppercase tracking-widest text-gray-400">{label}</div>
      <div className="rounded-xl border-2 border-dashed border-gray-700 bg-gray-900/40 flex items-center justify-center"
        style={{ width: 90, height: 130 }}>
        <span className="text-3xl text-gray-700">?</span>
      </div>
    </div>
  );
}

const BET_OPTS = [
  { id: "dragon", label: "🐉 Dragon", color: "from-red-900/60 to-red-950", border: "border-red-700", text: "text-red-400", payout: "2×" },
  { id: "tie",    label: "⚖️ Tie",    color: "from-yellow-900/60 to-yellow-950", border: "border-yellow-700", text: "text-yellow-400", payout: "8×" },
  { id: "tiger",  label: "🐯 Tiger",  color: "from-blue-900/60 to-blue-950", border: "border-blue-700", text: "text-blue-400", payout: "2×" },
];

export default function DragonTiger() {
  const [bet, setBet] = useState(10);
  const [betOn, setBetOn] = useState<"dragon" | "tiger" | "tie">("dragon");
  const [result, setResult] = useState<DTResult | null>(null);

  const queryClient = useQueryClient();
  const { data: player } = useGetPlayer({ query: { queryKey: getGetPlayerQueryKey() } });

  const dealMutation = useMutation({
    mutationFn: async (data: { amount: number; betOn: string }): Promise<DTResult> => {
      const r = await fetch("/api/games/dragontiger/deal", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });
      if (!r.ok) throw new Error(await r.text());
      return r.json();
    },
    onSuccess: (data) => {
      setResult(data);
      queryClient.invalidateQueries({ queryKey: getGetPlayerQueryKey() });
      queryClient.invalidateQueries({ queryKey: getGetHistoryQueryKey() });
    },
  });

  const won = result && result.winAmount > 0;
  const isTie = result?.winner === "tie";

  return (
    <div className="max-w-lg mx-auto px-4 py-6 space-y-5">
      <div className="text-center">
        <h1 className="text-3xl font-bold mb-1">
          <span className="text-red-400">Dragon</span>
          <span className="text-gray-500 mx-2">vs</span>
          <span className="text-blue-400">Tiger</span>
        </h1>
        <p className="text-sm text-gray-400">One card each — highest wins. Tie pays 8×</p>
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-gray-700 p-6"
        style={{ background: "linear-gradient(135deg, hsl(0 40% 5%), hsl(220 40% 5%))" }}>

        <div className="flex justify-around items-center mb-6">
          {result ? (
            <>
              <PlayingCard card={result.dragonCard} label="Dragon" delay={0} glow={result.winner === "dragon"} />
              <div className="text-center">
                {isTie ? (
                  <div className="text-2xl font-black text-yellow-400">TIE!</div>
                ) : (
                  <div className="text-3xl">{result.winner === "dragon" ? "🐉" : "🐯"}</div>
                )}
                <div className="text-xs text-gray-500 mt-1">wins</div>
              </div>
              <PlayingCard card={result.tigerCard} label="Tiger" delay={0.2} glow={result.winner === "tiger"} />
            </>
          ) : (
            <>
              <EmptyCard label="Dragon" />
              <div className="text-4xl text-gray-700">⚔️</div>
              <EmptyCard label="Tiger" />
            </>
          )}
        </div>

        <AnimatePresence mode="wait">
          {result ? (
            <motion.div key="result" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
              className={`rounded-xl py-4 text-center border ${won ? (isTie ? "border-yellow-600/50 bg-yellow-950/40" : "border-emerald-600/50 bg-emerald-950") : "border-red-800/50 bg-red-950/40"}`}
            >
              {won ? (
                <>
                  <div className="text-2xl font-extrabold text-emerald-400">+${result.winAmount.toFixed(2)}</div>
                  <div className="text-sm text-gray-400 mt-0.5">{result.outcome}</div>
                </>
              ) : (
                <>
                  <div className="text-2xl font-extrabold text-red-400">You Lose!</div>
                  <div className="text-sm text-gray-500 mt-0.5">{result.winner.charAt(0).toUpperCase() + result.winner.slice(1)} won</div>
                </>
              )}
            </motion.div>
          ) : dealMutation.isPending ? (
            <motion.div key="dealing" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="rounded-xl py-3 text-center text-gray-500 text-sm"
            >Dealing cards…</motion.div>
          ) : (
            <div className="rounded-xl py-3 text-center text-gray-600 text-sm">
              Choose your side and place a bet
            </div>
          )}
        </AnimatePresence>
      </div>

      {/* Bet side */}
      <div className="grid grid-cols-3 gap-2">
        {BET_OPTS.map((opt) => (
          <button key={opt.id} onClick={() => setBetOn(opt.id as typeof betOn)}
            className={`rounded-xl border-2 p-3 text-center transition-all bg-gradient-to-b ${opt.color} ${betOn === opt.id ? opt.border + " scale-105" : "border-gray-700 opacity-70"}`}
          >
            <div className="text-lg">{opt.label}</div>
            <div className={`text-xs font-bold mt-1 ${opt.text}`}>{opt.payout}</div>
          </button>
        ))}
      </div>

      {/* Controls */}
      <div className="rounded-xl border border-gray-700 bg-gray-900 p-4 space-y-3">
        <div className="flex items-center gap-2">
          <input type="number" min={5} max={player?.balance ?? 1000} value={bet}
            onChange={(e) => setBet(Math.max(5, Number(e.target.value)))}
            className="flex-1 bg-gray-800 border border-gray-600 rounded-lg px-3 py-2 text-white text-sm focus:outline-none"
          />
          <div className="flex gap-1">
            {[10, 25, 50, 100].map((v) => (
              <button key={v} onClick={() => setBet(v)}
                className={`px-2 py-1 rounded text-xs border transition-colors ${bet === v ? "border-emerald-500 bg-emerald-900/40 text-emerald-400" : "border-gray-600 text-gray-400 hover:border-gray-500"}`}
              >${v}</button>
            ))}
            <button onClick={() => setBet(Math.floor(player?.balance ?? 5))}
              disabled={!player || (player?.balance ?? 0) < 5}
              className="px-2 py-1 rounded text-xs border border-red-700 text-red-400 hover:bg-red-900/20 disabled:opacity-40 transition-colors font-bold"
            >🔥 Max</button>
          </div>
        </div>
        <button onClick={() => { setResult(null); dealMutation.mutate({ amount: bet, betOn }); }}
          disabled={dealMutation.isPending || !player || bet > (player?.balance ?? 0)}
          className="w-full py-3 rounded-xl font-bold text-lg text-white disabled:opacity-50 transition-all"
          style={{ background: dealMutation.isPending ? "hsl(228 30% 20%)" : "hsl(150 60% 30%)" }}
        >
          {dealMutation.isPending ? "Dealing…" : "DEAL"}
        </button>
      </div>
    </div>
  );
}
