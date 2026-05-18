import { Router, type IRouter } from "express";
import {
  ListGamesResponse,
  SpinSlotsBody, SpinSlotsResponse,
  RollDiceBody, RollDiceResponse,
  SpinRouletteBody, SpinRouletteResponse,
  DealBlackjackBody, DealBlackjackResponse,
  HitBlackjackBody, HitBlackjackResponse,
  StandBlackjackBody, StandBlackjackResponse,
  DoubleBlackjackBody, DoubleBlackjackResponse,
  DealVideoPokerBody, DealVideoPokerResponse,
  DrawVideoPokerBody, DrawVideoPokerResponse,
  DealBaccaratBody, DealBaccaratResponse,
  DealWarBody, DealWarResponse,
  FlipCoinBody, FlipCoinResponse,
  PlayHiLoBody, PlayHiLoResponse,
  PlayKenoBody, PlayKenoResponse,
  DropPlinkoBody, DropPlinkoResponse,
} from "@workspace/api-zod";
import {
  spinReels, evalSlots, createDeck, shuffleDeck, handValue, drawCard,
  evalPokerHand, baccaratScore, randomCard,
  createBJSession, getBJSession, deleteBJSession,
  createVPSession, getVPSession, deleteVPSession,
  generateSessionId, GAMES_LIST, Card,
} from "../lib/gameLogic";
import { ensurePlayer, updatePlayerBalance, recordGameResult } from "../lib/playerHelper";
import { db, playerTable } from "@workspace/db";

const router: IRouter = Router();

router.get("/games", async (_req, res): Promise<void> => {
  res.json(ListGamesResponse.parse(GAMES_LIST));
});

// ─── SLOTS ────────────────────────────────────────────────────────────────────
router.post("/games/slots/spin", async (req, res): Promise<void> => {
  const parsed = SpinSlotsBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const player = await ensurePlayer();
  const { amount } = parsed.data;
  if (amount > player.balance || amount <= 0) {
    res.status(400).json({ error: "Invalid bet amount" });
    return;
  }

  const reels = spinReels();
  const { payline, multiplier, outcome } = evalSlots(reels);
  const winAmount = amount * multiplier;
  const delta = winAmount - amount;

  const updated = await updatePlayerBalance(
    delta,
    winAmount,
    amount,
    winAmount
  );

  await recordGameResult({
    game: "Slot Machine",
    betAmount: amount,
    winAmount,
    outcome,
    balanceAfter: updated.balance,
  });

  res.json(SpinSlotsResponse.parse({ reels, payline, outcome, multiplier, winAmount, newBalance: updated.balance }));
});

// ─── DICE ─────────────────────────────────────────────────────────────────────
router.post("/games/dice/roll", async (req, res): Promise<void> => {
  const parsed = RollDiceBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const player = await ensurePlayer();
  const { amount, betType } = parsed.data;
  if (amount > player.balance || amount <= 0) {
    res.status(400).json({ error: "Invalid bet amount" });
    return;
  }

  const d1 = Math.floor(Math.random() * 6) + 1;
  const d2 = Math.floor(Math.random() * 6) + 1;
  const total = d1 + d2;
  const dice = [d1, d2];

  let multiplier = 0;
  let outcome = "Loss";

  switch (betType) {
    case "pass":
      if ([7, 11].includes(total)) { multiplier = 2; outcome = "Win! Natural!"; }
      else if ([2, 3, 12].includes(total)) { multiplier = 0; outcome = "Craps! Loss"; }
      else { multiplier = 1.5; outcome = `Point is ${total}`; }
      break;
    case "dont_pass":
      if ([2, 3].includes(total)) { multiplier = 2; outcome = "Win!"; }
      else if ([7, 11].includes(total)) { multiplier = 0; outcome = "Loss"; }
      else { multiplier = 0.5; outcome = `Bar - Push`; }
      break;
    case "any_seven":
      if (total === 7) { multiplier = 5; outcome = "Win! Seven!"; }
      else { outcome = "Loss"; }
      break;
    case "any_craps":
      if ([2, 3, 12].includes(total)) { multiplier = 8; outcome = "Win! Craps!"; }
      else { outcome = "Loss"; }
      break;
    default:
      if (total > 7) { multiplier = 2; outcome = "Win! High!"; }
      else if (total === 7) { outcome = "Push"; multiplier = 1; }
      else { outcome = "Loss"; }
  }

  const winAmount = amount * multiplier;
  const delta = winAmount - amount;
  const updated = await updatePlayerBalance(delta, winAmount, amount, winAmount);

  await recordGameResult({ game: "Craps", betAmount: amount, winAmount, outcome, balanceAfter: updated.balance });

  res.json(RollDiceResponse.parse({ dice, total, outcome, winAmount, newBalance: updated.balance }));
});

