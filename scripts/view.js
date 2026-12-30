import { BlackjackModel, RULES } from './model.js';

const CHIPS = [10, 50, 100, 500];
const SUIT_NAMES = { H: "hearts", D: "diamonds", C: "clubs", S: "spades" };
const RANK_NAMES = { A: "Ace", T: "10", J: "Jack", Q: "Queen", K: "King" };
const MOVES = { H: "Hit", S: "Stand", D: "Double", P: "Split" };
const PAGE = 8;

const STEPS = [
    { cards: ["AS", "KH"], title: "Get closer to 21 than the dealer", text: "Don't go over. Jacks, queens and kings count 10. An ace counts 11, or 1 if 11 would put you over." },
    { cards: ["7C", "5D", "6S"], title: "Hit or stand", text: "Hit takes another card. Stand keeps what you have. Go over 21 and you lose the bet straight away." },
    { cards: ["6H", "5C"], title: "Double", text: "Double your bet and take exactly one more card. It works best when you hold 10 or 11." },
    { cards: ["8S", "8H"], title: "Split a pair", text: "Two cards of the same value can become two hands, each with its own bet." },
    { cards: ["AD", null], title: "Insurance", text: "When the dealer shows an ace, you can stake half your bet on them having blackjack. Over time it costs more than it returns." },
    { cards: ["TD", "6C", "2H"], title: "The dealer plays last", text: "They draw until they reach 17, then stop. Beat them and you win the same as your bet." }
];
const RULE_LIST = [
    ["Decks in the shoe", RULES.decks], ["Dealer stands on", "17"], ["Blackjack pays", "3 to 2"], ["Insurance pays", "2 to 1"],
    ["Bets from", `${RULES.minBet} to ${RULES.maxBet.toLocaleString("en-US")}`], ["Most hands after splitting", RULES.maxHands]
];
const CHART = {
    Hard: [["17+", "T7"], ["16", "T6"], ["15", "T5"], ["14", "T4"], ["13", "T3"], ["12", "T2"], ["11", "65"], ["10", "64"], ["9", "54"], ["5–8", "53"]],
    Soft: [..."98765432"].map(rank => [`A,${rank}`, `A${rank}`]),
    Pairs: [..."AT98765432"].map(rank => { const name = rank === "T" ? "10" : rank; return [`${name},${name}`, rank + rank]; })
};

const $ = id => document.getElementById(id);
const format = number => Math.abs(number).toLocaleString("en-US");
const signed = net => (net > 0 ? "+" : net < 0 ? "−" : "") + format(net);
const suitIcon = suit => `<svg viewBox="0 0 24 24" aria-hidden="true"><use href="#${suit}"/></svg>`;
const rankText = card => (card[0] === "T" ? "10" : card[0]);
const total = cards => BlackjackModel.score(cards).total;

export class BlackjackView {
    constructor() {
        this.dealerCardsElement = $("dealerCards");
        this.playerHandsElement = $("playerHands");
        this.scoreboardElement = $("scoreboard");
        this.scoreHistoryElement = $("scoreHistory");
        for (const id of ["hitButton", "standButton", "doubleButton", "splitButton", "newGameButton", "changeBetButton",
            "dealButton", "clearButton", "insureButton", "noInsureButton", "refillButton"]) this[id] = $(id);

        this.reduced = matchMedia("(prefers-reduced-motion: reduce)");
        this.shown = PAGE;

        $("chipButtons").innerHTML = CHIPS.map(value => `<button class="chip" data-v="${value}" aria-label="Add ${value} to your bet">${value}</button>`).join("");
        $("moreButton").addEventListener("click", () => { this.shown += PAGE; this.renderHistory(this.model.history); });
        addEventListener("resize", () => { this.layoutHands(); this.renderChart(this.model.history); });
    }

    onChip(action) {
        $("chipButtons").addEventListener("click", event => {
            const chip = event.target.closest("button");
            if (chip) action(+chip.dataset.v);
        });
    }

