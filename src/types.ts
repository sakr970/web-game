export type Position = { x: number; y: number };
export type Direction = "left" | "right" | "up" | "down";
export type GameMode = "easy" | "medium" | "hard";

export type NPCConfig = {
  difficulty: "Novice" | "Skilled" | "Expert";
  personality: "Aggressive" | "Collector" | "Balanced";
};

export type Player = {
  id: string;
  name: string;
  isHost: boolean;
  length: number;
  speed?: number; // Legacy field for compatibility
  moveInterval: number; // Ticks between moves (new tick-based timing)
  ticksSinceLastMove: number; // Current tick counter
  colorHead: string;
  colorBody: string;
  posX: number;
  posY: number;
  position?: Position; // Current head position
  direction: Direction;
  nextDirection?: Direction; // Buffered direction for next tick
  snakeBody: Position[];
  score: number;
  isAlive: boolean;
  inputSequence?: number; // Last processed input sequence number
  isNPC?: boolean; // Flag to identify NPC players
  npcConfig?: NPCConfig;
};

export type Fruit = {
  id: string;
  position: Position;
  type: "normal" | "bonus";
  points: number;
  spawnTime: number;
};

export type Obstacles = {
  x: number;
  y: number;
};

export type GameEnviroment = {
  grid: GameGrid;
  gameMode: GameMode;
  maxFruits: number;
  minFruits: number;
  obstacles: Position[];
};

export type GameState = {
  players: Player[];
  fruits: Fruit[];
  inputLocked: boolean;
  isGameOver: boolean;
  gameStartTime: number;
  environment: GameEnviroment;
  gameEndTime: number | null;
  winner?: Player;
};

export interface GameGrid {
  cellSize: number;
  gridWidth: number;
  gridHeight: number;
}

// export interface CollisionResult {
//   type: "wall" | "self" | "fruit" | "player" | "obstacle" | "none";
//   target?: Player | Fruit;
// }

export interface PlayerCell {
  playerId: string;
  lifetime: number;
  index: number;
  type: "head" | "body";
  color: string;
}

export interface LobbyPlayer {
  id: string;
  name: string;
  isHost: boolean;
  colorHead: string;
}

// export interface Room {
//   id: string;
//   code: string;
//   players: LobbyPlayer[];
//   hostId: string;
//   gameStarted: boolean;
//   gameMode: GameMode;
// }

export interface LobbyData {
  players: LobbyPlayer[];
  gameMode: "easy" | "hard";
  roomCode: string;
  currentPlayerId: string;
  hostId?: string;
  initialFruits?: Fruit[];
  initialState?: {
    players: Player[];
    fruits: Fruit[];
    obstacles?: Obstacles[];
  };
  obstaclesEnabled?: boolean;
  respawnMode?: boolean;
}

// =============================================
// Server Communication Types
// =============================================

// export interface PlayerInput {
//   direction: Direction;
//   timestamp: number;
//   sequence: number;
// }

// export interface ServerGameState {
//   players: Player[];
//   fruits: Fruit[];
//   timestamp: number;
//   sequence: number;
// }

// export interface InputMessage {
//   roomCode: string;
//   playerId: string;
//   input: PlayerInput;
// }

// export interface StateUpdate {
//   type: "full" | "delta";
//   state?: ServerGameState;
//   delta?: StateDelta;
// }

// export interface StateDelta {
//   players?: Partial<Player>[];
//   fruits?: Fruit[];
//   removedFruits?: string[];
//   timestamp: number;
//   sequence: number;
// }

// =============================================
// Client Prediction Types
// =============================================

// export interface PredictedState {
//   player: Player;
//   timestamp: number;
//   inputSequence: number;
// }

// export interface InputHistoryEntry {
//   input: PlayerInput;
//   predictedState: PredictedState;
//   acknowledged: boolean;
// }

// =============================================
// Game Events
// =============================================

// export interface GameStartedEvent {
//   roomCode: string;
//   gameMode: GameMode;
//   hostId: string;
//   gridWidth: number;
//   gridHeight: number;
//   initialState: {
//     players: Player[];
//     fruits: Fruit[];
//   };
// }

// export interface FruitEatenEvent {
//   fruitId: string;
//   playerId: string;
//   points: number;
//   newScore: number;
// }

// export interface PlayerDiedEvent {
//   playerId: string;
//   finalScore: number;
// }

// export interface GameEndedEvent {
//   winner: string | null;
//   scores: Array<{
//     id: string;
//     name: string;
//     score: number;
//     isWinner: boolean;
//   }>;
// }

// =============================================
// Lag Compensation Types
// =============================================

// export interface TimestampedInput {
//   input: PlayerInput;
//   timestamp: number;
//   latency: number;
// }

// export interface RewindableState {
//   gameState: ServerGameState;
//   timestamp: number;
// }

// export interface LagCompensationConfig {
//   maxRewindTime: number; // Maximum time to rewind (ms)
//   interpolationDelay: number; // Delay for smooth interpolation
//   extrapolationLimit: number; // Maximum extrapolation time
// }
