export type Player = {
  id: string;
  name: string;
  isHost: boolean;
  length: number;
  speed: number;
  color: string;
  posX: number;
  posY: number;
  snakeBody?: { x: number; y: number }[];
};

export interface GameState {
  players: Player[];
  score: number;
  isGameOver: boolean;
}

export interface GameGrid {
  cellSize: number;
  gridWidth: number;
  gridHeight: number;
}

export interface PlayerCell {
  index: number;
  type: string;
  player: string;
  color: string;
}