    onReset(action) {
        const dialog = $("resetDialog");
        $("resetButton").addEventListener("click", () => { dialog.returnValue = ""; dialog.showModal(); });
        dialog.addEventListener("close", () => { if (dialog.returnValue === "reset") action(); });
    }

    // ---------- Light and dark ----------
    setTheme(name) {
        const look = name === "dark" ? "dark" : "light";
        document.documentElement.dataset.look = look;
        $("themeButton").textContent = look === "dark" ? "Light" : "Dark";
        $("themeButton").setAttribute("aria-label", `Switch to ${look === "dark" ? "light" : "dark"} theme`);
    }

    onTheme(action) {
        $("themeButton").addEventListener("click", () => {
            this.setTheme(document.documentElement.dataset.look === "dark" ? "light" : "dark");
            action(document.documentElement.dataset.look);
        });
    }

    // ---------- Cards ----------
    // Create a card element for the card, or a face-down card when hidden
    createCardElement(card, down = false) {
        const item = document.createElement("li");
        item.className = `card${down ? " down" : ""}`;
        item.innerHTML = `<div class="inner">${down ? "" : this.cardFace(card)}<div class="back"></div></div>`;
        item.setAttribute("aria-label", down ? "Face-down card" : this.cardName(card));
        return item;
    }

    cardFace(card) {
        const art = "JQK".includes(card[0]) ? `<div class="art" style="background-image:url(assets/images/cards/${card}.svg)"></div>` : suitIcon(card[1]);
        return `<div class="face${"HD".includes(card[1]) ? " red" : ""}"><div class="index">${rankText(card)}${suitIcon(card[1])}</div>${art}</div>`;
    }

    cardName(card) { return `${RANK_NAMES[card[0]] || card[0]} of ${SUIT_NAMES[card[1]]}`; }

    // Lay cards side by side, and overlap them only when they would not fit
    layoutHands() {
        const base = $("shoe").offsetWidth, room = document.querySelector(".felt").clientWidth - 24;
        const lists = [...this.playerHandsElement.querySelectorAll(".hand")];
        const wide = innerWidth >= 760;
        const each = lists.length > 1 ? room * 0.92 / lists.length - 12 : wide ? room * 0.5 : room;
        const size = lists.length > 1 ? Math.min(base * 0.86, each / 1.4) : base;
        const fit = (list, width, space) => {
            const count = list.children.length;
            const step = count > 1 ? Math.min(width + 8, (space - width) / (count - 1)) : width;
            list.style.setProperty("--w", `${width}px`);
            list.style.setProperty("--ov", `${step - width}px`);
        };
        lists.forEach(list => fit(list, size, each));
        fit(this.dealerCardsElement, base, wide ? room * 0.5 : room);
    }

    wait(ms) { return new Promise(resolve => setTimeout(resolve, this.reduced.matches ? 0 : ms)); }

    // Slide a card in from the shoe
    async dealCard(list, card, down = false) {
        const item = this.createCardElement(card, down);
        list.append(item);
        this.layoutHands();
        if (this.reduced.matches) return;
        const shoe = $("shoe").getBoundingClientRect(), spot = item.getBoundingClientRect();
        item.animate([{ transform: `translate(${shoe.left - spot.left}px, ${shoe.top - spot.top}px)` }, { transform: "none" }], { duration: 280, easing: "ease-out" });
        await this.wait(230);
    }

    // Turn over the dealer's second card
    async revealHole(card) {
        const item = this.dealerCardsElement.children[1];
        if (!item?.classList.contains("down")) return;
        item.firstElementChild.insertAdjacentHTML("afterbegin", this.cardFace(card));
        item.setAttribute("aria-label", this.cardName(card));
        item.getBoundingClientRect();
        item.classList.remove("down");
        await this.wait(400);
    }

