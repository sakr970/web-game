import express from "express";
import {createServer} from "node:http";
import {Server} from "socket.io";
import dotenv from "dotenv";
import { SPEED_CONFIG } from "../shared/constants.js";

// Load environment variables
dotenv.config({path: "../.env"});

// Constants
const PORT = process.env.BACKEND_PORT || 5000;
const MAX_ROOM_SIZE = 4;
const GAME_TICK_RATE = 60; // 60 FPS
const TICK_INTERVAL = 1000 / GAME_TICK_RATE;


// Initialize Express app
const app = express();
const server = createServer(app);

// Configure Socket.io with CORS and optimized settings
const io = new Server(server, {
    cors: {
        origin: ["http://localhost:3000", "http://127.0.0.1:3000"],
        methods: ["GET", "POST"],
        credentials: true,
    },
    // Optimize for low latency
    pingTimeout: 60000,
    pingInterval: 25000,
    transports: ['websocket'], // Force WebSocket for lowest latency
});

// Middleware
app.use(express.json());

// =============================================
// Game State Management
// =============================================

class GameRoom {
    constructor(roomCode, gameMode, options = {}) {
        this.roomCode = roomCode;
        this.gameMode = gameMode;
        this.players = new Map();
        this.fruits = [];
        this.obstacles = [];
        this.gridWidth = 50;
        this.gridHeight = 30;
        this.maxFruits = gameMode === "hard" ? 12 : 8;
        this.minFruits = gameMode === "hard" ? 6 : 4;
        this.gameLoopInterval = null;
        this.stateSequence = 0;
        this.lastTickTime = Date.now();
        this.inputBuffer = new Map(); // playerId -> array of inputs
        this.isRunning = false;
        this.isPaused = false;

        // Speed configuration - now in ticks instead of milliseconds
        this.initialMoveInterval = gameMode === "hard" ? SPEED_CONFIG.INITIAL_MOVE_INTERVAL.HARD : SPEED_CONFIG.INITIAL_MOVE_INTERVAL.EASY;
        this.minMoveInterval = SPEED_CONFIG.MINIMUM_MOVE_INTERVAL;
        this.intervalDecreasePerScore = SPEED_CONFIG.INTERVAL_DECREASE_AMOUNT;

        this.respawnMode = !!options.respawnMode; // active respawn mode
        this.obstaclesEnabled = !!options.obstaclesEnabled; // enable obstacles
        this.gameTimer = null; // Timer for respawn mode
        this.gameEndTime = null;
        this.gameStartTime = null; // Track game start time for timer sync
        this.pauseStartTime = null; // Track pause start time

        // countdown
        this.countdown = 0;
        this.isCountdownActive = false;
    }

    addPlayer(socketId, playerData) {
        const startPositions = [
            { x: 8, y: 8, direction: "right" },
            { x: 40, y: 8, direction: "left" },
            { x: 8, y: 22, direction: "right" },
            { x: 40, y: 22, direction: "left" },
        ];

        // const colors = ["#4CAF50", "#2196F3", "#FF9800", "#E91E63"];
        const index = this.players.size;
        const startPos = startPositions[index % startPositions.length];

        const player = {
        id: playerData.id,
        socketId: socketId,
        name: playerData.name,
        isHost: playerData.isHost || false,
        position: { x: startPos.x, y: startPos.y },
        direction: startPos.direction,
        nextDirection: startPos.direction, // Buffer for next move
        snakeBody: [
            { x: startPos.x, y: startPos.y },
            {
            x: startPos.x - (startPos.direction === "right" ? 1 : -1),
            y: startPos.y,
            },
            {
            x: startPos.x - (startPos.direction === "right" ? 2 : -2),
            y: startPos.y,
            },
        ],
        length: 3,
        score: 0,
        moveInterval: this.initialMoveInterval,
        ticksSinceLastMove: 0,
        isAlive: true,
        colorHead: playerData.colorHead,
        colorBody: playerData.colorHead,
        lastMoveTime: Date.now(),
        inputSequence: 0,
        };

        this.players.set(playerData.id, player);
        this.inputBuffer.set(playerData.id, []);
        return player;
    }

    removePlayer(playerId) {
        this.players.delete(playerId);
        this.inputBuffer.delete(playerId);
    }