// ─── ROULETTE ─────────────────────────────────────────────────────────────────
router.post("/games/roulette/spin", async (req, res): Promise<void> => {
  const parsed = SpinRouletteBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const player = await ensurePlayer();
  const { amount, betType, betValue } = parsed.data;
  if (amount > player.balance || amount <= 0) {
    res.status(400).json({ error: "Invalid bet amount" });
    return;
  }

  const number = Math.floor(Math.random() * 37); // 0-36
  const redNumbers = [1,3,5,7,9,12,14,16,18,19,21,23,25,27,30,32,34,36];
  const color = number === 0 ? "green" : redNumbers.includes(number) ? "red" : "black";

  let multiplier = 0;
  let outcome = "Loss";

  switch (betType) {
    case "red":
      if (color === "red") { multiplier = 2; outcome = `Red ${number} - Win!`; }
      else { outcome = `${color} ${number} - Loss`; }
      break;
    case "black":
      if (color === "black") { multiplier = 2; outcome = `Black ${number} - Win!`; }
      else { outcome = `${color} ${number} - Loss`; }
      break;
    case "odd":
      if (number !== 0 && number % 2 === 1) { multiplier = 2; outcome = `${number} Odd - Win!`; }
      else { outcome = `${number} - Loss`; }
      break;
    case "even":
      if (number !== 0 && number % 2 === 0) { multiplier = 2; outcome = `${number} Even - Win!`; }
      else { outcome = `${number} - Loss`; }
      break;
    case "low":
      if (number >= 1 && number <= 18) { multiplier = 2; outcome = `${number} Low - Win!`; }
      else { outcome = `${number} - Loss`; }
      break;
    case "high":
      if (number >= 19 && number <= 36) { multiplier = 2; outcome = `${number} High - Win!`; }
      else { outcome = `${number} - Loss`; }
      break;
    case "dozen1":
      if (number >= 1 && number <= 12) { multiplier = 3; outcome = `${number} 1st Dozen - Win!`; }
      else { outcome = `${number} - Loss`; }
      break;
    case "dozen2":
      if (number >= 13 && number <= 24) { multiplier = 3; outcome = `${number} 2nd Dozen - Win!`; }
      else { outcome = `${number} - Loss`; }
      break;
    case "dozen3":
      if (number >= 25 && number <= 36) { multiplier = 3; outcome = `${number} 3rd Dozen - Win!`; }
      else { outcome = `${number} - Loss`; }
      break;
    default: {
      const targetNum = parseInt(betValue || betType, 10);
      if (!isNaN(targetNum) && number === targetNum) {
        multiplier = 36;
        outcome = `${number} Straight Up - WIN!`;
      } else {
        outcome = `${number} ${color} - Loss`;
      }
    }
  }

  const winAmount = amount * multiplier;
  const delta = winAmount - amount;
  const updated = await updatePlayerBalance(delta, winAmount, amount, winAmount);
  await recordGameResult({ game: "Roulette", betAmount: amount, winAmount, outcome, balanceAfter: updated.balance });

  res.json(SpinRouletteResponse.parse({ number, color, outcome, multiplier, winAmount, newBalance: updated.balance }));
});

