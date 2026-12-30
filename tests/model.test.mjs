import test from 'node:test';
import assert from 'node:assert/strict';
import { BlackjackModel, RULES } from '../scripts/model.js';

// Cards are given in the order they leave the shoe: you, dealer, you, dealer, then draws
function deal(cards, { bet = 100, chips = 1000 } = {}) {
    const model = new BlackjackModel();
    model.chips = chips;
    model.addToBet(bet);
    model.deck = [...Array(100).fill('5C'), ...cards.reverse()];
    model.deal();
    return model;
}
const net = model => model.history.at(-1).net;

test('aces count 11 or 1', () => {
    assert.deepEqual(BlackjackModel.score(['AS', 'AH']), { total: 12, soft: true });
    assert.deepEqual(BlackjackModel.score(['AS', 'KH']), { total: 21, soft: true });
    assert.deepEqual(BlackjackModel.score(['AS', '9H', '5D']), { total: 15, soft: false });
});

test('a dealer holding two aces is not over 21', () => {
    const model = deal(['TS', 'AC', '9H', 'AD', '8D']);
    model.answerInsurance(false);
    model.stand();
    assert.equal(BlackjackModel.score(model.dealerHand).total, 20);
    assert.equal(model.hands[0].result, 'Lost');
});

test('blackjack pays 3 to 2', () => assert.equal(net(deal(['AS', '9C', 'KH', '7D'])), 150));

test('going over 21 loses and the dealer does not draw', () => {
    const model = deal(['TS', '9D', '6H', '7C', 'KD']);
    model.hit();
    assert.equal(net(model), -100);
    assert.equal(model.dealerHand.length, 2);
});

test('insurance covers a dealer blackjack', () => {
    const model = deal(['TS', 'AC', '8H', 'KD']);
    model.answerInsurance(true);
    assert.equal(net(model), 0);
});

test('double takes one card and doubles the bet', () => {
    const model = deal(['6S', '9D', '5H', '8C', 'TD']);
    model.double();
    assert.equal(model.hands[0].cards.length, 3);
    assert.equal(net(model), 200);
});

test('split makes two hands, and split aces take one card each', () => {
    const eights = deal(['8S', '6D', '8H', 'TC', '3D', 'TS']);
    eights.split();
    assert.deepEqual(eights.hands.map(hand => hand.bet), [100, 100]);
    assert.equal(eights.phase, 'play');
    const aces = deal(['AS', '6D', 'AH', 'TC', '3D', 'TS']);
    aces.split();
    assert.equal(aces.phase, 'done');
    assert.equal(aces.hands.some(hand => hand.blackjack), false);
});

test('double and split need enough chips', () => {
    const model = deal(['8S', '6D', '8H', 'TC'], { chips: 150 });
    assert.equal(model.canDouble() || model.canSplit(), false);
});

test('a saved game carries on, and broken saved data starts a new one', () => {
    const model = deal(['TS', '9D', '6H', '7C']);
    const copy = new BlackjackModel(JSON.parse(JSON.stringify(model)));
    assert.deepEqual(copy.hands, model.hands);
    assert.equal(copy.phase, 'play');
    assert.equal(new BlackjackModel({ chips: 5 }).chips, RULES.startChips);
});

test('chips always match the results over 20,000 games', () => {
    const model = new BlackjackModel();
    const moves = { H: 'hit', S: 'stand', D: 'double', P: 'split' };
    for (let i = 0; i < 20000; i++) {
        model.chips = 5000;
        model.startNewGame();
        model.clearBet();
        model.addToBet(100);
        model.deal();
        model.answerInsurance(i % 2 === 0);
        while (model.phase === 'play') {
            model[moves[BlackjackModel.advise(model.hand.cards, model.dealerHand[0][0], { canDouble: model.canDouble(), canSplit: model.canSplit() })]]();
        }
        assert.equal(model.chips, 5000 + net(model));
    }
});
