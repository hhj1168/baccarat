// ==================== Card and Deck Classes ====================
class Card {
    constructor(suit, rank) {
        this.suit = suit;
        this.rank = rank;
    }

    getValue() {
        // Baccarat card values
        if (this.rank === 'A') return 1;
        if (['J', 'Q', 'K'].includes(this.rank)) return 0;
        return parseInt(this.rank);
    }

    getSuitSymbol() {
        const suits = { '♠': '♠', '♥': '♥', '♦': '♦', '♣': '♣' };
        return suits[this.suit];
    }

    isRed() {
        return this.suit === '♥' || this.suit === '♦';
    }
}

class Deck {
    constructor(numDecks = 8) {
        this.numDecks = numDecks;
        this.cards = [];
        this.reset();
    }

    reset() {
        this.cards = [];
        const suits = ['♠', '♥', '♦', '♣'];
        const ranks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

        for (let i = 0; i < this.numDecks; i++) {
            for (let suit of suits) {
                for (let rank of ranks) {
                    this.cards.push(new Card(suit, rank));
                }
            }
        }
        this.shuffle();
    }

    shuffle() {
        for (let i = this.cards.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [this.cards[i], this.cards[j]] = [this.cards[j], this.cards[i]];
        }
    }

    deal() {
        if (this.cards.length < 20) {
            this.reset();
        }
        return this.cards.pop();
    }
}

// ==================== Baccarat Game Class ====================
class BaccaratGame {
    constructor() {
        this.deck = new Deck(8);
        this.balance = 10000;
        this.bets = {
            banker: 0,
            player: 0,
            tie: 0
        };
        this.selectedChip = 100;
        this.gameState = 'betting'; // betting, dealing, settling
        this.history = [];
        this.bankerCards = [];
        this.playerCards = [];

        this.initializeUI();
        this.attachEventListeners();
        this.updateBalance();
    }

    initializeUI() {
        // Initialize chip selector
        document.querySelectorAll('.chip').forEach(chip => {
            const value = parseInt(chip.dataset.value);
            if (value === this.selectedChip) {
                chip.classList.add('selected');
            }
        });
    }

    attachEventListeners() {
        // Chip selection
        document.querySelectorAll('.chip').forEach(chip => {
            chip.addEventListener('click', (e) => {
                document.querySelectorAll('.chip').forEach(c => c.classList.remove('selected'));
                chip.classList.add('selected');
                const chipValue = chip.dataset.value;
                this.selectedChip = chipValue === 'allin' ? 'allin' : parseInt(chipValue);
            });
        });

        // Betting spots
        document.querySelectorAll('.bet-spot').forEach(spot => {
            spot.addEventListener('click', (e) => {
                if (this.gameState === 'betting') {
                    const betType = spot.dataset.betType;
                    this.placeBet(betType);
                }
            });
        });

        // Control buttons
        document.getElementById('clearBtn').addEventListener('click', () => this.clearBets());
        document.getElementById('dealBtn').addEventListener('click', () => this.deal());
        document.getElementById('restartBtn').addEventListener('click', () => window.location.reload());
    }

    placeBet(betType) {
        // Determine bet amount
        let betAmount;
        if (this.selectedChip === 'allin') {
            betAmount = this.balance;
            if (betAmount === 0) {
                this.showMessage('余额不足！ Insufficient balance!');
                setTimeout(() => this.hideMessage(), 2000);
                return;
            }
        } else {
            betAmount = this.selectedChip;
        }

        if (this.balance >= betAmount) {
            this.bets[betType] += betAmount;
            this.balance -= betAmount;
            this.updateBalance();
            this.updateBetDisplay(betType);
            this.animateChipToBet(betType, betAmount);
        }
    }

    animateChipToBet(betType, betAmount) {
        const chipsContainer = document.getElementById(`${betType}BetChips`);
        const chip = document.createElement('div');

        // Determine chip class based on actual bet amount
        let chipClass;
        if (betAmount >= 1000) chipClass = '1000';
        else if (betAmount >= 500) chipClass = '500';
        else if (betAmount >= 100) chipClass = '100';
        else if (betAmount >= 50) chipClass = '50';
        else chipClass = '10';

        chip.className = `chip-inner chip-${chipClass} chip-mini`;
        chip.textContent = `$${betAmount}`;
        chip.style.animation = 'fadeIn 0.3s ease-out';
        chipsContainer.appendChild(chip);
    }

