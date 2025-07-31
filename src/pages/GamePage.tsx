import React, { useState, useEffect } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Game from "../components/Game.tsx";
import "../styles/GamePage.css";
import type {GameGrid, GameState, Player, GameEnviroment, LobbyData, LobbyPlayer} from "../types.ts";
import {useSocket} from "../utils/SocketContext.tsx";


const GamePage: React.FC = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const [gameState, setGameState] = useState<GameState | null>(null);
    const [isLoading, setIsLoading] = useState(true);

    const { socket } = useSocket();

    useEffect(() => {
        if (!socket || !gameState) {  // Don't set up listener until gameState exists
            return;
        }

        const handleReturnToLobby = () => {
            console.log("Current gameState:", gameState); // Should now show data
            console.log("Players:", gameState.players);

            navigate("/lobby/room", {
                state: {
                    players: gameState.players,
                    roomCode: location.state?.roomCode
                }
            });
        };

        socket.on("game:returnToLobby", handleReturnToLobby);

        return () => {
            socket.off("game:returnToLobby", handleReturnToLobby);
        };
    }, [socket, gameState, navigate]); // ✅ Include gameState in dependencies

    useEffect(() => {
        // Get data from lobby or create demo game
        const lobbyData = location.state as LobbyData | null;

        if (lobbyData) {
            // Initialize game with lobby data
            initializeGameFromLobby(lobbyData);
        } else {
            // Create demo game
            initializeDemoGame();
        }
        setIsLoading(false);
    }, [location.state]);

    const initializeGameFromLobby = (lobbyData: LobbyData) => {
        const colors = ["#4CAF50", "#2196F3", "#FF9800", "#E91E63"];
        const startPositions = [
            { x: 8, y: 8 },
            { x: 40, y: 8 },
            { x: 8, y: 22 },
            { x: 40, y: 22 },
        ];

        const players: Player[] = lobbyData.players.map(
            (lobbyPlayer: LobbyPlayer, index: number) => ({
                id: lobbyPlayer.id,
                name: lobbyPlayer.name,
                isHost: lobbyPlayer.isHost,
                length: 3,
                speed: lobbyData.gameMode === "hard" ? 100 : 150,
                colorHead: colors[index % colors.length],
                colorBody: colors[index % colors.length],
                posX: startPositions[index % startPositions.length].x,
                posY: startPositions[index % startPositions.length].y,
                direction: index % 2 === 0 ? "right" : "left",
                snakeBody: [
                    startPositions[index % startPositions.length],
                    {
                        x:
                            startPositions[index % startPositions.length].x -
                            (index % 2 === 0 ? 1 : -1),
                        y: startPositions[index % startPositions.length].y,
                    },
                    {
                        x:
                            startPositions[index % startPositions.length].x -
                            (index % 2 === 0 ? 2 : -2),
                        y: startPositions[index % startPositions.length].y,
                    },
                ],
                score: 0,
                isAlive: true,
                isHead: true,
            })
        );

        // Store current player ID
        localStorage.setItem("currentPlayerId", lobbyData.currentPlayerId);

        const environment: GameEnviroment = {
            grid: {
                gridWidth: 50,
                gridHeight: 30,
                cellSize: 16,
            },
            gameMode: lobbyData.gameMode,
            maxFruits: lobbyData.gameMode === "hard" ? 12 : 8,
            minFruits: lobbyData.gameMode === "hard" ? 6 : 4,
            obstacles: [], // Static obstacles for later
        };

        setGameState({
            players,
            fruits: [],
            isGameOver: false,
            gameStartTime: Date.now(),
            environment,
        });
    };

    const initializeDemoGame = () => {
        const demoPlayers: Player[] = [
            {
                id: "demo1",
                name: "Player 1",
                isHost: true,
                length: 3,
                speed: 150,
                colorHead: "#4CAF50",
                colorBody: "#4CAF50",
                posX: 12,
                posY: 12,
                direction: "right",
                snakeBody: [
                    { x: 12, y: 12 },
                    { x: 11, y: 12 },
                    { x: 10, y: 12 },
                ],
                score: 0,
                isAlive: true,
            },
            //   {
            //     id: "demo2",
            //     name: "Player 2",
            //     isHost: false,
            //     length: 3,
            //     speed: 150,
            //     colorHead: "#2196F3",
            //     colorBody: "#2196F3",
            //     posX: 22,
            //     posY: 12,
            //     direction: "left",
            //     snakeBody: [
            //       { x: 22, y: 12 },
            //       { x: 23, y: 12 },
            //       { x: 24, y: 12 },
            //     ],
            //     score: 0,
            //     isAlive: true,
            //   },
        ];

        // Set demo current player
        localStorage.setItem("currentPlayerId", "demo1");

        const environment: GameEnviroment = {
            grid: {
                gridWidth: 50,
                gridHeight: 30,
                cellSize: 16,
            },
            gameMode: "easy",
            maxFruits: 8,
            minFruits: 4,
            obstacles: [],
        };

        setGameState({
            players: demoPlayers,
            fruits: [],
            isGameOver: false,
            gameStartTime: Date.now(),
            environment,
        });
    };

    if (isLoading || !gameState) {
        return (
            <div className="game-loading">
                <div className="loading-spinner"></div>
                <p>Loading Game...</p>
            </div>
        );
    }

    const gridProps: GameGrid = {
        cellSize: gameState.environment.grid.cellSize,
        gridWidth: gameState.environment.grid.gridWidth,
        gridHeight: gameState.environment.grid.gridHeight,
    };

    const handleReturnToLobby = () => {
        const roomCode = location.state.roomCode;

        socket?.emit("game:returnToLobby", {roomCode})
    }

    return (
        <div className="game-page">
            <div className="game-header">
                <h2>
                    Snake Game - {gameState.environment.gameMode.toUpperCase()} Mode
                </h2>
                <div className="game-actions">
                    <button className="btn-secondary" onClick={handleReturnToLobby}>
                        ← Back to Lobby
                    </button>
                    <button
                        className="btn-primary"
                        onClick={() => window.location.reload()}
                    >
                        🔄 Restart
                    </button>
                </div>
            </div>

            {/* Game Component */}
            <Game {...gridProps} {...gameState} />
        </div>
    );
};

export default GamePage;
