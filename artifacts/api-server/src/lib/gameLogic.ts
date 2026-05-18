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
    id: "videopoker",
    name: "Video Poker",
    category: "Cards",
    description: "Hold your best cards and draw for a winning hand. Jacks or Better with 800x jackpot.",
    minBet: 5,
    maxBet: 200,
    houseEdge: "0.5%",
    icon: "videopoker",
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
];