    updateBetDisplay(betType) {
        document.getElementById(`${betType}BetAmount`).textContent = `$${this.bets[betType]}`;
    }

    clearBets() {
        if (this.gameState === 'betting') {
            this.balance += this.bets.banker + this.bets.player + this.bets.tie;
            this.bets = { banker: 0, player: 0, tie: 0 };

            ['banker', 'player', 'tie'].forEach(type => {
                document.getElementById(`${type}BetChips`).innerHTML = '';
                this.updateBetDisplay(type);
            });

            this.updateBalance();
        }
    }

    updateBalance() {
        document.getElementById('balance').textContent = `$${this.balance.toLocaleString()}`;
    }

    async deal() {
        const totalBet = this.bets.banker + this.bets.player + this.bets.tie;
        if (totalBet === 0) {
            this.showMessage('请先下注！ Please place a bet!');
            return;
        }

        if (this.gameState !== 'betting') return;

        this.gameState = 'dealing';
        this.disableButtons();

        // Clear previous cards
        this.bankerCards = [];
        this.playerCards = [];
        document.getElementById('bankerCards').innerHTML = '';
        document.getElementById('playerCards').innerHTML = '';
        document.getElementById('bankerPoints').textContent = '0';
        document.getElementById('playerPoints').textContent = '0';

        // Deal initial 4 cards
        await this.dealCardAnimated('player');
        await this.sleep(400);
        await this.dealCardAnimated('banker');
        await this.sleep(400);
        await this.dealCardAnimated('player');
        await this.sleep(400);
        await this.dealCardAnimated('banker');
        await this.sleep(600);

        // Calculate initial points
        let playerPoints = this.calculatePoints(this.playerCards);
        let bankerPoints = this.calculatePoints(this.bankerCards);

        this.updatePoints();

        // Check for natural win
        if (playerPoints >= 8 || bankerPoints >= 8) {
            await this.sleep(800);
            await this.settleGame();
            return;
        }

        // Player's third card rule
        let playerThirdCard = null;
        if (playerPoints <= 5) {
            await this.sleep(600);
            playerThirdCard = await this.dealCardAnimated('player');
            playerPoints = this.calculatePoints(this.playerCards);
            this.updatePoints();
            await this.sleep(600);
        }

        // Banker's third card rule
        if (this.shouldBankerDraw(bankerPoints, playerThirdCard)) {
            await this.sleep(600);
            await this.dealCardAnimated('banker');
            bankerPoints = this.calculatePoints(this.bankerCards);
            this.updatePoints();
            await this.sleep(600);
        }

        await this.settleGame();
    }

    async dealCardAnimated(hand) {
        const card = this.deck.deal();
        const container = hand === 'player' ?
            document.getElementById('playerCards') :
            document.getElementById('bankerCards');

        const cardElement = this.createCardElement(card);
        cardElement.classList.add('dealing');
        container.appendChild(cardElement);

        if (hand === 'player') {
            this.playerCards.push(card);
        } else {
            this.bankerCards.push(card);
        }

        await this.sleep(600);
        return card;
    }

    createCardElement(card) {
        const cardDiv = document.createElement('div');
        cardDiv.className = `card ${card.isRed() ? 'red' : 'black'}`;

        const rankDiv = document.createElement('div');
        rankDiv.className = 'card-rank';
        rankDiv.textContent = card.rank;

        const suitDiv = document.createElement('div');
        suitDiv.className = 'card-suit';
        suitDiv.textContent = card.getSuitSymbol();

        cardDiv.appendChild(rankDiv);
        cardDiv.appendChild(suitDiv);

        return cardDiv;
    }

    calculatePoints(cards) {
        const total = cards.reduce((sum, card) => sum + card.getValue(), 0);
        return total % 10;
    }

