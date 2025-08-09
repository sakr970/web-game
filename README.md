# KoodWebGame - Real-time Multiplayer Snake Game

A high-performance, real-time multiplayer Snake game built with React, TypeScript, Node.js, and Socket.io. Features client-side prediction, server reconciliation, and smooth interpolation for responsive gameplay up to 4 players.

## 🎮 Features

- **Real-time Multiplayer**: Up to 4 players per room with lobby system
- **Solo Mode**: Single-player snake game with customizable difficulty
- **Client-Side Prediction**: Responsive controls with lag compensation
- **Server Reconciliation**: Authoritative server prevents cheating
- **Smooth Interpolation**: Visual smoothing for multiplayer gameplay
- **Dynamic Speed Scaling**: Game speed increases based on score
- **Responsive Design**: Adapts to different screen sizes

## 🚀 Quick Start

### Prerequisites
- Node.js (v16 or higher)
- npm

### Installation & Development

```bash
# Install dependencies
npm install

# Install server dependencies
cd server && npm install && cd ..

# Start both client and server
npm run dev
```

The client will be available at `http://localhost:3000` and the server at `http://localhost:5000`.

### Available Scripts

- `npm run dev` - Start both client and server concurrently
- `npm run client:dev` - Start React client only (port 3000)
- `npm run server:dev` - Start Node.js server only (port 5000)
- `npm run build` - Build for production
- `npm run lint` - Run ESLint

## 🏗️ Architecture Overview

### Client Architecture (React + TypeScript)

```
src/
├── components/          # Reusable UI components
│   ├── Game.tsx        # Main game canvas component
│   ├── Snake.tsx       # Snake rendering logic
│   └── GameOverOverlay.tsx
├── hooks/              # Custom React hooks for game logic
│   ├── useGameLoop.ts     # Core game tick management
│   ├── useMultiplayer.ts  # Client-server communication
│   ├── useGameState.ts    # Game state management
│   ├── useSnakeMovement.ts # Snake movement & collisions
│   ├── useFruitSpawner.ts  # Fruit spawning logic
│   ├── useGameRenderer.ts  # Canvas rendering
│   └── useInterpolation.ts # Smooth visual interpolation
├── pages/              # Route-based page components
├── utils/              # Utilities and context providers
├── types.ts            # TypeScript type definitions
└── constants.ts        # Game configuration constants
```

### Server Architecture (Node.js + Socket.io)

```
server/
├── server.js           # Main server entry point
├── GameRoom.js         # Individual game session management
├── Game.js             # Core game logic and physics
└── utils/              # Server utilities
```

## 🌐 Multiplayer Networking Architecture

### Overview

The multiplayer system uses a **client-server architecture** with Socket.io for real-time communication. The server maintains authoritative game state while clients use prediction and reconciliation for responsive gameplay.

### Key Components

#### 1. **Socket.io Communication**
- **Client → Server**: Player inputs with sequence numbers
- **Server → Client**: Authoritative game state updates at 60 FPS
- **Event Types**:
  - `playerInput` - Client sends movement commands
  - `gameStateUpdate` - Server broadcasts current state
  - `playerJoined` / `playerLeft` - Room management

#### 2. **GameRoom Management**
```javascript
// Each room manages up to 4 players
class GameRoom {
  constructor(roomId) {
    this.roomId = roomId;
    this.players = new Map();
    this.gameState = new GameState();
    this.gameLoop = null;
  }
}
```

#### 3. **Server-Authoritative Model**
- **Server is Source of Truth**: All game logic runs on server
- **Input Validation**: Server validates all player movements
- **Anti-Cheat**: Impossible moves are rejected
- **Consistent State**: All clients receive same game state

### Input Handling Flow

```
1. Player presses key → Client captures input
2. Client applies prediction → Updates local state immediately  
3. Client sends input to server → With sequence number & timestamp
4. Server processes input → Validates and applies to game state
5. Server broadcasts state → To all clients in room
6. Client reconciles → Compares server state with prediction
```

## 🔮 Client-Side Prediction System

Client-side prediction makes the game feel responsive by immediately applying player inputs locally before server confirmation.

### How It Works

#### 1. **Input Sequence Numbers**
```typescript
interface InputMessage {
  sequenceNumber: number;
  input: PlayerInput;
  timestamp: number;
  clientTime: number;
}
```

Each input gets a unique sequence number to track acknowledgments from the server.

#### 2. **Prediction Process**
```typescript
// In useMultiplayer.ts
const handleInput = (input: PlayerInput) => {
  const sequenceNumber = ++inputSequenceRef.current;
  
  // 1. Apply immediately to local state (prediction)
  const predictedState = applyInputToState(gameState, input);
  setGameState(predictedState);
  
  // 2. Store in history for reconciliation
  inputHistoryRef.current.push({
    sequenceNumber,
    input,
    gameStateBefore: gameState,
    timestamp: Date.now()
  });
  
  // 3. Send to server
  socket.emit('playerInput', {
    sequenceNumber,
    input,
    timestamp: Date.now(),
    clientTime: performance.now()
  });
};
```

#### 3. **Server Reconciliation**
When server state arrives, client compares it with predictions:

```typescript
const reconcileWithServer = (serverState: ServerGameState) => {
  const { lastProcessedInput } = serverState;
  
  // Remove acknowledged inputs from history
  inputHistoryRef.current = inputHistoryRef.current.filter(
    entry => entry.sequenceNumber > lastProcessedInput
  );
  
  // Apply remaining unacknowledged inputs to server state
  let reconciledState = serverState.gameState;
  for (const entry of inputHistoryRef.current) {
    reconciledState = applyInputToState(reconciledState, entry.input);
  }
  
  setGameState(reconciledState);
};
```

