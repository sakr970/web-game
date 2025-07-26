export type Position = { x: number; y: number };

export type Player = {
  id: string;
  name: string;
  isHost: boolean;
  length: number;
  speed: number;
  colorHead: string;
  colorBody: string;
  posX: number;
  posY: number;
  direction: "left" | "right" | "up" | "down";
  snakeBody: Position[];
  score: number;
  isAlive: boolean;
};

export type Fruit = {
  id: string;
  position: Position;
  type: "normal" | "bonus";
  points: number;
  spawnTime: number; // Timestamp when the fruit was spawned
};

export type GameEnviroment = {
  grid: GameGrid;
  gameMode: "easy" | "hard";
  maxFruits: number;
  minFruits: number;
  obstacles: Position[]; // For hard mode
};

export type GameState = {
  players: Player[];
  fruits: Fruit[];
  isGameOver: boolean;
  gameStartTime: number; // Timestamp when the game started
  environment: GameEnviroment;
  winner?: Player; // The player who won the game, if applicable
};

export interface GameGrid {
  cellSize: number;
  gridWidth: number;
  gridHeight: number;
}

export interface CollisionResult {
  type: "wall" | "self" | "fruit" | "player" | "obstacle" | "none";
  target?: Player | Fruit; // The collided player or fruit, if applicable
}

export interface PlayerCell {
  playerId: string;
  lifetime: number;
  index: number;
  type: "head" | "body";
  color: string;
}
