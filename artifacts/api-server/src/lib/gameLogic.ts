export type Suit = "spades" | "hearts" | "diamonds" | "clubs";
export type Rank = "A" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9" | "10" | "J" | "Q" | "K";

export interface Card {
  suit: Suit;
  rank: Rank;
  value: number;
}

const SUITS: Suit[] = ["spades", "hearts", "diamonds", "clubs"];
const RANKS: Rank[] = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "10", "J", "Q", "K"];

function cardValue(rank: Rank): number {
  if (["J", "Q", "K"].includes(rank)) return 10;
  if (rank === "A") return 11;
  return parseInt(rank, 10);
}

export function createDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({ suit, rank, value: cardValue(rank) });
    }
  }
  return deck;
}

export function shuffleDeck(deck: Card[]): Card[] {
  const d = [...deck];
  for (let i = d.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [d[i], d[j]] = [d[j], d[i]];
  }
  return d;
}

export function drawCard(deck: Card[]): { card: Card; remaining: Card[] } {
  const card = deck[deck.length - 1];
  return { card, remaining: deck.slice(0, -1) };
}

export function handValue(cards: Card[]): number {
  let total = cards.reduce((sum, c) => sum + c.value, 0);
  let aces = cards.filter((c) => c.rank === "A").length;
  while (total > 21 && aces > 0) {
    total -= 10;
    aces--;
  }
  return total;
}

export function randomCard(): Card {
  const deck = shuffleDeck(createDeck());
  return deck[0];
}

// Slot machine symbols
export const SLOT_SYMBOLS = ["7", "BAR", "BAR", "Cherry", "Cherry", "Cherry", "Lemon", "Lemon", "Orange", "Grape"];

export function spinReels(): string[][] {
  const reels: string[][] = [];
  for (let col = 0; col < 3; col++) {
    const reel: string[] = [];
    for (let row = 0; row < 3; row++) {
      reel.push(SLOT_SYMBOLS[Math.floor(Math.random() * SLOT_SYMBOLS.length)]);
    }
    reels.push(reel);
  }
  return reels;
}

export function evalSlots(reels: string[][]): { payline: string[]; multiplier: number; outcome: string } {
  const payline = [reels[0][1], reels[1][1], reels[2][1]];
  const [a, b, c] = payline;

  if (a === b && b === c) {
    if (a === "7") return { payline, multiplier: 50, outcome: "JACKPOT - Triple 7s!" };
    if (a === "BAR") return { payline, multiplier: 20, outcome: "Big Win - Triple BAR!" };
    if (a === "Cherry") return { payline, multiplier: 10, outcome: "Win - Triple Cherry!" };
    return { payline, multiplier: 5, outcome: `Win - Triple ${a}!` };
  }
  if (a === b || b === c || a === c) {
    return { payline, multiplier: 2, outcome: "Small Win - Pair!" };
  }
  if (payline.includes("Cherry")) {
    return { payline, multiplier: 1.5, outcome: "Cherry Win!" };
  }
  return { payline, multiplier: 0, outcome: "No Win" };
}

export function evalPokerHand(hand: Card[]): { rank: string; multiplier: number } {
  const values = hand.map((c) => c.value).sort((a, b) => a - b);
  const suits = hand.map((c) => c.suit);
  const ranks = hand.map((c) => c.rank);

  const isFlush = suits.every((s) => s === suits[0]);
  const valueCounts = values.reduce((acc: Record<number, number>, v) => {
    acc[v] = (acc[v] || 0) + 1;
    return acc;
  }, {});
  const counts = Object.values(valueCounts).sort((a, b) => b - a);

  const rankCounts = ranks.reduce((acc: Record<string, number>, r) => {
    acc[r] = (acc[r] || 0) + 1;
    return acc;
  }, {});
  const rankCountVals = Object.values(rankCounts).sort((a, b) => b - a);

  const uniqueValues = [...new Set(values)].sort((a, b) => a - b);
  const isStraight =
    uniqueValues.length === 5 &&
    uniqueValues[4] - uniqueValues[0] === 4;

  const isRoyalFlush =
    isFlush && isStraight && values[0] === 10;

  if (isRoyalFlush) return { rank: "Royal Flush", multiplier: 800 };
  if (isFlush && isStraight) return { rank: "Straight Flush", multiplier: 50 };
  if (rankCountVals[0] === 4) return { rank: "Four of a Kind", multiplier: 25 };
  if (rankCountVals[0] === 3 && rankCountVals[1] === 2) return { rank: "Full House", multiplier: 9 };
  if (isFlush) return { rank: "Flush", multiplier: 6 };
  if (isStraight) return { rank: "Straight", multiplier: 4 };
  if (rankCountVals[0] === 3) return { rank: "Three of a Kind", multiplier: 3 };
  if (rankCountVals[0] === 2 && rankCountVals[1] === 2) return { rank: "Two Pair", multiplier: 2 };

  const pairs = Object.entries(rankCounts).filter(([, c]) => c >= 2);
  const highPairRanks = ["J", "Q", "K", "A"];
  const hasJacksOrBetter = pairs.some(([r]) => highPairRanks.includes(r));
  if (hasJacksOrBetter) return { rank: "Jacks or Better", multiplier: 1 };

  return { rank: "No Hand", multiplier: 0 };
}