    start() {
        if (this.isRunning || this.isCountdownActive) return;
        if (this.obstaclesEnabled) this.generateObstacles();
        this.spawnInitialFruits();

        this.countdown = 4;
        this.isCountdownActive = true;
        // Set gameStartTime when countdown begins (client will subtract 4 seconds)
        this.gameStartTime = Date.now();
        io.to(this.roomCode).emit("game:countdown", {
          countdown: this.countdown,
        });
        const countdownInterval = setInterval(() => {
        this.countdown--;
        if (this.countdown > 0) {
            io.to(this.roomCode).emit("game:countdown", {
                countdown: this.countdown,
            });
        } else {
            clearInterval(countdownInterval);
            io.to(this.roomCode).emit("game:countdown", {
              countdown: 0,
            });
            this.isCountdownActive = false;

            this.isRunning = true;
            this.lastTickTime = Date.now();
            this.gameLoopInterval = setInterval(
                () => this.gameTick(),
                TICK_INTERVAL
            );

            if (this.respawnMode) {
                const gameLengthSeconds = parseInt(process.env.GAME_LENGTH_SECONDS) || 90;
                this.gameEndTime = Date.now() + gameLengthSeconds * 1000; // Convert seconds to milliseconds
                // this.gameTimer = setTimeout(
                //     () => this.handleGameEnd(this.getWinnerByScore()),
                //     this.gameEndTime - Date.now()
                // );
            }
        }
        }, 1000);
    }

    stop() {
        this.isRunning = false;
        if (this.gameLoopInterval) {
        clearInterval(this.gameLoopInterval);
        this.gameLoopInterval = null;
        }
        if (this.respawnMode) {
        clearTimeout(this.gameTimer);
        this.gameEndTime = null;
        }
    }

    gameTick() {
        if (this.isPaused) {
        return; // Skip game update when paused
        }
        if (this.isCountdownActive) return;

        const currentTime = Date.now();

        if (this.respawnMode && this.gameEndTime && currentTime >= this.gameEndTime) { 
            const winner = this.getWinnerByScore();
            this.handleGameEnd(winner);
            return;
        }

        // Update game state
        this.updateGameState();

        // Check for game over
        const alivePlayers = Array.from(this.players.values()).filter(
        (p) => p.isAlive
        );
        // In normal mode, end the game when only 1 player is alive
        if (!this.respawnMode && alivePlayers.length <= 1) {
        this.handleGameEnd(alivePlayers[0]);
        }

        // Broadcast state to all clients - FIX: Complete the method call
        this.broadcastState();

        this.lastTickTime = currentTime;
    }

    processInputs() {
        for (const [playerId, buffer] of this.inputBuffer.entries()) {
        const player = this.players.get(playerId);
        if (!player || !player.isAlive || buffer.length === 0) continue;

        // Process the most recent input
        const latestInput = buffer[buffer.length - 1];

        // Validate direction change (can't go opposite direction)
        const opposites = {
            up: "down",
            down: "up",
            left: "right",
            right: "left",
        };

        if (latestInput.direction !== opposites[player.direction]) {
            player.nextDirection = latestInput.direction;
            player.inputSequence = latestInput.sequence;
        }

        // Clear the buffer
        buffer.length = 0;
        }
    }

    applyInput(player, input) {
        // Validate input (can't go opposite direction)
        const opposites = {
        up: "down",
        down: "up",
        left: "right",
        right: "left",
        };

        if (opposites[input.direction] !== player.direction) {
        player.nextDirection = input.direction;
        player.inputSequence = input.sequence;
        }
    }