// ─── BLACKJACK ────────────────────────────────────────────────────────────────
router.post("/games/blackjack/deal", async (req, res): Promise<void> => {
  const parsed = DealBlackjackBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const player = await ensurePlayer();
  const { amount } = parsed.data;
  if (amount > player.balance || amount <= 0) {
    res.status(400).json({ error: "Invalid bet amount" });
    return;
  }

  // Deduct bet immediately
  await db.update(playerTable).set({ balance: player.balance - amount });

  let deck = shuffleDeck(createDeck());
  const playerCards: Card[] = [];
  const dealerCards: Card[] = [];

  for (let i = 0; i < 2; i++) {
    const { card: pc, remaining: r1 } = drawCard(deck);
    playerCards.push(pc);
    deck = r1;
    const { card: dc, remaining: r2 } = drawCard(deck);
    dealerCards.push(dc);
    deck = r2;
  }

  const sessionId = generateSessionId();
  createBJSession(sessionId, { deck, playerCards, dealerCards, betAmount: amount, playerId: player.id });

  const playerScore = handValue(playerCards);
  const dealerScore = dealerCards[0].value;

  // Check natural blackjack
  if (playerScore === 21) {
    const bjSession = getBJSession(sessionId)!;
    deleteBJSession(sessionId);
    const dealerFull = handValue(dealerCards);
    let winAmount = 0;
    let status = "blackjack";
    if (dealerFull === 21) {
      status = "push";
      winAmount = amount;
    } else {
      winAmount = amount * 2.5;
      status = "blackjack";
    }
    const delta = winAmount - amount;
    const updated = await updatePlayerBalance(delta + amount, winAmount, 0, winAmount);
    await recordGameResult({ game: "Blackjack", betAmount: amount, winAmount, outcome: status, balanceAfter: updated.balance });
    res.json(DealBlackjackResponse.parse({
      sessionId, playerCards, dealerCards,
      playerScore: 21, dealerScore: dealerFull,
      status, winAmount, newBalance: updated.balance, betAmount: amount, canDouble: false
    }));
    return;
  }

  const canDouble = player.balance - amount >= amount;
  res.json(DealBlackjackResponse.parse({
    sessionId, playerCards, dealerCards,
    playerScore, dealerScore, status: "playing",
    winAmount: 0, newBalance: player.balance - amount, betAmount: amount, canDouble
  }));
});

router.post("/games/blackjack/hit", async (req, res): Promise<void> => {
  const parsed = HitBlackjackBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const session = getBJSession(parsed.data.sessionId);
  if (!session) {
    res.status(400).json({ error: "Session not found" });
    return;
  }

  const { card, remaining } = drawCard(session.deck);
  session.playerCards.push(card);
  session.deck = remaining;

  const playerScore = handValue(session.playerCards);

  if (playerScore > 21) {
    deleteBJSession(parsed.data.sessionId);
    const player = await ensurePlayer();
    const updated = await updatePlayerBalance(0, 0, session.betAmount, 0);
    await recordGameResult({ game: "Blackjack", betAmount: session.betAmount, winAmount: 0, outcome: "bust", balanceAfter: updated.balance });
    res.json(HitBlackjackResponse.parse({
      sessionId: parsed.data.sessionId,
      playerCards: session.playerCards,
      dealerCards: session.dealerCards,
      playerScore, dealerScore: session.dealerCards[0].value,
      status: "bust", winAmount: 0, newBalance: updated.balance,
      betAmount: session.betAmount, canDouble: false
    }));
    return;
  }

  const player = await ensurePlayer();
  res.json(HitBlackjackResponse.parse({
    sessionId: parsed.data.sessionId,
    playerCards: session.playerCards,
    dealerCards: session.dealerCards,
    playerScore, dealerScore: session.dealerCards[0].value,
    status: "playing", winAmount: 0, newBalance: player.balance,
    betAmount: session.betAmount, canDouble: false
  }));
});

