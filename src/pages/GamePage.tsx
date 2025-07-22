import Game from "../components/Game.tsx";
import React from "react";
import type {GameGrid, GameState, Player} from "../types.ts";


const GamePage: React.FC = () => {
    // Define your props
    const gridProps: GameGrid = {
        cellSize: 10,
        gridWidth: 50,
        gridHeight: 50
    };

    const player1: Player = {
        name: "Lettuce",
        length: 10,
        speed: 50,
        colorHead: "#ff0000",
        colorBody: "#9b0000",
        posX: 0,
        posY: 0,
        id: "",
        isHost: false,
        direction: "right"
    }

    const player2: Player = {
        name: "John",
        length: 10,
        speed: 50,
        colorHead: "#ff0000",
        colorBody: "#9b0000",
        posX: 0,
        posY: 0,
        id: "",
        isHost: false,
        direction: "left"
    }

    const gameStateProps: GameState = {
        players: [player1, player2],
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