export function baccaratScore(cards: Card[]): number {
  return cards.reduce((sum, c) => (sum + (c.value >= 10 ? 0 : c.value)) % 10, 0);
}

// Session store for multi-step games (blackjack, video poker)
interface BlackjackSession {
  deck: Card[];
  playerCards: Card[];
  dealerCards: Card[];
  betAmount: number;
  playerId: number;
}

interface VideoPokerSession {
  deck: Card[];
  hand: Card[];
  betAmount: number;
  playerId: number;
}

const bjSessions = new Map<string, BlackjackSession>();
const vpSessions = new Map<string, VideoPokerSession>();

export function createBJSession(id: string, session: BlackjackSession) {
  bjSessions.set(id, session);
}

export function getBJSession(id: string): BlackjackSession | undefined {
  return bjSessions.get(id);
}

export function deleteBJSession(id: string) {
  bjSessions.delete(id);
}

export function createVPSession(id: string, session: VideoPokerSession) {
  vpSessions.set(id, session);
}

export function getVPSession(id: string): VideoPokerSession | undefined {
  return vpSessions.get(id);
}

export function deleteVPSession(id: string) {
  vpSessions.delete(id);
}

export function generateSessionId(): string {
  return Math.random().toString(36).substring(2, 15) + Date.now().toString(36);
}

// ─── TEXAS HOLD'EM POKER ─────────────────────────────────────────────────────

function pokerRankNum(rank: Rank): number {
  const map: Record<string, number> = {
    "2": 2, "3": 3, "4": 4, "5": 5, "6": 6, "7": 7, "8": 8,
    "9": 9, "10": 10, J: 11, Q: 12, K: 13, A: 14,
  };
  return map[rank] ?? 0;
}

function combos<T>(arr: T[], k: number): T[][] {
  if (k === 0) return [[]];
  if (arr.length < k) return [];
  const [first, ...rest] = arr;
  return [
    ...combos(rest, k - 1).map((c) => [first, ...c]),
    ...combos(rest, k),
  ];
}

export interface PokerHandResult {
  rankNum: number;
  rankName: string;
  tiebreaker: number[];
}

function evalFive(cards: Card[]): PokerHandResult {
  const nums = cards.map((c) => pokerRankNum(c.rank)).sort((a, b) => b - a);
  const suits = cards.map((c) => c.suit);
  const isFlush = suits.every((s) => s === suits[0]);
  const uniq = [...new Set(nums)].sort((a, b) => b - a);
  let isStraight = uniq.length === 5 && uniq[0] - uniq[4] === 4;
  let sHigh = isStraight ? uniq[0] : 0;
  if (!isStraight && nums[0] === 14 && uniq.slice(1).join(",") === "5,4,3,2") {
    isStraight = true; sHigh = 5;
  }
  const cm = nums.reduce((a: Record<number, number>, n) => { a[n] = (a[n] || 0) + 1; return a; }, {});
  const g = Object.entries(cm)
    .map(([n, c]) => ({ n: Number(n), c }))
    .sort((a, b) => b.c - a.c || b.n - a.n);
  if (isFlush && isStraight && sHigh === 14) return { rankNum: 9, rankName: "Royal Flush", tiebreaker: [14] };
  if (isFlush && isStraight) return { rankNum: 8, rankName: "Straight Flush", tiebreaker: [sHigh] };
  if (g[0].c === 4) return { rankNum: 7, rankName: "Four of a Kind", tiebreaker: [g[0].n, g[1]?.n ?? 0] };
  if (g[0].c === 3 && g[1]?.c === 2) return { rankNum: 6, rankName: "Full House", tiebreaker: [g[0].n, g[1].n] };
  if (isFlush) return { rankNum: 5, rankName: "Flush", tiebreaker: nums };
  if (isStraight) return { rankNum: 4, rankName: "Straight", tiebreaker: [sHigh] };
  if (g[0].c === 3) return { rankNum: 3, rankName: "Three of a Kind", tiebreaker: [g[0].n, ...nums.filter((n) => n !== g[0].n)] };
  if (g[0].c === 2 && g[1]?.c === 2) return { rankNum: 2, rankName: "Two Pair", tiebreaker: [g[0].n, g[1].n, g[2]?.n ?? 0] };
  if (g[0].c === 2) return { rankNum: 1, rankName: "Pair", tiebreaker: [g[0].n, ...nums.filter((n) => n !== g[0].n)] };
  return { rankNum: 0, rankName: "High Card", tiebreaker: nums };
}