async function resolveBJ(sessionId: string, res: ReturnType<typeof Router>["res"] | any, extraBet = 0) {
  const session = getBJSession(sessionId);
  if (!session) {
    res.status(400).json({ error: "Session not found" });
    return;
  }
  deleteBJSession(sessionId);

  let dealerCards = [...session.dealerCards];
  let deck = session.deck;
  let dealerScore = handValue(dealerCards);
  while (dealerScore < 17) {
    const { card, remaining } = drawCard(deck);
    dealerCards.push(card);
    deck = remaining;
    dealerScore = handValue(dealerCards);
  }

  const playerScore = handValue(session.playerCards);
  const totalBet = session.betAmount + extraBet;

  let winAmount = 0;
  let status = "lost";

  if (playerScore > 21) {
    status = "bust";
  } else if (dealerScore > 21 || playerScore > dealerScore) {
    winAmount = totalBet * 2;
    status = "won";
  } else if (playerScore === dealerScore) {
    winAmount = totalBet;
    status = "push";
  } else {
    status = "lost";
  }

  const delta = winAmount - totalBet;
  const updated = await updatePlayerBalance(delta + totalBet, winAmount, 0, winAmount);
  await recordGameResult({ game: "Blackjack", betAmount: totalBet, winAmount, outcome: status, balanceAfter: updated.balance });

  return { sessionId, playerCards: session.playerCards, dealerCards, playerScore, dealerScore, status, winAmount, newBalance: updated.balance, betAmount: totalBet, canDouble: false };
}

router.post("/games/blackjack/stand", async (req, res): Promise<void> => {
  const parsed = StandBlackjackBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const result = await resolveBJ(parsed.data.sessionId, res);
  if (!result) return;
  res.json(StandBlackjackResponse.parse(result));
});

router.post("/games/blackjack/double", async (req, res): Promise<void> => {
  const parsed = DoubleBlackjackBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const session = getBJSession(parsed.data.sessionId);
  if (!session) {
    res.status(400).json({ error: "Session not found" });
    return;
  }

  const player = await ensurePlayer();
  if (player.balance < session.betAmount) {
    res.status(400).json({ error: "Insufficient funds to double down" });
    return;
  }

  // Deduct extra bet
  await db.update(playerTable).set({ balance: player.balance - session.betAmount });

  // Draw exactly one card
  const { card, remaining } = drawCard(session.deck);
  session.playerCards.push(card);
  session.deck = remaining;

  const result = await resolveBJ(parsed.data.sessionId, res, session.betAmount);
  if (!result) return;
  res.json(DoubleBlackjackResponse.parse(result));
});

// ─── VIDEO POKER ──────────────────────────────────────────────────────────────
router.post("/games/videopoker/deal", async (req, res): Promise<void> => {
  const parsed = DealVideoPokerBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const player = await ensurePlayer();
  const { amount } = parsed.data;
  if (amount > player.balance || amount <= 0) {
    res.status(400).json({ error: "Invalid bet amount" });
    return;
  }

  await db.update(playerTable).set({ balance: player.balance - amount });

  let deck = shuffleDeck(createDeck());
  const hand: Card[] = [];
  for (let i = 0; i < 5; i++) {
    const { card, remaining } = drawCard(deck);
    hand.push(card);
    deck = remaining;
  }

  const sessionId = generateSessionId();
  createVPSession(sessionId, { deck, hand, betAmount: amount, playerId: player.id });

  res.json(DealVideoPokerResponse.parse({
    sessionId, hand, phase: "deal",
    handRank: null, multiplier: 0, winAmount: 0,
    newBalance: player.balance - amount, betAmount: amount
  }));
});

router.post("/games/videopoker/draw", async (req, res): Promise<void> => {
  const parsed = DrawVideoPokerBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const session = getVPSession(parsed.data.sessionId);
  if (!session) {
    res.status(400).json({ error: "Session not found" });
    return;
  }
  deleteVPSession(parsed.data.sessionId);

  const holdIndices = new Set(parsed.data.holdIndices);
  let deck = session.deck;
  const newHand = session.hand.map((card, i) => {
    if (holdIndices.has(i)) return card;
    const { card: newCard, remaining } = drawCard(deck);
    deck = remaining;
    return newCard;
  });

  const { rank, multiplier } = evalPokerHand(newHand);
  const winAmount = session.betAmount * multiplier;
  const delta = winAmount - session.betAmount;
  const updated = await updatePlayerBalance(delta + session.betAmount, winAmount, 0, winAmount);
  await recordGameResult({ game: "Video Poker", betAmount: session.betAmount, winAmount, outcome: rank, balanceAfter: updated.balance });

  res.json(DrawVideoPokerResponse.parse({
    sessionId: parsed.data.sessionId, hand: newHand, phase: "draw",
    handRank: rank, multiplier, winAmount,
    newBalance: updated.balance, betAmount: session.betAmount
  }));
});