    updateGameState() {
        for (const player of this.players.values()) {
        if (!player.isAlive) continue;

        // Increment tick counter for this player
        player.ticksSinceLastMove++;

        // Check if it's time to move this player (based on ticks)
        if (player.ticksSinceLastMove < player.moveInterval) continue;

        // Reset tick counter
        player.ticksSinceLastMove = 0;

        // Apply the next direction
        if (player.nextDirection) {
            player.direction = player.nextDirection;
        }

        // Calculate new head position
        const head = { ...player.snakeBody[0] };
        switch (player.direction) {
            case "up":
            head.y--;
            break;
            case "down":
            head.y++;
            break;
            case "left":
            head.x--;
            break;
            case "right":
            head.x++;
            break;
        }

        // Check boundaries
        if (
            head.x < 0 ||
            head.x >= this.gridWidth ||
            head.y < 0 ||
            head.y >= this.gridHeight ||
            this.obstacles.some((obs) => obs.x === head.x && obs.y === head.y)
        ) {
            this.killPlayer(player);
            continue;
        }

        // Check self collision
        const selfCollision = player.snakeBody.some(
            (segment) => segment.x === head.x && segment.y === head.y
        );
        if (selfCollision) {
            this.killPlayer(player);
            continue;
        }

        // Check collision with other players
        for (const otherPlayer of this.players.values()) {
            if (otherPlayer.id === player.id || !otherPlayer.isAlive) continue;

            const collision = otherPlayer.snakeBody.some(
            (segment) => segment.x === head.x && segment.y === head.y
            );
            if (collision) {
            this.killPlayer(player);
            }
        }

        // Move is valid - update position
        player.position = head;
        player.snakeBody.unshift(head);

        // Check fruit collision
        let ateFood = false;
        for (let i = 0; i < this.fruits.length; i++) {
            const fruit = this.fruits[i];
            if (fruit.position.x === head.x && fruit.position.y === head.y) {
            // Eat fruit
            player.score += fruit.points;
            player.length++;
            // Decrease move interval (increase speed) based on fruits per speed increase
            const intervalDecrease =
                Math.floor(player.score / SPEED_CONFIG.FRUITS_PER_SPEED_INCREASE) * this.intervalDecreasePerScore;
            player.moveInterval = Math.max(
                this.minMoveInterval,
                this.initialMoveInterval - intervalDecrease
            );

            // Remove fruit
            this.fruits.splice(i, 1);

            // Emit fruit eaten event
            io.to(this.roomCode).emit("fruit:eaten", {
                fruitId: fruit.id,
                playerId: player.id,
                points: fruit.points,
                newScore: player.score,
            });

            ateFood = true;
            break;
            }
        }

        // Remove tail if didn't eat food
        if (!ateFood && player.snakeBody.length > player.length) {
            player.snakeBody.pop();
        }

        // Update last move time
        // Keep lastMoveTime for compatibility, but it's no longer used for timing
        }

        // Spawn new fruits if needed
        if (this.fruits.length < this.minFruits) {
        this.spawnFruit();
        }
    }

    movePlayer(player) {
        // Update direction from buffer
        player.direction = player.nextDirection;

        // Calculate new head position
        const head = { ...player.snakeBody[0] };
        switch (player.direction) {
        case "up":
            head.y--;
            break;
        case "down":
            head.y++;
            break;
        case "left":
            head.x--;
            break;
        case "right":
            head.x++;
            break;
        }

        // Check collisions
        if (this.checkCollision(player, head)) {
        player.isAlive = false;
        io.to(this.roomCode).emit("player:died", {
            playerId: player.id,
            finalScore: player.score,
        });
        return;
        }

        // Check fruit collision
        const eatenFruit = this.checkFruitCollision(head);

        // Update snake body
        player.snakeBody.unshift(head);
        player.position = head;

        if (eatenFruit) {
        // Grow snake
        player.score += eatenFruit.points;
        player.length++;

        // Update move interval (decrease interval = increase speed)
        const intervalDecrease =
            Math.floor(player.score / SPEED_CONFIG.FRUITS_PER_SPEED_INCREASE) * this.intervalDecreasePerScore;
        player.moveInterval = Math.max(
            this.minMoveInterval,
            this.initialMoveInterval - intervalDecrease
        );

        // Remove fruit and spawn new one
        this.fruits = this.fruits.filter((f) => f.id !== eatenFruit.id);
        io.to(this.roomCode).emit("fruit:eaten", {
            fruitId: eatenFruit.id,
            playerId: player.id,
            points: eatenFruit.points,
            newScore: player.score,
        });

        this.spawnFruit();
        } else {
        // Remove tail if not growing
        while (player.snakeBody.length > player.length) {
            player.snakeBody.pop();
        }
        }
    }

    checkCollision(player, head) {
        // Wall collision
        if (
        head.x < 0 ||
        head.x >= this.gridWidth ||
        head.y < 0 ||
        head.y >= this.gridHeight
        ) {
        return true;
        }

        // Self collision (skip head)
        for (let i = 1; i < player.snakeBody.length; i++) {
        if (
            player.snakeBody[i].x === head.x &&
            player.snakeBody[i].y === head.y
        ) {
            return true;
        }
        }

        // Collision with other players
        for (const otherPlayer of this.players.values()) {
        if (otherPlayer.id === player.id || !otherPlayer.isAlive) continue;

        for (const segment of otherPlayer.snakeBody) {
            if (segment.x === head.x && segment.y === head.y) {
            return true;
            }
        }
        }

        return false;
    }