    createHand(cards = []) {
        const hand = document.createElement("div");
        hand.className = "seat";
        hand.innerHTML = `<ul class="hand" aria-label="Your cards"></ul><p class="info"><strong></strong> <span></span></p>`;
        cards.forEach(card => hand.firstElementChild.append(this.createCardElement(card)));
        return hand;
    }

    setTotals(model, dealerCards, over) {
        $("dealerTotal").textContent = dealerCards.length ? total(dealerCards) : "";
        $("dealer").querySelector(".info").hidden = !dealerCards.length;
        this.playerHandsElement.classList.toggle("many", model.hands.length > 1);
        this.playerHandsElement.classList.toggle("over", over);
        [...this.playerHandsElement.children].forEach((element, index) => {
            const hand = model.hands[index], [sum, note] = element.lastElementChild.children;
            element.classList.toggle("active", index === model.active);
            sum.textContent = total(hand.cards);
            note.textContent = over && model.hands.length > 1 ? hand.result : `Bet ${format(hand.bet)}`;
        });
    }

    // ---------- Showing a move ----------
    async play(kind, model, handIndex) {
        const list = index => this.playerHandsElement.children[index].firstElementChild;
        this.setControls(null);
        this.showBet(null);

        if (kind === "deal") {
            this.playerHandsElement.classList.remove("many", "over");
            this.playerHandsElement.replaceChildren(this.createHand());
            this.dealerCardsElement.replaceChildren();
            $("dealer").querySelector(".info").hidden = true;
            for (let i = 0; i < 2; i++) {
                await this.dealCard(list(0), model.hands[0].cards[i]);
                await this.dealCard(this.dealerCardsElement, model.dealerHand[i], i === 1);
            }
        }
        if (kind === "hit") await this.dealCard(list(handIndex), model.hands[handIndex].cards.at(-1));
        if (kind === "split") {
            this.playerHandsElement.replaceChildren(...model.hands.map((hand, i) => this.createHand(i === handIndex || i === handIndex + 1 ? hand.cards.slice(0, 1) : hand.cards)));
            this.playerHandsElement.classList.add("many");
            for (const i of [handIndex, handIndex + 1]) await this.dealCard(list(i), model.hands[i].cards[1]);
        }
        this.setTotals(model, model.dealerHand.slice(0, 1), false);
        if (model.phase !== "done") return;

        await this.wait(250);
        await this.revealHole(model.dealerHand[1]);
        for (let i = 2; i < model.dealerHand.length; i++) {
            $("dealerTotal").textContent = total(model.dealerHand.slice(0, i));
            await this.wait(250);
            await this.dealCard(this.dealerCardsElement, model.dealerHand[i]);
        }
    }

    // ---------- Whole page ----------
    render(model, { keepFocus = false } = {}) {
        this.model = model;
        const betting = model.phase === "bet", over = model.phase === "done";
        this.playerHandsElement.replaceChildren(...model.hands.map(hand => this.createHand(hand.cards)));
        this.dealerCardsElement.replaceChildren(...model.dealerHand.map((card, index) => this.createCardElement(card, !over && index === 1)));
        this.setTotals(model, model.dealerHand.slice(0, over ? undefined : 1), over);
        this.layoutHands();
        this.showBet(betting ? model : null);
        $("chips").textContent = format(betting ? model.chips - model.bet : model.chips);
        this.setStatus(model);
        this.setControls(model, keepFocus);

        document.body.classList.toggle("fresh", !model.history.length);
        this.updateScoreboard(model.stats());
        this.renderChart(model.history);
        this.renderHistory(model.history);
    }

    showBet(model) {
        $("betSpot").hidden = !model;
        if (!model) return;
        const stack = [];
        let left = model.bet;
        for (const value of [...CHIPS].reverse()) while (left >= value) { stack.push(value); left -= value; }
        $("betStack").innerHTML = stack.map((value, index) => `<div class="chip" data-v="${value}" style="--i:${index}">${value}</div>`).join("");
        $("betText").textContent = model.bet ? `Your bet: ${format(model.bet)}` : "Place your bet";
        for (const chip of $("chipButtons").children) chip.disabled = +chip.dataset.v > Math.min(model.chips, RULES.maxBet) - model.bet;
    }