### Benefits
- **Immediate Response**: No waiting for server round-trip
- **Lag Compensation**: Works well even with 100-200ms latency
- **Smooth Experience**: Players don't notice network delays

## 🎯 Interpolation & Synchronization

### Interpolation System

For smooth multiplayer visuals, the game interpolates between server state updates:

#### 1. **Position Interpolation**
```typescript
// In useInterpolation.ts
const interpolatePosition = (
  from: Position,
  to: Position,
  progress: number
): Position => {
  return {
    x: from.x + (to.x - from.x) * progress,
    y: from.y + (to.y - from.y) * progress
  };
};
```

#### 2. **Time-Based Smoothing**
```typescript
const useInterpolation = () => {
  const interpolateGameState = (
    previousState: GameState,
    currentState: GameState,
    deltaTime: number
  ) => {
    const interpolationTime = 100; // ms
    const progress = Math.min(deltaTime / interpolationTime, 1);
    
    // Interpolate each player's position
    const interpolatedPlayers = currentState.players.map(player => {
      const prevPlayer = previousState.players.find(p => p.id === player.id);
      if (!prevPlayer) return player;
      
      return {
        ...player,
        snake: player.snake.map((segment, index) => {
          const prevSegment = prevPlayer.snake[index];
          if (!prevSegment) return segment;
          
          return interpolatePosition(prevSegment, segment, progress);
        })
      };
    });
    
    return { ...currentState, players: interpolatedPlayers };
  };
};
```

### Synchronization Mechanisms

#### 1. **Server Tick Rate**
- **60 FPS Server Loop**: Consistent 16.67ms game ticks
- **State Broadcasts**: Server sends updates to all clients each tick
- **Deterministic Logic**: Same input always produces same result

#### 2. **Client Tick Alignment**
```typescript
// In useGameLoop.ts
const useGameLoop = () => {
  useEffect(() => {
    const gameLoop = () => {
      const currentTime = performance.now();
      const deltaTime = currentTime - lastTimeRef.current;
      
      // Sync with server tick rate (60 FPS)
      if (deltaTime >= FRAME_TIME) {
        updateGame(deltaTime);
        lastTimeRef.current = currentTime;
      }
      
      requestAnimationFrame(gameLoop);
    };
    
    requestAnimationFrame(gameLoop);
  }, []);
};
```

#### 3. **Clock Synchronization**
- **Timestamp Comparison**: Client and server timestamps for lag calculation
- **Network Time Protocol**: Approximate server time on client
- **Jitter Compensation**: Smooths out network inconsistencies

### Lag Compensation Features

#### 1. **Input Buffering**
```typescript
// Server-side input buffering
class GameRoom {
  processInputBuffer() {
    // Process inputs in chronological order
    this.inputBuffer.sort((a, b) => a.timestamp - b.timestamp);
    
    for (const input of this.inputBuffer) {
      this.applyPlayerInput(input);
    }
    
    this.inputBuffer = [];
  }
}
```

#### 2. **Rollback and Replay**
For critical situations, server can rollback state and replay inputs:

```typescript
const rollbackAndReplay = (targetTime: number, newInput: InputMessage) => {
  // Find state at target time
  const historicalState = getStateAtTime(targetTime);
  
  // Apply new input
  const modifiedState = applyInput(historicalState, newInput);
  
  // Replay subsequent inputs
  const subsequentInputs = getInputsAfterTime(targetTime);
  let finalState = modifiedState;
  
  for (const input of subsequentInputs) {
    finalState = applyInput(finalState, input);
  }
  
  return finalState;
};
```

## 🎮 Game Mechanics

### Core Game Loop
1. **Input Processing**: Handle player movements and validate
2. **Physics Update**: Move snakes, check collisions
3. **Fruit Management**: Spawn/consume fruits based on rules
4. **Score Calculation**: Update scores and speed multipliers
5. **State Broadcasting**: Send updates to all clients

### Collision Detection
- **Snake Self-Collision**: Check if head hits body segments
- **Snake Wall-Collision**: Boundary checking with configurable walls
- **Snake-to-Snake**: Multiplayer collision between different players
- **Fruit Collection**: Precise collision detection for score events

### Dynamic Difficulty
- **Speed Scaling**: `baseSpeed + (score * speedMultiplier)`
- **Fruit Spawn Rate**: Adjusts based on player count and game mode
- **Map Size**: Responsive grid sizing based on viewport

## 🔧 Configuration

### Game Constants (`src/constants.ts`)
```typescript
export const GAME_CONFIG = {
  TICK_RATE: 60,                    // Server FPS
  INITIAL_SPEED: 150,               // Initial snake speed (ms)
  SPEED_INCREASE: 2,                // Speed increase per fruit
  MAX_PLAYERS: 4,                   // Players per room
  GRID_SIZE: 20,                    // Cell size in pixels
  MIN_FRUITS: 3,                    // Minimum fruits on map
  MAX_FRUITS: 8                     // Maximum fruits on map
};
```

### Network Configuration
```typescript
export const NETWORK_CONFIG = {
  SERVER_URL: 'http://localhost:5000',
  RECONNECT_ATTEMPTS: 5,
  RECONNECT_DELAY: 1000,
  PING_INTERVAL: 1000,
  INTERPOLATION_DELAY: 100          // ms behind server for smoothness
};
```