    checkFruitCollision(position) {
        return this.fruits.find(
        (f) => f.position.x === position.x && f.position.y === position.y
        );
    }

    killPlayer(player) {
        player.isAlive = false;

        if (this.respawnMode) {
        setTimeout(() => {
            this._respawnPlayer(player);
        }, 500); // 500 ms delay before respawn
        }

        io.to(this.roomCode).emit("player:died", {
        playerId: player.id,
        finalScore: player.score,
        });
    }

    _respawnPlayer(player) {
        player.score = Math.max(0, player.score - 5);

        const edges = [
        {
            name: "top",
            x: Math.floor(Math.random() * this.gridWidth),
            y: 0,
            direction: "down",
        },
        {
            name: "bottom",
            x: Math.floor(Math.random() * this.gridWidth),
            y: this.gridHeight - 1,
            direction: "up",
        },
        {
            name: "left",
            x: 0,
            y: Math.floor(Math.random() * this.gridHeight),
            direction: "right",
        },
        {
            name: "right",
            x: this.gridWidth - 1,
            y: Math.floor(Math.random() * this.gridHeight),
            direction: "left",
        },
        ];

        // Find empty cells
        let edgeOptions = edges.filter((edge) => {
        const occupied =
            this.obstacles.some((obs) => obs.x === edge.x && obs.y === edge.y) ||
            Array.from(this.players.values()).some(
            (p) =>
                p.isAlive &&
                p.snakeBody.some((seg) => seg.x === edge.x && seg.y === edge.y)
            );
        return !occupied;
        });

        let spawn;
        if (edgeOptions.length > 0) {
        spawn = edgeOptions[Math.floor(Math.random() * edgeOptions.length)];
        } else {
        const emptyCells = this.getEmptyCells();
        if (emptyCells.length === 0) {
            this.killPlayer(player);
            return;
        }
        const cell = emptyCells[Math.floor(Math.random() * emptyCells.length)];
        let direction;
        if (cell.y === 0) direction = "down";
        else if (cell.y === this.gridHeight - 1) direction = "up";
        else if (cell.x === 0) direction = "right";
        else if (cell.x === this.gridWidth - 1) direction = "left";
        spawn = { x: cell.x, y: cell.y, direction };
        }

        // Reset snake
        player.position = { x: spawn.x, y: spawn.y };
        player.direction = spawn.direction; // Default direction
        player.nextDirection = spawn.direction; // Buffer for next move
        player.snakeBody = [{ x: spawn.x, y: spawn.y }];
        player.length = Math.max(3, player.length - 3); // Reduce length on respawn
        player.speed = this.initialSpeed; // Reset speed
        player.isAlive = true;
        player.lastMoveTime = Date.now();

        io.to(this.roomCode).emit("player:respawned", {
        playerId: player.id,
        position: player.position,
        direction: player.direction,
        length: player.length,
        speed: player.speed,
        });
    }

    generateObstacles() {
        const maxObstacles = Math.floor(this.gridWidth * this.gridHeight * 0.03); // 3% of grid cells
        const occupied = new Set();

        const startPos = [
        { x: 8, y: 8 },
        { x: 40, y: 8 },
        { x: 8, y: 22 },
        { x: 40, y: 22 },
        ];

        for (const pos of startPos) {
        occupied.add(`${pos.x},${pos.y}`);
        occupied.add(`${pos.x - 1},${pos.y}`);
        occupied.add(`${pos.x - 2},${pos.y}`);
        }

        let placed = 0;
        this.obstacles = [];
        while (placed < maxObstacles) {
        // Randomly choose block type 1x1, 1x2, 1x3, 2x1, 3x1
        const blockTypes = [
            [{ dx: 0, dy: 0 }], // 1x1
            [
            { dx: 0, dy: 0 },
            { dx: 0, dy: 1 },
            ], // 1x2
            [
            { dx: 0, dy: 0 },
            { dx: 0, dy: 1 },
            { dx: 0, dy: 2 },
            ], // 1x3
            [
            { dx: 0, dy: 0 },
            { dx: 1, dy: 0 },
            ], // 2x1
            [
            { dx: 0, dy: 0 },
            { dx: 1, dy: 0 },
            { dx: 2, dy: 0 },
            ], // 3x1
        ];

        const block = blockTypes[Math.floor(Math.random() * blockTypes.length)];

        // Random position
        const pos = {
            x: Math.floor(Math.random() * this.gridWidth),
            y: Math.floor(Math.random() * this.gridHeight),
        };

        // Check if block fits and is not occupied
        let canplace = true;
        for (const { dx, dy } of block) {
            const key = `${pos.x + dx},${pos.y + dy}`;
            if (
            pos.x + dx < 0 ||
            pos.x + dx >= this.gridWidth ||
            pos.y + dy < 0 ||
            pos.y + dy >= this.gridHeight ||
            occupied.has(key)
            ) {
            canplace = false;
            break;
            }
        }
        if (!canplace) continue;

        for (const { dx, dy } of block) {
            this.obstacles.push({ x: pos.x + dx, y: pos.y + dy });
            occupied.add(`${pos.x + dx},${pos.y + dy}`);
            placed++;
            if (placed >= maxObstacles) break;
        }
        }
    }

