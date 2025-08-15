# KoodWebGame - Real-time Multiplayer Snake Game

A high-performance, real-time multiplayer Snake game built with React, TypeScript, Node.js, and Socket.io. Features server-authoritative gameplay, immediate input processing, and smooth interpolation for responsive gameplay up to 4 players.

## 🎮 Features

- **Real-time Multiplayer**: Up to 4 players per room with lobby system
- **Solo Mode**: Single-player snake game with customizable difficulty
- **Server-Authoritative**: All game logic runs on server, preventing cheating
- **Immediate Input Processing**: Zero-delay input handling for responsive controls
- **Smooth Interpolation**: Visual smoothing for multiplayer gameplay with minimal lag
- **WebSocket Optimization**: Direct WebSocket transport for lowest latency
- **Synchronized Movement System**: Tick-based movement with all players moving at server tick boundaries
- **High-Performance Rendering**: Optimized React components with memoization and efficient DOM updates
- **Memory-Optimized**: Shallow copying and cleanup routines to prevent memory leaks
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
│   ├── useGameLoop.ts     # Core game tick management with per-player timing
│   ├── useMultiplayer.ts  # Client-server communication and prediction
│   ├── useGameState.ts    # Game state management
│   ├── useSnakeMovement.ts # Snake movement & collision detection
│   ├── useFruitSpawner.ts  # Fruit spawning logic
│   ├── useGameRenderer.ts  # Optimized DOM rendering with cell tracking
│   ├── useInterpolation.ts # Smooth visual interpolation with cleanup
│   └── useResponsiveGrid.ts # Dynamic grid sizing
├── pages/              # Route-based page components
├── utils/              # Utilities and context providers
├── types.ts            # TypeScript type definitions
└── constants.ts        # Game configuration constants
```

### Server Architecture (Node.js + Socket.io)

```
server/
└── server.js           # Main server with integrated GameRoom class
                        # - Individual game session management
                        # - Core game logic and physics
                        # - Socket.io event handling
```

## 🌐 Multiplayer Networking Architecture

### Overview

The multiplayer system uses a **server-authoritative architecture** with Socket.io for real-time communication. The server maintains complete control over game state while clients send inputs and receive authoritative updates for responsive gameplay.

### Key Components

#### 1. **Socket.io Communication**
- **Client → Server**: Player inputs processed immediately
- **Server → Client**: Authoritative game state updates at 60 FPS
- **WebSocket-Only Transport**: Skips HTTP polling for minimal latency
- **Event Types**:
  - `player:input` - Client sends movement commands
  - `game:state` - Server broadcasts current state
  - `room:join` / `room:leave` - Room management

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
- **Immediate Input Processing**: Server processes inputs instantly (no buffering)
- **Input Validation**: Server validates all player movements
- **Anti-Cheat**: Impossible moves are rejected
- **Consistent State**: All clients receive same authoritative game state

### Input Handling Flow

```
1. Player presses key → Client captures input
2. Client sends input to server → Immediately via WebSocket
3. Server processes input → Validates and applies instantly
4. Server updates game state → In next tick (16.67ms)
5. Server broadcasts state → To all clients in room
6. Client renders update → Smooth interpolation applied
```

## ⚡ Server-Authoritative Architecture

The game uses a server-authoritative model where all game logic runs on the server, ensuring fair play and consistent state across all clients.

### How It Works

#### 1. **Immediate Input Processing**
```typescript
// Server-side input handler
handlePlayerInput(playerId, input) {
  const player = this.players.get(playerId);
  if (!player || !player.isAlive) return;

  // Process input immediately
  this.applyInput(player, input);
}
```

Inputs are processed instantly when received, eliminating buffering delays.

#### 2. **Input Validation**
```typescript
applyInput(player, input) {
  // Validate input (can't go opposite direction)
  const opposites = {
    'up': 'down', 'down': 'up',
    'left': 'right', 'right': 'left'
  };

  if (opposites[input.direction] !== player.direction) {
    player.nextDirection = input.direction;
  }
}
```

#### 3. **State Broadcasting**
```typescript
// Server broadcasts state at 60 FPS
gameTick() {
  // Update game state
  this.updateGameState(currentTime);
  
  // Broadcast to all clients
  this.broadcastState();
}
```

### Benefits
- **No Desync Issues**: Single source of truth prevents inconsistencies
- **Anti-Cheat**: Impossible to manipulate game state client-side
- **Immediate Response**: Direct input processing
- **Consistent Experience**: All players see exactly the same game state

## 🎯 Synchronized Movement & Interpolation

### Tick-Based Movement System

The game uses a synchronized movement system where all players move at server tick boundaries:

#### 1. **Server Tick Synchronization**
```typescript
// Server runs at 60 FPS (16.67ms per tick)
const GAME_TICK_RATE = 60;
const TICK_INTERVAL = 1000 / GAME_TICK_RATE;

