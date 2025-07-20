import Game from "../components/Game.tsx";
import type { GameGrid } from "../components/Game.tsx";
import React from "react";
import type {Player} from "./LobbyPage.tsx";

export interface GameState {
    players: Player[];
    score: number;
    isGameOver: boolean;
}

const GamePage: React.FC = () => {
    // Define your props
    const gridProps: GameGrid = {
        cellSize: 10,
        gridWidth: 50,
        gridHeight: 50
    };

    const player1: Player = {
        name: "Lettuce",
        length: 1,
        speed: 1,
        color: "blue",
        posX: 0,
        posY: 0,
        id: "",
        isHost: false
    }

    const gameStateProps: GameState = {
        players: [player1],
        isGameOver: false,
        score: 0,

    }

    // Use the component
    return (
        <div style={{ display: "flex", justifyContent: "center" , alignContent: "center" }}>
            <Game {...gridProps} {...gameStateProps} />
        </div>
    );
};

export default GamePage;