    spawnInitialFruits() {
        const fruitCount = Math.floor((this.minFruits + this.maxFruits) / 2);
        for (let i = 0; i < fruitCount; i++) {
        this.spawnFruit();
        }
    }

    spawnFruit() {
        if (this.fruits.length >= this.maxFruits) return;

        const emptyCells = this.getEmptyCells();
        if (emptyCells.length === 0) return;

        const cell = emptyCells[Math.floor(Math.random() * emptyCells.length)];
        const type = Math.random() < 0.1 ? "bonus" : "normal";

        const fruit = {
        id: `fruit_${Date.now()}_${Math.random().toString(36).slice(2)}`,
        position: { x: cell.x, y: cell.y },
        type: type,
        points: type === "bonus" ? 3 : 1,
        spawnTime: Date.now(),
        };

        this.fruits.push(fruit);

        io.to(this.roomCode).emit("fruit:spawned", fruit);
    }

    getEmptyCells() {
        const occupied = new Set();

        // Mark player positions
        for (const player of this.players.values()) {
        if (!player.isAlive) continue;
        for (const segment of player.snakeBody) {
            occupied.add(`${segment.x},${segment.y}`);
        }
        }

        // Mark obstacle positions
        for (const obstacle of this.obstacles) {
        occupied.add(`${obstacle.x},${obstacle.y}`);
        }

        // Mark fruit positions
        for (const fruit of this.fruits) {
        occupied.add(`${fruit.position.x},${fruit.position.y}`);
        }

        // Find empty cells
        const empty = [];
        for (let x = 0; x < this.gridWidth; x++) {
        for (let y = 0; y < this.gridHeight; y++) {
            if (!occupied.has(`${x},${y}`)) {
            empty.push({ x, y });
            }
        }
        }

        return empty;
    }

    broadcastState() {
        const gameState = {
        players: Array.from(this.players.values()).map((p) => ({
            id: p.id,
            name: p.name,
            isHost: p.isHost,
            position: p.position,
            direction: p.direction,
            snakeBody: p.snakeBody,
            score: p.score,
            length: p.length,
            speed: p.speed,
            isAlive: p.isAlive,
            colorHead: p.colorHead,
            colorBody: p.colorBody,
            inputSequence: p.inputSequence,
        })),
        fruits: this.fruits,
        timestamp: Date.now(),
        sequence: this.stateSequence++,
        gameStartTime: this.gameStartTime,
        gameEndTime: this.gameEndTime,
        };
        io.to(this.roomCode).emit("game:state", gameState);
    }

    handleGameEnd(winner) {
        // Broadcast final state before stopping
        this.broadcastState();

        this.stop();

        const finalScores = Array.from(this.players.values())
        .map((p) => ({
            id: p.id,
            name: p.name,
            score: p.score,
            isAlive: p.isAlive,
            isWinner: winner && p.id === winner.id,
        }))
        .sort((a, b) => b.score - a.score);

        io.to(this.roomCode).emit("game:ended", {
        winner: winner ? winner.name : null,
        scores: finalScores,
        finalPlayers: Array.from(this.players.values()),
        });
    }

    getWinnerByScore() {
        let winner = null;
        let maxScore = 0;
        for (const player of this.players.values()) {
        if (player.score > maxScore) {
            maxScore = player.score;
            winner = player;
        }
        }
        return winner;
    }