    updatePoints() {
        const playerPoints = this.calculatePoints(this.playerCards);
        const bankerPoints = this.calculatePoints(this.bankerCards);

        document.getElementById('playerPoints').textContent = playerPoints;
        document.getElementById('bankerPoints').textContent = bankerPoints;
    }

    shouldBankerDraw(bankerPoints, playerThirdCard) {
        // Banker stands on 7, 8, 9
        if (bankerPoints >= 7) return false;

        // If player didn't draw, banker draws on 0-5
        if (!playerThirdCard) {
            return bankerPoints <= 5;
        }

        // Standard banker drawing rules based on player's third card
        const playerThirdValue = playerThirdCard.getValue();

        if (bankerPoints <= 2) return true;
        if (bankerPoints === 3) return playerThirdValue !== 8;
        if (bankerPoints === 4) return playerThirdValue >= 2 && playerThirdValue <= 7;
        if (bankerPoints === 5) return playerThirdValue >= 4 && playerThirdValue <= 7;
        if (bankerPoints === 6) return playerThirdValue >= 6 && playerThirdValue <= 7;

        return false;
    }

    async settleGame() {
        this.gameState = 'settling';

        const playerPoints = this.calculatePoints(this.playerCards);
        const bankerPoints = this.calculatePoints(this.bankerCards);

        let result = '';
        let winnings = 0;

        // Determine winner
        if (playerPoints > bankerPoints) {
            result = 'player';
            document.querySelector('.player-bet').classList.add('winner');
            winnings = this.bets.player * 2; // 1:1 payout
            this.showMessage('闲家赢！ Player Wins!');
        } else if (bankerPoints > playerPoints) {
            result = 'banker';
            document.querySelector('.banker-bet').classList.add('winner');
            // Banker pays 0.95:1 (5% commission)
            winnings = this.bets.banker * 2 * 0.95;
            this.showMessage('庄家赢！ Banker Wins!');
        } else {
            result = 'tie';
            document.querySelector('.tie-bet').classList.add('winner');
            // Tie pays 8:1, plus return all bets
            winnings = this.bets.tie * 9 + this.bets.banker + this.bets.player;
            this.showMessage('和局！ Tie!');
        }

        this.balance += Math.floor(winnings);
        this.updateBalance();

        // Add to history
        this.addToHistory(result);

        await this.sleep(3000);

        // Clear winner highlighting
        document.querySelectorAll('.bet-spot').forEach(spot => {
            spot.classList.remove('winner');
        });

        // Clear all chips
        ['banker', 'player', 'tie'].forEach(type => {
            document.getElementById(`${type}BetChips`).innerHTML = '';
        });

        // Reset for next round
        this.bets = { banker: 0, player: 0, tie: 0 };
        ['banker', 'player', 'tie'].forEach(type => {
            this.updateBetDisplay(type);
        });

        this.gameState = 'betting';
        this.enableButtons();
        this.hideMessage();
    }

    addToHistory(result) {
        this.history.push(result);
        if (this.history.length > 30) {
            this.history.shift();
        }
        this.updateHistoryDisplay();
    }

    updateHistoryDisplay() {
        const beadRoad = document.getElementById('beadRoad');
        beadRoad.innerHTML = '';

        this.history.forEach(result => {
            const bead = document.createElement('div');
            bead.className = `bead ${result}`;

            if (result === 'banker') {
                bead.textContent = '庄';
            } else if (result === 'player') {
                bead.textContent = '闲';
            } else {
                bead.textContent = '和';
            }

            beadRoad.appendChild(bead);
        });
    }

    showMessage(text) {
        const message = document.getElementById('resultMessage');
        message.textContent = text;
        message.classList.add('show');
    }

    hideMessage() {
        const message = document.getElementById('resultMessage');
        message.classList.remove('show');
    }

    disableButtons() {
        document.getElementById('dealBtn').disabled = true;
        document.getElementById('clearBtn').disabled = true;
    }

    enableButtons() {
        document.getElementById('dealBtn').disabled = false;
        document.getElementById('clearBtn').disabled = false;
    }

    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

// ==================== Initialize Game ====================
let game;
window.addEventListener('DOMContentLoaded', () => {
    game = new BaccaratGame();
});
