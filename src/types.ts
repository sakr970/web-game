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
  isHead: boolean;
};

export type Fruit = {
  id: string;
  x: number;
  y: number;
  type: "normal" | "bonus";
  points: number;
  spawnTime: number; // Timestamp when the fruit was spawned
};

export type GameEnviroment = {
  gridWidth: number;
  gridHeight: number;
  cellSize: number;
  gameMode: "easy" | "hard";
  maxFruits: number;
  minFruits: number;
  obstacles: Position[]; // For hard mode
};

export type GameState = {
  players: Player[];
  fruits: Fruit[];
  score: number;
  isGameOver: boolean;
  gameStartTime: number; // Timestamp when the game started
  environment: GameEnviroment;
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
  player: string;
  lifetime: number;
  index: number;
  type: string;
  color: string;
}