    handlePlayerInput(playerId, input) {
        const player = this.players.get(playerId);
        if (!player || !player.isAlive || this.isPaused) return;

        // Process input immediately instead of buffering
        this.applyInput(player, input);
    }

    pause(pausedByName) {
        this.isPaused = true;
        this.pauseStartTime = Date.now();
        io.to(this.roomCode).emit("game:paused", { pausedBy: pausedByName });
    }

    resume() {
        this.isPaused = false;
        const pauseDuration = Date.now() - this.pauseStartTime;
        
        // Adjust game start time to account for pause duration
        if (this.gameStartTime) {
            this.gameStartTime += pauseDuration;
        }
        
        // Adjust game end time for respawn mode
        if (this.respawnMode && this.gameEndTime) {
            this.gameEndTime += pauseDuration;
        }
        
        io.to(this.roomCode).emit("game:resumed", { 
            gameEndTime: this.gameEndTime,
            gameStartTime: this.gameStartTime 
        });
    }
}

// =============================================
// Room Management
// =============================================

const rooms = new Map(); // roomCode -> room metadata
const gameRooms = new Map(); // roomCode -> GameRoom instance

// Socket.io connection handler
io.on("connection", (socket) => {

    // Initialize user data for this socket
    socket.userData = {};

    // Handle room creation
    socket.on("room:create", (data) => {
        const { roomCode, player } = data;

        // Check if room already exists
        if (rooms.has(roomCode)) {
            socket.emit("error", "Room code already exists");
            return;
        }

        socket.userData = {
            roomCode,
            id: player.id,
            name: player.name,
            colorHead: player.colorHead,
            colorBody: player.colorHead,
            isHost: true
        };

        // Create room
        rooms.set(roomCode, socket.id);
        socket.join(roomCode);

        const roomPlayers = getRoomUsersData(roomCode);
        socket.emit("player:update", roomPlayers);

    });

// Handle room join
    socket.on("room:join", (data) => {
        const { roomCode, player } = data;

        if (!rooms.has(roomCode)) {
            socket.emit("error", "Room not found");
            return;
        }

        const room = io.sockets.adapter.rooms.get(roomCode);
        if (room && room.size >= MAX_ROOM_SIZE) {
            socket.emit("error", "Room is full");
            return;
        }

        // Check for unique player name in the room (but allow rejoining with same ID)
        const roomPlayers = getRoomUsersData(roomCode);
        const nameExists = roomPlayers.some(p => 
            p.name.toLowerCase() === player.name.toLowerCase() && p.id !== player.id
        );
        if (nameExists) {
            socket.emit("error", "Player name already exists in this room");
            return;
        }
        if (roomPlayers.some((p) => p.colorHead === player.colorHead && p.id !== player.id)) {
          socket.emit("error", "Color already taken. Please choose another.");
          return;
        }

        // Check if this player was already the host (for rejoin after game)
        const wasHost = player.isHost || false;
        
        socket.userData = {
            roomCode,
            id: player.id,
            name: player.name,
            colorHead: player.colorHead,
            colorBody: player.colorHead,
            isHost: wasHost
        };

        socket.join(roomCode);

        // Get updated room players list and broadcast
        const updatedPlayers = getRoomUsersData(roomCode);
        io.to(roomCode).emit("player:update", updatedPlayers);

    });

    // Handle game start
    socket.on("game:start", (data) => {
        const { roomCode, gameMode, obstaclesEnabled, respawnMode, npcPlayers } = data;

        if (!rooms.has(roomCode)) {
            socket.emit("error", "Room not found");
            return;
        }

        // Create new game room
        const gameRoom = new GameRoom(roomCode, gameMode, { obstaclesEnabled, respawnMode });
        gameRooms.set(roomCode, gameRoom);

        // Add all human players to game
        const roomPlayers = getRoomUsersData(roomCode);
        for (const playerData of roomPlayers) {
            gameRoom.addPlayer(
                getSocketIdByPlayerId(roomCode, playerData.id),
                playerData
            );
        }

        // Add NPCs to game
        if (npcPlayers && Array.isArray(npcPlayers)) {
            npcPlayers.forEach((npc, idx) => {
                // Assign starting position and direction
                const startPositions = [
                    { x: 8, y: 8, direction: "right" },
                    { x: 40, y: 8, direction: "left" },
                    { x: 8, y: 22, direction: "right" },
                    { x: 40, y: 22, direction: "left" },
                ];
                const pos = startPositions[(roomPlayers.length + idx) % startPositions.length];
                gameRoom.players.set(npc.id, {
                    id: npc.id,
                    name: npc.name,
                    isHost: false,
                    isNPC: true,
                    npcConfig: npc.npcConfig,
                    position: { x: pos.x, y: pos.y },
                    direction: pos.direction,
                    nextDirection: pos.direction,
                    snakeBody: [
                        { x: pos.x, y: pos.y },
                        { x: pos.x - (pos.direction === "right" ? 1 : -1), y: pos.y },
                        { x: pos.x - (pos.direction === "right" ? 2 : -2), y: pos.y },
                    ],
                    length: 3,
                    score: 0,
                    moveInterval: gameRoom.initialMoveInterval,
                    ticksSinceLastMove: 0,
                    isAlive: true,
                    colorHead: npc.colorHead,
                    colorBody: npc.colorHead,
                    lastMoveTime: Date.now(),
                    inputSequence: 0,
                });
            });
        }

        // Start the game
        gameRoom.start();

        // Notify all clients
        io.to(roomCode).emit("game:started", {
            roomCode,
            gameMode,
            hostId: socket.userData.id,
            gridWidth: gameRoom.gridWidth,
            gridHeight: gameRoom.gridHeight,
            obstaclesEnabled: gameRoom.obstaclesEnabled,
            respawnMode: gameRoom.respawnMode,
            gameEndTime: gameRoom.gameEndTime,
            gameStartTime: gameRoom.gameStartTime,
            initialState: {
                players: Array.from(gameRoom.players.values()),
                fruits: gameRoom.fruits,
                obstacles: gameRoom.obstacles
            }
        });
    });

    // Handle game restart
    socket.on("game:restart", (data) => {
        const { roomCode } = data;

        if (!rooms.has(roomCode)) {
        socket.emit("error", "Room not found");
        return;
        }

        const gameRoom = gameRooms.get(roomCode);
        if (!gameRoom) {
            socket.emit("error", "Game not found");
            return;
        }

        // Reuse existing game config
        const { gameMode, obstaclesEnabled, respawnMode } = gameRoom;

        // Create new game room
        const newGameRoom = new GameRoom(roomCode, gameMode, { obstaclesEnabled, respawnMode });
        gameRooms.set(roomCode, newGameRoom);

        // Add all players to game
        const roomPlayers = getRoomUsersData(roomCode);
        for (const playerData of roomPlayers) {
            newGameRoom.addPlayer(
                getSocketIdByPlayerId(roomCode, playerData.id), playerData);
        }

        // Clear previous game state
        newGameRoom.fruits = [];
        newGameRoom.obstacles = [];
        io.to(roomCode).emit("game:mapUpdate", {
            fruits: newGameRoom.fruits,
            obstacles: newGameRoom.obstacles
        });

        if (newGameRoom.obstaclesEnabled) newGameRoom.generateObstacles();
        newGameRoom.spawnInitialFruits();

        // Start the game
        newGameRoom.start();

        io.to(roomCode).emit("game:started", {
            roomCode,
            gameMode: newGameRoom.gameMode,
            hostId: socket.userData.id,
            gridWidth: newGameRoom.gridWidth,
            gridHeight: newGameRoom.gridHeight,
            obstaclesEnabled: newGameRoom.obstaclesEnabled,
            respawnMode: newGameRoom.respawnMode,
            gameEndTime: newGameRoom.gameEndTime,
            gameStartTime: newGameRoom.gameStartTime,
            initialState: {
                players: Array.from(newGameRoom.players.values()),
                fruits: newGameRoom.fruits,
                obstacles: newGameRoom.obstacles
            }
        });
        io.to(roomCode).emit("game:resumed", {resumedBy: socket.userData.name});
    });

    socket.on("game:requestState", (data) => {
        const { roomCode } = data;
        const gameRoom = gameRooms.get(roomCode);

        if (!gameRoom) {
            socket.emit("error", "Game not found");
            return;
        }

        // Get the host ID from the room
        const hostPlayer = Array.from(gameRoom.players.values()).find(p => p.isHost);
        const hostId = hostPlayer ? hostPlayer.id : null;

        // Send the current game state to the requesting client
        socket.emit("game:started", {
            roomCode,
            gameMode: gameRoom.gameMode,
            hostId: hostId,
            gridWidth: gameRoom.gridWidth,
            gridHeight: gameRoom.gridHeight,
            gameStartTime: gameRoom.gameStartTime,
            gameEndTime: gameRoom.gameEndTime,
            initialState: {
                players: Array.from(gameRoom.players.values()),
                fruits: gameRoom.fruits,
                obstacles: gameRoom.obstacles
            }
        });

    });

    // Handle player input (NEW)
    socket.on("player:input", (data) => {
        const { roomCode, playerId, input } = data;
        const gameRoom = gameRooms.get(roomCode);

        if (gameRoom && gameRoom.isRunning) {
            gameRoom.handlePlayerInput(playerId, input);
        }
    });

    // Handle pause
    socket.on("game:pause", (data) => {
        const { roomCode } = data;
        const gameRoom = gameRooms.get(roomCode);

        if (gameRoom && gameRoom.isRunning) {
            const playerName = socket.userData?.name || "Unknown Player";
            gameRoom.pause(playerName);
        }
    });

    // Handle resume
    socket.on("game:resume", (data) => {
        const { roomCode } = data;
        const gameRoom = gameRooms.get(roomCode);

        if (gameRoom && gameRoom.isRunning) {
            const playerName = socket.userData?.name || "Unknown Player";
            gameRoom.resume(playerName);
        }
    });

    // Handle return to lobby
    socket.on("game:returnToLobby", (data) => {
        const { roomCode } = data;
        const gameRoom = gameRooms.get(roomCode);

        if (gameRoom) {
            gameRoom.stop();
            gameRooms.delete(roomCode);
        }

        const roomPlayers = getRoomUsersData(roomCode);
        io.to(roomCode).emit("player:update", roomPlayers);

        io.to(roomCode).emit("game:returnToLobby");
    });

    // Handle disconnect
    socket.on("disconnect", () => {
        const roomCode = socket.userData?.roomCode;

        if (roomCode) {
            // Remove from game if in progress
            const gameRoom = gameRooms.get(roomCode);
            if (gameRoom) {
                gameRoom.removePlayer(socket.userData.id);

                // Check if room is empty
                const room = io.sockets.adapter.rooms.get(roomCode);
                if (!room || room.size === 0) {
                    gameRoom.stop();
                    gameRooms.delete(roomCode);
                }
            }

            // Update room players (lobby data only)
            const roomPlayers = getRoomUsersData(roomCode);
            
            // Check if room is now empty and clean up
            if (roomPlayers.length === 0) {
                rooms.delete(roomCode);
            } else {
                io.to(roomCode).emit("player:update", roomPlayers);

                // Handle host reassignment if needed
                if (socket.userData.isHost && roomPlayers.length > 0) {
                    const newHost = roomPlayers[0];
                    const newHostSocketId = getSocketIdByPlayerId(roomCode, newHost.id);
                    if (newHostSocketId) {
                        const newHostSocket = io.sockets.sockets.get(newHostSocketId);
                        if (newHostSocket) {
                            newHostSocket.userData.isHost = true;
                            io.to(roomCode).emit("room:host", newHost.id);

                            // Send updated players list with new host
                            const updatedPlayers = getRoomUsersData(roomCode);
                            io.to(roomCode).emit("player:update", updatedPlayers);
                        }
                    }
                }
            }
        }

    });
});

// Helper functions
function getRoomUsersData(roomCode) {
    const room = io.sockets.adapter.rooms.get(roomCode);
    if (!room) return [];

    const players = [];
    for (const socketId of room) {
        const socket = io.sockets.sockets.get(socketId);
        if (socket && socket.userData) {
            // Only send lobby-relevant data
            players.push({
                id: socket.userData.id,
                name: socket.userData.name,
                isHost: socket.userData.isHost || false,
                colorHead: socket.userData.colorHead,
                colorBody: socket.userData.colorBody,
            });
        }
    }
    return players;
}


function getSocketIdByPlayerId(roomCode, playerId) {
    const room = io.sockets.adapter.rooms.get(roomCode);

    if (room) {
        for (const socketId of room) {
            const socket = io.sockets.sockets.get(socketId);
            if (socket && socket.userData && socket.userData.id === playerId) {
                return socketId;
            }
        }
    }

    return null;
}

// Start server
server.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});