// Players move at different intervals but synchronized to ticks
updateGameState() {
  for (const player of this.players.values()) {
    player.ticksSinceLastMove++;
    
    // Move when tick counter reaches move interval
    if (player.ticksSinceLastMove >= player.moveInterval) {
      movePlayer(player);
      player.ticksSinceLastMove = 0;
    }
  }
}
```

#### 2. **Dynamic Speed via Tick Intervals**
```typescript
// Fast player: moves every 3 ticks (50ms)
// Slow player: moves every 6 ticks (100ms)
// Speed increases by decreasing move interval

const updatePlayerSpeed = (player: Player) => {
  const intervalDecrease = Math.floor(player.score / FRUITS_PER_SPEED_INCREASE);
  player.moveInterval = Math.max(
    MIN_MOVE_INTERVAL,  // 3 ticks (50ms)
    INITIAL_MOVE_INTERVAL - intervalDecrease
  );
};
```

### Interpolation System

For smooth multiplayer visuals, the game interpolates between server state updates:

#### 3. **Position Interpolation**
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

#### 4. **Time-Based Smoothing**
```typescript
const useInterpolation = () => {
  const interpolateGameState = (
    previousState: GameState,
    currentState: GameState,
    deltaTime: number
  ) => {
    const interpolationTime = 20; // ms (minimal lag)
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

### Network Optimization Features

#### 1. **WebSocket-Only Transport**
```typescript
// Client-side Socket.io configuration
const socket = io("http://localhost:5000", {
  transports: ['websocket'], // Force WebSocket, skip polling
  upgrade: false,
  timeout: 5000
});
```

#### 2. **Immediate Input Processing**
```typescript
// Server processes inputs instantly (no buffering)
socket.on("player:input", (data) => {
  const { roomCode, playerId, input } = data;
  const gameRoom = gameRooms.get(roomCode);
  
  if (gameRoom && gameRoom.isRunning) {
    gameRoom.handlePlayerInput(playerId, input); // Immediate processing
  }
});
```

## 🎮 Game Mechanics

### Core Game Loop
1. **Input Processing**: Handle player movements and validate
2. **Physics Update**: Move snakes, check collisions
3. **Fruit Management**: Spawn/consume fruits based on rules
4. **Score Calculation**: Update scores and speed multipliers
5. **State Broadcasting**: Send updates to all clients

### Performance Optimizations
- **Memoized Components**: React.memo prevents unnecessary re-renders
- **Optimized Grid Rendering**: Memoized cell creation and style objects
- **Efficient State Updates**: Shallow copying instead of deep cloning
- **Cell Tracking System**: Differential rendering for smooth performance
- **Memory Management**: Periodic cleanup of interpolation buffers
- **RAF-based Timers**: Browser-optimized timing instead of setInterval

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
  INITIAL_MOVE_INTERVAL: {          // Initial move intervals (ticks)
    EASY: 6,                        // 6 ticks = 100ms
    HARD: 4                         // 4 ticks = 67ms
  },
  INTERVAL_DECREASE: 1,             // Ticks decreased per speed increase
  MIN_MOVE_INTERVAL: 3,             // Fastest speed (3 ticks = 50ms)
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
  PING_INTERVAL: 25000,             // Socket.io ping interval
  INTERPOLATION_DELAY: 100          // ms behind server for smooth interpolation
};
```