// ─── BACCARAT ─────────────────────────────────────────────────────────────────
router.post("/games/baccarat/deal", async (req, res): Promise<void> => {
  const parsed = DealBaccaratBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const player = await ensurePlayer();
  const { amount, betOn } = parsed.data;
  if (amount > player.balance || amount <= 0) {
    res.status(400).json({ error: "Invalid bet amount" });
    return;
  }

  let deck = shuffleDeck(createDeck());
  const playerCards: Card[] = [];
  const bankerCards: Card[] = [];

  for (let i = 0; i < 2; i++) {
    const { card: pc, remaining: r1 } = drawCard(deck);
    playerCards.push(pc);
    deck = r1;
    const { card: bc, remaining: r2 } = drawCard(deck);
    bankerCards.push(bc);
    deck = r2;
  }

  const playerScore = baccaratScore(playerCards);
  const bankerScore = baccaratScore(bankerCards);

  // Drawing rules
  if (playerScore <= 5) {
    const { card, remaining } = drawCard(deck);
    playerCards.push(card);
    deck = remaining;
  }
  const finalPlayerScore = baccaratScore(playerCards);
  if (bankerScore <= 5 && (playerCards.length < 3 || bankerScore <= 2 || baccaratScore(playerCards) >= 4)) {
    if (bankerScore < 8) {
      const { card, remaining } = drawCard(deck);
      bankerCards.push(card);
    }
  }
  const finalBankerScore = baccaratScore(bankerCards);

  let winner = "tie";
  if (finalPlayerScore > finalBankerScore) winner = "player";
  else if (finalBankerScore > finalPlayerScore) winner = "banker";

  let multiplier = 0;
  let outcome = "Loss";
  if (betOn === "player" && winner === "player") { multiplier = 2; outcome = "Win! Player wins!"; }
  else if (betOn === "banker" && winner === "banker") { multiplier = 1.95; outcome = "Win! Banker wins!"; }
  else if (betOn === "tie" && winner === "tie") { multiplier = 9; outcome = "Win! Tie!"; }
  else if (winner === "tie" && betOn !== "tie") { multiplier = 1; outcome = "Push - Tie"; }
  else { outcome = `Loss - ${winner === "player" ? "Player" : "Banker"} wins`; }

  const winAmount = amount * multiplier;
  const delta = winAmount - amount;
  const updated = await updatePlayerBalance(delta, winAmount, amount, winAmount);
  await recordGameResult({ game: "Baccarat", betAmount: amount, winAmount, outcome, balanceAfter: updated.balance });

  res.json(DealBaccaratResponse.parse({
    playerCards, bankerCards,
    playerScore: finalPlayerScore, bankerScore: finalBankerScore,
    winner, outcome, winAmount, newBalance: updated.balance
  }));
});

// ─── WAR ──────────────────────────────────────────────────────────────────────
router.post("/games/war/deal", async (req, res): Promise<void> => {
  const parsed = DealWarBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const player = await ensurePlayer();
  const { amount } = parsed.data;
  if (amount > player.balance || amount <= 0) {
    res.status(400).json({ error: "Invalid bet amount" });
    return;
  }

  const deck = shuffleDeck(createDeck());
  const { card: playerCard, remaining: r1 } = drawCard(deck);
  const { card: dealerCard } = drawCard(r1);

  let outcome = "Loss";
  let winAmount = 0;
  if (playerCard.value > dealerCard.value) { outcome = "Win!"; winAmount = amount * 2; }
  else if (playerCard.value === dealerCard.value) { outcome = "Tie!"; winAmount = amount * 1.5; }
  else { outcome = "Loss"; }

  const delta = winAmount - amount;
  const updated = await updatePlayerBalance(delta, winAmount, amount, winAmount);
  await recordGameResult({ game: "Casino War", betAmount: amount, winAmount, outcome, balanceAfter: updated.balance });

  res.json(DealWarResponse.parse({ playerCard, dealerCard, outcome, winAmount, newBalance: updated.balance }));
});

