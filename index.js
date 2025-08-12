import fetch from 'node-fetch';
import { ethers } from 'ethers';

const PRIVATE_KEY = ""; // private key

class IrysArcadeBot {
    constructor(privateKey) {
        this.wallet = new ethers.Wallet(privateKey);
        this.playerAddress = this.wallet.address;
        this.baseUrl = 'https://play.irys.xyz/api/game';
        
        console.log(`Bot initialized with address: ${this.playerAddress}`);
    }

    generateSessionId() {
        return `game_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    }

    async signStartMessage(amount, timestamp) {
        const message = `I authorize payment of ${amount} IRYS to play a game on Irys Arcade.
    
Player: ${this.playerAddress}
Amount: ${amount} IRYS
Timestamp: ${timestamp}

This signature confirms I own this wallet and authorize the payment.`;

        const signature = await this.wallet.signMessage(message);
        return { message, signature };
    }

    async signCompleteMessage(gameType, score, sessionId, timestamp) {
        const message = `I completed a ${gameType} game on Irys Arcade.
    
Player: ${this.playerAddress}
Game: ${gameType}
Score: ${score}
Session: ${sessionId}
Timestamp: ${timestamp}

This signature confirms I own this wallet and completed this game.`;

        const signature = await this.wallet.signMessage(message);
        return { message, signature };
    }

    calculatePlayTime(score, gameType) {
        switch (gameType) {
            case 'snake':
                const baseTime = 30000;
                const timePerPoint = 45;
                const variance = 0.3;
                const calculatedTime = baseTime + (score * timePerPoint);
                const randomFactor = 1 + (Math.random() - 0.5) * 2 * variance;
                return Math.max(20000, Math.floor(calculatedTime * randomFactor));
            
            case 'tetris':
                const tetrisBase = 60000;
                const tetrisPerPoint = 8;
                const tetrisVariance = 0.25;
                const tetrisTime = tetrisBase + (score * tetrisPerPoint);
                const tetrisRandom = 1 + (Math.random() - 0.5) * 2 * tetrisVariance;
                return Math.max(45000, Math.floor(tetrisTime * tetrisRandom));
            
            default:
                return Math.floor(Math.random() * 60000) + 30000;
        }
    }

    generateRealisticScore(gameType, targetPlayTime) {
        switch (gameType) {
            case 'snake':
                const snakeBase = Math.max(0, (targetPlayTime - 30000) / 45);
                const snakeVariance = snakeBase * 0.4;
                const snakeScore = Math.floor(snakeBase + (Math.random() - 0.5) * snakeVariance);
                return Math.max(20, Math.min(800, snakeScore));
            
            default:
                return Math.floor(Math.random() * 1000) + 50;
        }
    }

    async startGame(gameType = 'snake', gameCost = 0.001) {
        try {
            const timestamp = Date.now();
            const sessionId = this.generateSessionId();
            const { message, signature } = await this.signStartMessage(gameCost, timestamp);

            const payload = {
                playerAddress: this.playerAddress,
                gameCost: gameCost,
                signature: signature,
                message: message,
                timestamp: timestamp,
                sessionId: sessionId,
                gameType: gameType
            };

            console.log(`Starting ${gameType} game...`);

            const response = await fetch(`${this.baseUrl}/start`, {
                method: 'POST',
                headers: {
                    'accept': '*/*',
                    'accept-language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
                    'content-type': 'application/json',
                    'origin': 'https://play.irys.xyz',
                    'referer': `https://play.irys.xyz/${gameType}`,
                    'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36'
                },
                body: JSON.stringify(payload)
            });

            const result = await response.json();
            
            if (result.success) {
                console.log('Game started successfully!');
                return {
                    success: true,
                    sessionId: sessionId,
                    timestamp: timestamp,
                    data: result.data
                };
            } else {
                console.log('Failed to start game:', result.message);
                return { success: false, error: result.message };
            }

        } catch (error) {
            console.error('Error starting game:', error.message);
            return { success: false, error: error.message };
        }
    }

    async completeGame(sessionId, gameType = 'snake', score) {
        try {
            const timestamp = Date.now();
            const { message, signature } = await this.signCompleteMessage(gameType, score, sessionId, timestamp);

            const payload = {
                playerAddress: this.playerAddress,
                gameType: gameType,
                score: score,
                signature: signature,
                message: message,
                timestamp: timestamp,
                sessionId: sessionId
            };

            console.log(`Completing ${gameType} game with score: ${score}`);

            const response = await fetch(`${this.baseUrl}/complete`, {
                method: 'POST',
                headers: {
                    'accept': '*/*',
                    'accept-language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
                    'content-type': 'application/json',
                    'origin': 'https://play.irys.xyz',
                    'referer': `https://play.irys.xyz/${gameType}`,
                    'user-agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/138.0.0.0 Safari/537.36'
                },
                body: JSON.stringify(payload)
            });

            const result = await response.json();
            
            if (result.success) {
                console.log('Game completed successfully!');
                return { success: true, score: score, data: result.data };
            } else {
                console.log('Failed to complete game:', result.message);
                return { success: false, error: result.message };
            }

        } catch (error) {
            console.error('Error completing game:', error.message);
            return { success: false, error: error.message };
        }
    }

    async playGame(gameType = 'snake', gameCost = 0.001, targetScore = null) {
        console.log('\nStarting new game session...');
        
        const startResult = await this.startGame(gameType, gameCost);
        if (!startResult.success) {
            return startResult;
        }

        let playTime, finalScore;
        
        if (targetScore) {
            playTime = this.calculatePlayTime(targetScore, gameType);
            finalScore = targetScore;
        } else {
            playTime = Math.floor(Math.random() * 180000) + 45000;
            finalScore = this.generateRealisticScore(gameType, playTime);
        }

        console.log(`Playing ${gameType} for ${Math.round(playTime/1000)} seconds...`);
        await this.sleep(playTime);

        const completeResult = await this.completeGame(startResult.sessionId, gameType, finalScore);

        return {
            success: completeResult.success,
            sessionId: startResult.sessionId,
            score: finalScore,
            playTime: playTime,
            error: completeResult.error
        };
    }


    sleep(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

async function main() {
    try {
        const bot = new IrysArcadeBot(PRIVATE_KEY);
        await bot.playGame('snake', 0.001, 1000); // Play a single game of Snake with a target score of 100
    } catch (error) {
        console.error('Error:', error.message);
    }
}

main();
