# Blackjack Game

Welcome to the **Blackjack Game** repository! This browser-based card game uses **HTML**, **CSS**, and **JavaScript**, following the **MVC (Model-View-Controller)** architecture. The project focuses on learning and applying MVC principles.

---

## Table of Contents

1. [About the Project]
2. [Technologies Used]
3. [MVC Implementation]
4. [How to Run]
5. [Features]
6. [Future Improvements]

---

## About the Project

This project recreates the popular card game Blackjack, where players compete against the dealer to reach 21 without exceeding it. The main objective was to explore the MVC pattern in a practical scenario.

---

## Technologies Used

- **HTML**: Game structure.
- **CSS**: Styling and responsiveness. Shared colours and fonts are set once at the top of `styles/style.css`.
- **JavaScript (ES6)**: Game logic and MVC implementation.

---

## MVC Implementation

### 1. **Model**
- Manages game state (deck, hands, bets, chips, history).
- Implements logic for shuffling, dealing, splitting, paying out, and determining winners.

### 2. **View**
- Renders the UI and listens for user actions.
- Dynamically updates based on game state.

### 3. **Controller**
- Connects Model and View.
- Processes inputs, triggers updates and saves progress.

---

## How to Run

### 1. Clone the repository:
```
git clone https://github.com/Vansh-Singhal/blackjack-game.git
```

### 2. Navigate to the directory:
```
cd blackjack-game
```

### 3. Start a local server:
```
python3 -m http.server 8000
```
Or, with Node.js, `npx serve -l 8000`. Browsers block JavaScript modules when `index.html` is opened directly as a file.

### 4. Open http://localhost:8000 in your browser.

### Run the tests (Node.js 22 or later):
```
node --test tests/*.mjs
```

---

## Features

- Responsive Design: Works on phones, tablets and computers.
- Interactive Gameplay: Hit, stand, double, split up to four hands, and insurance, with chips and betting.
- Saved Progress: Chips, history and the hand in play survive a refresh, in your own browser only.
- Your Play: Results, chips over time and hand history.
- Learn: How to play, the table rules and a basic strategy chart.
- Light and Dark Themes.
- Accessible: Works with only a keyboard and respects reduced motion.
- MVC Architecture: Modular and maintainable structure.

---

## Future Improvements

- Add customizable rules (e.g., decks, dealer behavior).
- Include sound effects.
- Support multiplayer mode.

---

## Credits

- Fonts: Besley and Instrument Sans, both under the SIL Open Font License (see `assets/fonts`).