    setStatus(model) {
        const game = model.phase === "done" ? model.history.at(-1) : null;
        let text = "";
        if (model.phase === "insurance") text = `The dealer shows an ace. Insurance costs ${format(model.bet / 2)}.`;
        if (model.phase === "play") {
            const { total, soft } = BlackjackModel.score(model.hand.cards);
            text = `${model.hands.length > 1 ? `Hand ${model.active + 1} of ${model.hands.length}: y` : "Y"}ou have ${soft ? "a soft " : ""}${total}`;
        }
        if (game) {
            const dealer = total(game.dealer), single = game.hands.length === 1 && game.hands[0];
            const reason = single?.blackjack && single.result === "Won" ? "Blackjack!"
                : model.isBlackjack(game.dealer) ? "Dealer has blackjack."
                : single && total(single.cards) > 21 ? `${total(single.cards)} is over 21.`
                : dealer > 21 ? "Dealer goes over." : `Dealer has ${dealer}.`;
            text = `${reason} ${game.net > 0 ? `You win ${format(game.net)}` : game.net < 0 ? `You lose ${format(game.net)}` : "You get your bet back"}`;
        }
        if (this.isBroke(model)) text = `${text ? `${text}. ` : ""}You're out of chips`;
        if ($("status").textContent !== text) $("status").textContent = text;
    }

    isBroke(model) { return (model.phase === "bet" || model.phase === "done") && model.chips < RULES.minBet; }

    // Show the buttons that fit this moment. With no model, hold them still while cards move
    setControls(model, keepFocus) {
        const groups = ["bet", "insurance", "play", "done", "broke"].map(name => [name, $(`${name}Controls`)]);
        const focused = !!document.activeElement?.closest(".controls");
        if (!model) {
            this.hadFocus = focused;
            groups.forEach(([, group]) => { group.inert = true; });
            $("status").textContent = "";
            return;
        }
        const hadFocus = this.hadFocus || focused;
        this.hadFocus = false;
        const current = this.isBroke(model) ? "broke" : model.phase;
        groups.forEach(([name, group]) => { group.inert = false; group.hidden = name !== current; });
        this.dealButton.disabled = !model.canDeal();
        this.clearButton.disabled = !model.bet;
        this.doubleButton.disabled = !model.canDouble();
        this.splitButton.disabled = !model.canSplit();
        const active = document.activeElement;
        if (keepFocus && hadFocus && (!active?.closest(".controls") || active.disabled || active.closest("[hidden]"))) {
            const group = $(`${current}Controls`);
            (current === "bet" && model.canDeal() ? this.dealButton : group.querySelector("button:not(:disabled)"))?.focus({ preventScroll: true });
        }
    }

    // ---------- Your play ----------
    // Update the scoreboard (wins, draws, losses)
    updateScoreboard({ played, won, drawn, lost, blackjacks, best }) {
        this.scoreboardElement.innerHTML = [["Hands won", won], ["Hands drawn", drawn], ["Hands lost", lost], ["Win rate", `${played ? Math.round(won / played * 100) : 0}%`], ["Blackjacks", blackjacks], ["Best game", signed(best)]]
            .map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join("");
    }

