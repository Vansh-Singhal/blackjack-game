import { BlackjackModel } from './model.js';
import { BlackjackView } from './view.js';

const SAVE_KEY = "blackjack-progress";
const THEME_KEY = "blackjack-theme";

function read(key) {
    try { return JSON.parse(localStorage.getItem(key)); } catch { return null; }
}
function write(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* private window: play on without saving */ }
}

export class BlackjackController {
    constructor() {
        this.model = new BlackjackModel(read(SAVE_KEY));
        this.view = new BlackjackView();
        this.busy = false;

        this.view.setTheme(document.documentElement.dataset.look);
        this.initializeEvents();
        this.view.renderGuides();
        this.view.render(this.model);
    }

    // Initialize event listeners for buttons
    initializeEvents() {
        const { view } = this;
        const on = (button, action) => button.addEventListener("click", action);

        view.onChip(amount => this.handleChip(amount));
        on(view.clearButton, () => this.change(() => this.model.clearBet()));
        on(view.dealButton, () => this.play("deal", () => this.model.deal()));
        on(view.insureButton, () => this.play("insurance", () => this.model.answerInsurance(true)));
        on(view.noInsureButton, () => this.play("insurance", () => this.model.answerInsurance(false)));
        on(view.hitButton, () => this.play("hit", () => this.model.hit()));
        on(view.standButton, () => this.play("stand", () => this.model.stand()));
        on(view.doubleButton, () => this.play("hit", () => this.model.double()));
        on(view.splitButton, () => this.play("split", () => this.model.split()));
        on(view.newGameButton, () => this.startNewGame());
        on(view.changeBetButton, () => this.change(() => this.model.startNewGame()));
        on(view.refillButton, () => this.change(() => { this.model.refill(); this.model.startNewGame(); }));

        view.onTheme(name => { write(THEME_KEY, name); });
        view.onReset(() => this.change(() => { this.model = new BlackjackModel(); }));

        // Another tab moved the game on: follow it instead of overwriting it
        window.addEventListener("storage", event => {
            if (event.key !== SAVE_KEY || !event.newValue) return;
            this.model = new BlackjackModel(JSON.parse(event.newValue));
            view.render(this.model);
        });
    }

    save() { write(SAVE_KEY, this.model); }

    // A change that needs no card animation
    change(action) {
        if (this.busy) return;
        action();
        this.save();
        this.view.render(this.model, { keepFocus: true });
    }

    handleChip(amount) {
        if (this.busy || !this.model.addToBet(amount)) return;
        this.save();
        this.view.render(this.model);
    }

    // Deal again with the same bet, or go back to betting if it can't be paid
    startNewGame() {
        if (this.busy || this.model.phase !== "done") return;
        this.model.startNewGame();
        if (this.model.canDeal()) this.play("deal", () => this.model.deal());
        else this.change(() => {});
    }

    // The result is worked out and saved first, then shown. A second click while a card is landing does nothing
    async play(kind, action) {
        if (this.busy) return;
        const { active } = this.model;
        if (!action()) return;
        this.save();
        this.busy = true;
        try {
            await this.view.play(kind, this.model, active);
        } finally {
            this.busy = false;
            this.view.render(this.model, { keepFocus: true });
        }
    }
}