// ─── COIN FLIP ────────────────────────────────────────────────────────────────
router.post("/games/coinflip/flip", async (req, res): Promise<void> => {
  const parsed = FlipCoinBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const player = await ensurePlayer();
  const { amount, choice } = parsed.data;
  if (amount > player.balance || amount <= 0) {
    res.status(400).json({ error: "Invalid bet amount" });
    return;
  }

  const flip = Math.random() < 0.49 ? "heads" : "tails"; // slight house edge
  const won = flip === choice;
  const winAmount = won ? amount * 2 : 0;
  const outcome = won ? `Win! ${flip}!` : `Loss - ${flip}`;

  const delta = winAmount - amount;
  const updated = await updatePlayerBalance(delta, winAmount, amount, winAmount);
  await recordGameResult({ game: "Coin Flip", betAmount: amount, winAmount, outcome, balanceAfter: updated.balance });

  res.json(FlipCoinResponse.parse({ result: flip, outcome, winAmount, newBalance: updated.balance }));
});

// ─── HI-LO ────────────────────────────────────────────────────────────────────
router.post("/games/hilo/play", async (req, res): Promise<void> => {
  const parsed = PlayHiLoBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const player = await ensurePlayer();
  const { amount, guess, currentCard } = parsed.data;
  if (amount > player.balance || amount <= 0) {
    res.status(400).json({ error: "Invalid bet amount" });
    return;
  }

  const deck = shuffleDeck(createDeck());
  const { card: newCard, remaining } = drawCard(deck);
  const nextCard = drawCard(remaining).card;

  const won =
    (guess === "higher" && newCard.value > currentCard.value) ||
    (guess === "lower" && newCard.value < currentCard.value);
  const tied = newCard.value === currentCard.value;

  const winAmount = won ? amount * 2 : tied ? amount : 0;
  const outcome = won ? `Win! ${newCard.rank} is ${guess}!` : tied ? "Push - Same value!" : `Loss - ${newCard.rank}`;

  const delta = winAmount - amount;
  const updated = await updatePlayerBalance(delta, winAmount, amount, winAmount);
  await recordGameResult({ game: "Hi-Lo", betAmount: amount, winAmount, outcome, balanceAfter: updated.balance });

  res.json(PlayHiLoResponse.parse({ previousCard: currentCard, newCard, outcome, winAmount, newBalance: updated.balance, nextCard }));
});

// ─── KENO ─────────────────────────────────────────────────────────────────────
const KENO_PAYOUTS: Record<number, Record<number, number>> = {
  1: { 1: 3 },
  2: { 2: 12 },
  3: { 2: 1, 3: 16 },
  4: { 2: 1, 3: 4, 4: 50 },
  5: { 3: 2, 4: 10, 5: 100 },
  6: { 3: 1, 4: 5, 5: 50, 6: 500 },
  7: { 4: 3, 5: 20, 6: 100, 7: 1000 },
  8: { 5: 10, 6: 50, 7: 500, 8: 5000 },
  9: { 5: 5, 6: 25, 7: 200, 8: 2000, 9: 10000 },
  10: { 5: 2, 6: 15, 7: 100, 8: 1000, 9: 5000, 10: 50000 },
};

