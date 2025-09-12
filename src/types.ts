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
  isNPC?: boolean;
  npcConfig?: NPCConfig;
}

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
