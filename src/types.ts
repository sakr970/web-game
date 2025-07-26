export type Position = { x: number; y: number };
export type Direction = "left" | "right" | "up" | "down";
export type GameMode = "easy" | "hard";
export type FruitType = "normal" | "bonus";

export interface Snake {
  color: string;
  length: number;
  position: Position; // Current head position
  direction: Direction;
  speed: number;
  body: Position[];
}

export interface Player {
  id: string;
  name: string;
  isHost: boolean;
  score: number;
  isAlive: boolean;
  snake: Snake;
}

export interface Fruit {
  id: string;
  position: Position;
  type: FruitType;
  points: number;
  spawnTime: number; // Timestamp when the fruit was spawned
}
export interface GameGrid {
  cellSize: number;
  gridWidth: number;
  gridHeight: number;
}

export interface GameEnviroment {
  grid: GameGrid;
  gameMode: GameMode;
  maxFruits: number;
  minFruits: number;
  obstacles: Position[]; // For hard mode
}

export interface GameState {
  players: Player[];
  fruits: Fruit[];
  isGameOver: boolean;
  gameStartTime: number; // Timestamp when the game started
  environment: GameEnviroment;
  winner?: Player; // Optional winner field
}

// export type Player = {
//   id: string;
//   name: string;
//   isHost: boolean;
//   length: number;
//   speed: number;
//   colorHead: string;
//   colorBody: string;
//   posX: number;
//   posY: number;
//   direction: "left" | "right" | "up" | "down";
//   snakeBody: Position[];
//   score: number;
//   isAlive: boolean;
// };

// export type Fruit = {
//   id: string;
//   position: Position; // Use Position type for x and y
//   //x: number;
//   //y: number;
//   type: "normal" | "bonus";
//   points: number;
//   spawnTime: number; // Timestamp when the fruit was spawned
// };

// export type GameState = {
//   players: Player[];
//   fruits: Fruit[];
//   //score: number;
//   isGameOver: boolean;
//   gameStartTime: number; // Timestamp when the game started
//   environment: GameEnviroment;
// };

// export interface GameGrid {
//   cellSize: number;
//   gridWidth: number;
//   gridHeight: number;
// }

export interface CollisionResult {
  type: "wall" | "self" | "fruit" | "player" | "obstacle" | "none";
  target?: Player | Fruit; // The collided player or fruit, if applicable
}

export interface PlayerCell {
  playerId: string;
  type: "head" | "body";
  color: string;
  position: Position;
}