router.post("/games/keno/play", async (req, res): Promise<void> => {
  const parsed = PlayKenoBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const player = await ensurePlayer();
  const { amount, picks } = parsed.data;
  if (amount > player.balance || amount <= 0) {
    res.status(400).json({ error: "Invalid bet amount" });
    return;
  }
  if (picks.length < 1 || picks.length > 10) {
    res.status(400).json({ error: "Pick between 1 and 10 numbers" });
    return;
  }

  // Draw 20 numbers from 1-80
  const pool = Array.from({ length: 80 }, (_, i) => i + 1);
  const drawn: number[] = [];
  for (let i = 0; i < 20; i++) {
    const idx = Math.floor(Math.random() * pool.length);
    drawn.push(pool[idx]);
    pool.splice(idx, 1);
  }

  const matches = picks.filter((p) => drawn.includes(p));
  const matchCount = matches.length;
  const payoutTable = KENO_PAYOUTS[picks.length] || {};
  const multiplier = payoutTable[matchCount] || 0;
  const winAmount = amount * multiplier;
  const outcome = winAmount > 0 ? `${matchCount} matches - Win!` : `${matchCount} matches - Loss`;

  const delta = winAmount - amount;
  const updated = await updatePlayerBalance(delta, winAmount, amount, winAmount);
  await recordGameResult({ game: "Keno", betAmount: amount, winAmount, outcome, balanceAfter: updated.balance });

  res.json(PlayKenoResponse.parse({ picks, drawn, matches, matchCount, multiplier, winAmount, newBalance: updated.balance }));
});

// ─── PLINKO ───────────────────────────────────────────────────────────────────
const PLINKO_MULTIPLIERS: Record<string, Record<number, number[]>> = {
  low: {
    8:  [5.6, 2.1, 1.1, 1.0, 0.5, 1.0, 1.1, 2.1, 5.6],
    12: [8.9, 3.0, 1.4, 1.1, 1.0, 0.5, 1.0, 1.1, 1.4, 3.0, 8.9],
    16: [16, 9.0, 2.1, 1.4, 1.1, 1.0, 0.5, 0.3, 0.5, 1.0, 1.1, 1.4, 2.1, 9.0, 16],
  },
  medium: {
    8:  [13, 3.0, 1.3, 0.7, 0.4, 0.7, 1.3, 3.0, 13],
    12: [33, 11, 4.0, 2.0, 1.1, 0.6, 0.3, 0.6, 1.1, 2.0, 4.0, 11, 33],
    16: [85, 31, 16, 7.0, 3.0, 1.5, 0.7, 0.2, 0.2, 0.7, 1.5, 3.0, 7.0, 16, 31, 85],
  },
  high: {
    8:  [29, 4.0, 1.5, 0.3, 0.2, 0.3, 1.5, 4.0, 29],
    12: [170, 24, 8.1, 2.0, 0.7, 0.2, 0.2, 0.2, 0.7, 2.0, 8.1, 24, 170],
    16: [1000, 130, 26, 9.0, 4.0, 2.0, 0.2, 0.2, 0.2, 0.2, 2.0, 4.0, 9.0, 26, 130, 1000],
  },
};

router.post("/games/plinko/drop", async (req, res): Promise<void> => {
  const parsed = DropPlinkoBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const player = await ensurePlayer();
  const { amount, rows, risk } = parsed.data;
  if (amount > player.balance || amount <= 0) {
    res.status(400).json({ error: "Invalid bet amount" });
    return;
  }

  const path: string[] = [];
  let slot = 0;
  for (let i = 0; i < rows; i++) {
    const goRight = Math.random() < 0.5;
    path.push(goRight ? "right" : "left");
    if (goRight) slot++;
  }

  const multipliersForRisk = PLINKO_MULTIPLIERS[risk][rows];
  const multiplier = multipliersForRisk[slot] ?? 0;
  const winAmount = parseFloat((amount * multiplier).toFixed(2));
  const outcome = winAmount >= amount ? `${multiplier}x — Win!` : `${multiplier}x — Loss`;

  const delta = winAmount - amount;
  const updated = await updatePlayerBalance(delta, winAmount, amount, winAmount);
  await recordGameResult({ game: "Plinko", betAmount: amount, winAmount, outcome, balanceAfter: updated.balance });

  res.json(DropPlinkoResponse.parse({ path, slot, multiplier, winAmount, newBalance: updated.balance, outcome }));
});

export default router;