    // Line of chips after each game
    renderChart(history) {
        const box = $("chipChart"), width = box.clientWidth, height = box.clientHeight;
        if (!history.length || !width) return;
        const values = [history[0].chips - history[0].net, ...history.map(game => game.chips)];
        const span = Math.max(...values) - Math.min(...values) || 100;
        const step = [50, 100, 200, 250, 500, 1000, 2500, 5000, 10000].find(size => span / size <= 4) || 25000;
        const low = Math.floor(Math.min(...values) / step) * step, high = Math.max(low + step, Math.ceil(Math.max(...values) / step) * step);
        const x = index => 52 + index / (values.length - 1) * (width - 62);
        const y = value => 8 + (1 - (value - low) / (high - low)) * (height - 40);
        const ticks = [];
        for (let value = low; value <= high; value += step) ticks.push(value);
        box.innerHTML = `<svg role="img" aria-label="Chips went from ${format(values[0])} to ${format(values.at(-1))} over ${history.length} games">
            ${ticks.map(value => `<line x1="52" x2="${width}" y1="${y(value)}" y2="${y(value)}" stroke="var(--line)"/><text x="42" y="${y(value) + 5}" text-anchor="end">${format(value)}</text>`).join("")}
            <text x="52" y="${height - 4}">Start</text><text x="${width - 10}" y="${height - 4}" text-anchor="end">Game ${history.length}</text>
            <polyline points="${values.map((value, index) => `${x(index).toFixed(1)},${y(value).toFixed(1)}`).join(" ")}" fill="none" stroke="var(--green)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
            <circle r="5" cx="${x(values.length - 1)}" cy="${y(values.at(-1))}" fill="var(--green)"/></svg>`;
    }

    renderHistory(history) {
        const mini = cards => cards.map(card => `<span class="mini">${rankText(card)}${suitIcon(card[1])}<span class="hidden"> ${SUIT_NAMES[card[1]]}</span></span>`).join("");
        this.scoreHistoryElement.innerHTML = [...history].reverse().slice(0, this.shown).map(game => `<li>
            <strong>${game.net > 0 ? "Won" : game.net < 0 ? "Lost" : "Draw"}</strong>
            <span>You${game.hands.map(hand => mini(hand.cards)).join(" and")}</span>
            <span>Dealer${mini(game.dealer)}</span>
            <strong class="net">${signed(game.net)}</strong></li>`).join("");
        $("moreButton").hidden = history.length <= this.shown;
    }

    // ---------- How to play, rules and strategy ----------
    renderGuides() {
        $("steps").replaceChildren(...STEPS.map(({ cards, title, text }) => {
            const step = document.createElement("article");
            step.innerHTML = `<ul class="hand"></ul><div><h3>${title}</h3><p>${text}</p></div>`;
            cards.forEach(card => step.firstElementChild.append(this.createCardElement(card, !card)));
            return step;
        }));
        $("rulesList").innerHTML = RULE_LIST.map(([label, value]) => `<div><dt>${label}</dt><dd>${value}</dd></div>`).join("");
        $("chartKey").innerHTML = Object.entries(MOVES).map(([code, name]) => `<li><b data-a="${code}">${code}</b>${name}</li>`).join("");

        const tabs = $("strategyTabs");
        tabs.innerHTML = Object.keys(CHART).map(kind => `<button>${kind}</button>`).join("");
        const draw = tab => {
            const kind = tab.textContent, dealer = [..."23456789TA"];
            [...tabs.children].forEach(item => item.setAttribute("aria-pressed", item === tab));
            $("chart").innerHTML = `<thead><tr><th scope="col">You</th>${dealer.map(up => `<th scope="col">${rankText(up)}</th>`).join("")}</tr></thead><tbody>${CHART[kind].map(([name, ranks]) =>
                `<tr><th scope="row">${name}</th>${dealer.map(up => {
                    const code = BlackjackModel.advise([...ranks].map(rank => rank + "S"), up, { canSplit: kind === "Pairs" });
                    return `<td data-a="${code}"><abbr aria-label="${MOVES[code]}">${code}</abbr></td>`;
                }).join("")}</tr>`).join("")}</tbody>`;
        };
        tabs.addEventListener("click", event => { const tab = event.target.closest("button"); if (tab) draw(tab); });
        draw(tabs.firstElementChild);
    }
}
