export const RULES = { decks: 6, minBet: 10, maxBet: 1000, startChips: 1000, maxHands: 4 };

export class BlackjackModel {
    constructor(saved = null, random = Math.random) {
        this.suits = ["H", "D", "C", "S"];
        this.ranks = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "T", "J", "Q", "K"];
        this.random = random;

        this.deck = [];
        this.dealerHand = [];
        this.hands = [];
        this.active = 0;
        this.phase = "bet"; // bet, insurance, play, done
        this.chips = RULES.startChips;
        this.bet = 0;
        this.lastBet = 0;
        this.insurance = 0;
        this.history = [];

        // Ignore anything saved that isn't a complete game
        if ([saved?.deck, saved?.hands, saved?.dealerHand, saved?.history].every(Array.isArray)) Object.assign(this, saved);
        if (!this.deck.length) this.createDeck();
    }

    // Everything needed to carry on after a refresh, even in the middle of a hand
    toJSON() {
        const { deck, dealerHand, hands, active, phase, chips, bet, lastBet, insurance, history } = this;
        return { deck, dealerHand, hands, active, phase, chips, bet, lastBet, insurance, history };
    }

    // Create a fresh six-deck shoe
    createDeck() {
        this.deck = [];
        for (let i = 0; i < RULES.decks; i++) {
            for (let suit of this.suits) {
                for (let rank of this.ranks) this.deck.push(rank + suit);
            }
        }
        this.shuffleDeck();
    }

    // Shuffle the deck using the Fisher-Yates algorithm
    shuffleDeck() {
        for (let i = this.deck.length - 1; i > 0; i--) {
            const j = Math.floor(this.random() * (i + 1));
            [this.deck[i], this.deck[j]] = [this.deck[j], this.deck[i]];
        }
    }

    // Value of one card, with an ace as 11
    static cardValue(card) {
        const rank = card.slice(0, -1);
        if (rank === "A") return 11;
        return "TJQK".includes(rank) ? 10 : parseInt(rank);
    }

    // Best total for a hand. Soft means an ace still counts as 11
    static score(cards) {
        let total = cards.reduce((sum, card) => sum + BlackjackModel.cardValue(card), 0);
        let aces = cards.filter(card => card[0] === "A").length;
        while (total > 21 && aces) {
            total -= 10;
            aces--;
        }
        return { total, soft: aces > 0 };
    }

    get hand() { return this.hands[this.active]; }

    isBlackjack(cards) {
        return cards.length === 2 && BlackjackModel.score(cards).total === 21;
    }

    // ---- Betting ----
    addToBet(amount) {
        if (this.phase !== "bet") return false;
        const next = Math.min(this.bet + amount, this.chips, RULES.maxBet);
        const bet = next - (next % RULES.minBet);
        if (bet === this.bet) return false;
        this.bet = bet;
        return true;
    }

    clearBet() { if (this.phase === "bet") this.bet = 0; }

    // Clear the table and put the last bet back, if it can be paid
    startNewGame() {
        this.dealerHand = [];
        this.hands = [];
        this.active = 0;
        this.insurance = 0;
        this.phase = "bet";
        this.bet = 0;
        this.addToBet(this.lastBet);
    }

    refill() {
        if (this.chips < RULES.minBet) this.chips = RULES.startChips;
    }

    // ---- Playing ----
    canDeal() { return this.phase === "bet" && this.bet >= RULES.minBet && this.bet <= this.chips; }

    deal() {
        if (!this.canDeal()) return false;
        if (this.deck.length < RULES.decks * 13) this.createDeck();
        this.chips -= this.bet;
        this.lastBet = this.bet;
        this.hands = [{ cards: [], bet: this.bet, status: "play" }];
        this.dealerHand = [];
        for (let i = 0; i < 2; i++) {
            this.hands[0].cards.push(this.deck.pop());
            this.dealerHand.push(this.deck.pop());
        }
        this.active = 0;
        this.insurance = 0;
        if (this.dealerHand[0][0] === "A" && this.chips >= this.bet / 2) this.phase = "insurance";
        else this.checkBlackjack();
        return true;
    }

    answerInsurance(take) {
        if (this.phase !== "insurance") return false;
        if (take) {
            this.insurance = this.bet / 2;
            this.chips -= this.insurance;
        }
        this.checkBlackjack();
        return true;
    }

    // The dealer checks for blackjack before anyone plays
    checkBlackjack() {
        this.phase = "play";
        if (this.isBlackjack(this.dealerHand) || this.isBlackjack(this.hand.cards)) this.settle();
    }

    canHit() { return this.phase === "play"; }

    canDouble() {
        return this.phase === "play" && this.hand.cards.length === 2 && this.chips >= this.hand.bet;
    }

    canSplit() {
        if (this.phase !== "play" || this.hands.length >= RULES.maxHands) return false;
        const { cards, bet } = this.hand;
        return cards.length === 2 && this.chips >= bet
            && BlackjackModel.cardValue(cards[0]) === BlackjackModel.cardValue(cards[1]);
    }

    hit() {
        if (!this.canHit()) return false;
        this.hand.cards.push(this.deck.pop());
        const { total } = BlackjackModel.score(this.hand.cards);
        if (total > 21) this.hand.status = "bust";
        else if (total === 21) this.hand.status = "stand";
        this.nextHand();
        return true;
    }

    stand() {
        if (!this.canHit()) return false;
        this.hand.status = "stand";
        this.nextHand();
        return true;
    }

    double() {
        if (!this.canDouble()) return false;
        this.chips -= this.hand.bet;
        this.hand.bet *= 2;
        this.hand.doubled = true;
        this.hand.cards.push(this.deck.pop());
        this.hand.status = BlackjackModel.score(this.hand.cards).total > 21 ? "bust" : "stand";
        this.nextHand();
        return true;
    }

    split() {
        if (!this.canSplit()) return false;
        const first = this.hand;
        const aces = first.cards[0][0] === "A";
        this.chips -= first.bet;
        const second = { cards: [first.cards.pop()], bet: first.bet, status: "play", split: true };
        first.split = true;
        this.hands.splice(this.active + 1, 0, second);
        for (const hand of [first, second]) {
            hand.cards.push(this.deck.pop());
            // Split aces take one card each
            if (aces || BlackjackModel.score(hand.cards).total === 21) hand.status = "stand";
        }
        this.nextHand();
        return true;
    }

    // Move to the next hand that still needs a decision, or let the dealer play
    nextHand() {
        const next = this.hands.findIndex(hand => hand.status === "play");
        if (next >= 0) {
            this.active = next;
            return;
        }
        if (this.hands.some(hand => hand.status !== "bust")) this.dealDealer();
        this.settle();
    }

    // The dealer draws to 17 and stands on every 17
    dealDealer() {
        while (BlackjackModel.score(this.dealerHand).total < 17) this.dealerHand.push(this.deck.pop());
    }

    // Compare hands, pay out and record the game
    settle() {
        const dealer = BlackjackModel.score(this.dealerHand).total;
        const dealerBlackjack = this.isBlackjack(this.dealerHand);
        let staked = this.insurance;
        let returned = this.insurance && dealerBlackjack ? this.insurance * 3 : 0;

        for (const hand of this.hands) {
            const { total } = BlackjackModel.score(hand.cards);
            const blackjack = !hand.split && this.isBlackjack(hand.cards);
            staked += hand.bet;
            if (hand.status === "bust") hand.result = "Lost";
            else if (blackjack && !dealerBlackjack) hand.result = "Won";
            else if (dealerBlackjack) hand.result = blackjack ? "Draw" : "Lost";
            else if (dealer > 21 || total > dealer) hand.result = "Won";
            else hand.result = total === dealer ? "Draw" : "Lost";

            hand.blackjack = blackjack;
            if (hand.result === "Won") returned += hand.bet * (blackjack ? 2.5 : 2);
            if (hand.result === "Draw") returned += hand.bet;
        }

        this.chips += returned;
        this.phase = "done";
        const net = returned - staked;
        this.history.push({
            dealer: [...this.dealerHand],
            hands: this.hands.map(({ cards, bet, result, blackjack }) => ({ cards: [...cards], bet, result, blackjack })),
            insurance: this.insurance,
            net,
            chips: this.chips
        });
        if (this.history.length > 500) this.history.shift();
    }

    // ---- Numbers for the page ----
    stats() {
        const hands = this.history.flatMap(game => game.hands);
        const count = result => hands.filter(hand => hand.result === result).length;
        const totals = {};
        for (const hand of hands) {
            const { total } = BlackjackModel.score(hand.cards);
            const key = total > 21 ? "Bust" : total;
            totals[key] = (totals[key] || 0) + 1;
        }
        return {
            played: hands.length,
            won: count("Won"),
            drawn: count("Draw"),
            lost: count("Lost"),
            blackjacks: hands.filter(hand => hand.blackjack).length,
            best: Math.max(0, ...this.history.map(game => game.net)),
            totals
        };
    }

    // Basic strategy for six decks, dealer stands on 17, double after split
    static advise(cards, up, { canDouble = true, canSplit = true } = {}) {
        const d = up === "A" ? 11 : "TJQK".includes(up) ? 10 : +up;
        const between = (a, b) => d >= a && d <= b;
        const { total, soft } = BlackjackModel.score(cards);
        const value = BlackjackModel.cardValue(cards[0]);
        if (canSplit && cards.length === 2 && value === BlackjackModel.cardValue(cards[1])) {
            if (value === 11 || value === 8) return "P";
            if (value === 9 && d !== 7 && d < 10) return "P";
            if ((value === 7 || value === 2 || value === 3) && d <= 7) return "P";
            if (value === 6 && d <= 6) return "P";
            if (value === 4 && between(5, 6)) return "P";
        }
        const double = other => (canDouble ? "D" : other);
        if (soft) {
            if (total >= 19) return "S";
            if (total === 18) return between(3, 6) ? double("S") : d <= 8 ? "S" : "H";
            if (total === 17) return between(3, 6) ? double("H") : "H";
            if (total >= 15) return between(4, 6) ? double("H") : "H";
            return between(5, 6) ? double("H") : "H";
        }
        if (total >= 17) return "S";
        if (total >= 13) return d <= 6 ? "S" : "H";
        if (total === 12) return between(4, 6) ? "S" : "H";
        if (total === 11) return d <= 10 ? double("H") : "H";
        if (total === 10) return d <= 9 ? double("H") : "H";
        if (total === 9) return between(3, 6) ? double("H") : "H";
        return "H";
    }
}
