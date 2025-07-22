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
    direction: 'left' | 'right' | 'up' | 'down';
    prevDirection: 'left' | 'right' | 'up' | 'down';
    lifetime: number;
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
    player: string;
    lifetime: number;
    index: number;
    type: string;
    color: string;
}