function cmpHands(a: PokerHandResult, b: PokerHandResult): number {
  if (a.rankNum !== b.rankNum) return a.rankNum - b.rankNum;
  for (let i = 0; i < Math.max(a.tiebreaker.length, b.tiebreaker.length); i++) {
    const d = (a.tiebreaker[i] ?? 0) - (b.tiebreaker[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

export function bestPokerHand(cards: Card[]): PokerHandResult {
  if (cards.length <= 5) return evalFive(cards);
  const cs = combos(cards, 5);
  let best = evalFive(cs[0]);
  for (const c of cs.slice(1)) { const h = evalFive(c); if (cmpHands(h, best) > 0) best = h; }
  return best;
}

function preflopStrength(cards: Card[]): number {
  const [c1, c2] = cards;
  const r1 = pokerRankNum(c1.rank), r2 = pokerRankNum(c2.rank);
  const hi = Math.max(r1, r2), lo = Math.min(r1, r2);
  const isPair = r1 === r2, isSuited = c1.suit === c2.suit;
  if (isPair) return Math.min(0.95, 0.52 + (hi - 2) * 0.031);
  if (hi === 14 && lo >= 13) return 0.85 + (isSuited ? 0.04 : 0);
  if (hi === 14 && lo >= 12) return 0.72 + (isSuited ? 0.04 : 0);
  if (hi === 14 && lo >= 10) return 0.60 + (isSuited ? 0.04 : 0);
  if (hi >= 12 && lo >= 10) return 0.52 + (isSuited ? 0.04 : 0);
  if (isSuited && Math.abs(r1 - r2) <= 2 && hi >= 9) return 0.46;
  if (hi >= 11) return 0.36;
  return Math.max(0.10, 0.12 + (hi + lo) / 130);
}

function postflopStrength(rankNum: number): number {
  return ([0.12, 0.28, 0.42, 0.55, 0.67, 0.76, 0.85, 0.91, 0.96, 1.0])[rankNum] ?? 0.12;
}

export interface PokerBot {
  name: string;
  chips: number;
  holeCards: Card[];
  roundBet: number;
  totalBet: number;
  folded: boolean;
}

export interface PokerResult {
  winner: string;
  winAmount: number;
  playerProfit: number;
  revealedHands: { name: string; handRank: string; cards: Card[] }[];
}

export interface PokerSession {
  deck: Card[];
  playerHoleCards: Card[];
  communityCards: Card[];
  bots: PokerBot[];
  pot: number;
  playerChips: number;
  playerRoundBet: number;
  playerTotalBet: number;
  playerFolded: boolean;
  stage: "preflop" | "flop" | "turn" | "river" | "showdown";
  roundHighBet: number;
  bigBlind: number;
  handOver: boolean;
  result?: PokerResult;
  actions: string[];
}

const pokerSessions = new Map<string, PokerSession>();
export const createPokerSession = (id: string, s: PokerSession) => pokerSessions.set(id, s);
export const getPokerSession = (id: string) => pokerSessions.get(id);
export const deletePokerSession = (id: string) => pokerSessions.delete(id);

export function pokerBotDecision(
  bot: PokerBot,
  communityCards: Card[],
  roundHighBet: number,
  pot: number,
): { action: "fold" | "call" | "check" | "raise"; amount: number } {
  const strength =
    communityCards.length === 0
      ? preflopStrength(bot.holeCards)
      : postflopStrength(bestPokerHand([...bot.holeCards, ...communityCards]).rankNum);
  const noise = (Math.random() - 0.5) * 0.18;
  const s = Math.max(0, Math.min(1, strength + noise));
  const toCall = Math.min(bot.chips, roundHighBet - bot.roundBet);
  if (toCall === 0) {
    if (s > 0.62 && bot.chips > 0) {
      return { action: "raise", amount: Math.min(bot.chips, Math.max(Math.floor(pot * 0.4), roundHighBet * 2, 2)) };
    }
    return { action: "check", amount: 0 };
  }
  const potOdds = toCall / (pot + toCall + 1);
  if (s < 0.20 || (s < 0.28 && potOdds > 0.3)) return { action: "fold", amount: 0 };
  if (s > 0.70 && bot.chips > toCall * 2) {
    return { action: "raise", amount: Math.min(bot.chips, Math.max(Math.floor(pot * 0.5), toCall * 2)) };
  }
  return { action: "call", amount: toCall };
}

export const GAMES_LIST = [
  {
    id: "slots",
    name: "Slot Machine",
    category: "Instant",
    description: "Spin the reels and match symbols for big payouts. Hit the jackpot with Triple 7s!",
    minBet: 1,
    maxBet: 500,
    houseEdge: "5%",
    icon: "slots",
  },
  {
    id: "blackjack",
    name: "Blackjack",
    category: "Cards",
    description: "Beat the dealer to 21 without going bust. Classic Vegas rules with double down.",
    minBet: 5,
    maxBet: 1000,
    houseEdge: "0.5%",
    icon: "blackjack",
  },
  {
    id: "roulette",
    name: "Roulette",
    category: "Wheel",
    description: "Place your bets on numbers, colors, or groups. European roulette with 37 pockets.",
    minBet: 1,
    maxBet: 500,
    houseEdge: "2.7%",
    icon: "roulette",
  },
  {
    id: "poker",
    name: "Texas Hold'em",
    category: "Cards",
    description: "Outplay 4 AI opponents in real Texas Hold'em. Bluff, raise, and take the pot.",
    minBet: 20,
    maxBet: 5000,
    houseEdge: "0%",
    icon: "poker",
  },
  {
    id: "dice",
    name: "Craps",
    category: "Dice",
    description: "Roll the dice and bet on the outcome. Pass line, don't pass, and special bets.",
    minBet: 1,
    maxBet: 500,
    houseEdge: "1.4%",
    icon: "dice",
  },
  {
    id: "baccarat",
    name: "Baccarat",
    category: "Cards",
    description: "Bet on Player, Banker, or Tie. The elegant high-roller card game.",
    minBet: 10,
    maxBet: 1000,
    houseEdge: "1.06%",
    icon: "baccarat",
  },
  {
    id: "war",
    name: "Casino War",
    category: "Cards",
    description: "One card each — highest card wins. Simple, fast, and thrilling.",
    minBet: 1,
    maxBet: 500,
    houseEdge: "2.88%",
    icon: "war",
  },
  {
    id: "coinflip",
    name: "Coin Flip",
    category: "Instant",
    description: "Heads or tails — 50/50 shot at doubling your money.",
    minBet: 1,
    maxBet: 1000,
    houseEdge: "2%",
    icon: "coinflip",
  },
  {
    id: "hilo",
    name: "Hi-Lo",
    category: "Cards",
    description: "Guess if the next card is higher or lower. Chain wins for multiplied payouts.",
    minBet: 1,
    maxBet: 500,
    houseEdge: "2%",
    icon: "hilo",
  },
  {
    id: "keno",
    name: "Keno",
    category: "Instant",
    description: "Pick up to 10 numbers from 1-80. Match the most for massive multipliers.",
    minBet: 1,
    maxBet: 100,
    houseEdge: "20%",
    icon: "keno",
  },
  {
    id: "plinko",
    name: "Plinko",
    category: "Instant",
    description: "Drop a ball through a peg board and watch it bounce into a multiplier slot.",
    minBet: 1,
    maxBet: 500,
    houseEdge: "1-2%",
    icon: "plinko",
  },
  {
    id: "videopoker",
    name: "Video Poker",
    category: "Cards",
    description: "Jacks or Better — hold your best cards and draw for winning poker hands.",
    minBet: 5,
    maxBet: 500,
    houseEdge: "0.46%",
    icon: "videopoker",
  },
  {
    id: "crash",
    name: "Crash",
    category: "Instant",
    description: "Set your target multiplier and watch the rocket soar — cash out before it crashes!",
    minBet: 1,
    maxBet: 500,
    houseEdge: "3%",
    icon: "crash",
  },
  {
    id: "wheel",
    name: "Fortune Wheel",
    category: "Wheel",
    description: "Spin the fortune wheel and land on multipliers up to 5× your bet.",
    minBet: 1,
    maxBet: 500,
    houseEdge: "4%",
    icon: "wheel",
  },
  {
    id: "dragontiger",
    name: "Dragon Tiger",
    category: "Cards",
    description: "Dragon or Tiger — one card each, highest card wins. Simple and lightning-fast!",
    minBet: 5,
    maxBet: 1000,
    houseEdge: "3.73%",
    icon: "dragontiger",
  },
  {
    id: "sicbo",
    name: "Sic Bo",
    category: "Dice",
    description: "Ancient Asian dice game. Bet on the outcome of three dice for payouts up to 62×.",
    minBet: 1,
    maxBet: 500,
    houseEdge: "2.78%",
    icon: "sicbo",
  },
];
