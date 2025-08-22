import React, { useState, useEffect, useRef } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import Game from "../components/Game";
import "../styles/GamePage.css";
import type { GameGrid, GameState, Player, GameEnviroment, LobbyData, LobbyPlayer, Fruit, GameMode, Obstacles } from "../types";
import { useSocket } from "../hooks/useSocket";
import { SPEED_CONFIG } from "../constants";

const GamePage: React.FC = () => {
    const location = useLocation();
    const navigate = useNavigate();
    const [gameState, setGameState] = useState<GameState | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const { socket } = useSocket();
    const gameStateRequested = useRef(false);
    const [countdown, setCountdown] = useState<number | null>(null);
    // const [inputLocked, setInputLocked] = useState(true);

    // Store lobby data for return navigation
    const [lobbyData, setLobbyData] = useState<{
        roomCode?: string;
        hostId?: string;
        gameMode?: string;
        currentPlayerId?: string;
    }>({});

    useEffect(() => {
        if (!socket) return;

        // Handle countdown updates
        const handleCountdown = (data: { countdown: number }) => {
            setCountdown(data.countdown);
            // setInputLocked(true);
            if (data.countdown === 0) {
                setTimeout(() => {
                    setCountdown(null);
                }, 800);
            }
        };

        // Handle map updates
        const handleMapUpdated = (data: { fruits: Fruit[]; obstacles: Obstacles[]; }) => {
            console.log("Map updated:", data);
            setGameState((prev) => {
                if (!prev) return null;
                return {
                    ...prev,
                    fruits: data.fruits,
                    environment: {
                        ...prev.environment,
                        obstacles: data.obstacles,
                    },
                };
            });
        };

        // Handle game started event (from server)
        const handleGameStarted = (data: {
            gridWidth: number;
            gridHeight: number;
            gameMode: string;
            gameEndTime: number;
            initialState?: {
                players: Player[];
                fruits: Fruit[];
                obstacles?: Obstacles[];
            };
        }) => {
            console.log("Game initialization from server:", data);
            // gameState.inputLocked =(false);
            const environment: GameEnviroment = {
                grid: {
                    gridWidth: data.gridWidth || 50,
                    gridHeight: data.gridHeight || 30,
                    cellSize: 16,
                },
                gameMode: data.gameMode as GameMode,
                maxFruits: data.gameMode === "hard" ? 12 : 8,
                minFruits: data.gameMode === "hard" ? 6 : 4,
                obstacles: data.initialState?.obstacles || [],
            };

            // Use initial state from server
            if (data.initialState) {
                setGameState({
                    players: data.initialState.players,
                    fruits: data.initialState.fruits,
                    isGameOver: false,
                    gameStartTime: Date.now(),
                    gameEndTime: data.gameEndTime || null,
                    environment,
                    inputLocked: false,
                });

                setIsLoading(false);
            }
        };

        // Server response handler - navigates back to lobby when server confirms
        const handleServerReturnToLobby = () => {
            const lobbyPlayers: LobbyPlayer[] = gameState?.players.map(p => ({
                id: p.id,
                name: p.name,
                isHost: p.isHost,
                colorHead: p.colorHead,
            })) || [];

            navigate("/lobby/room", {
                state: {
                    players: lobbyPlayers,
                    roomCode: lobbyData.roomCode,
                    hostId: lobbyData.hostId,
                    gameMode: lobbyData.gameMode,
                    currentPlayerId: lobbyData.currentPlayerId,
                }
            });
        };

        socket.on("game:started", handleGameStarted);
        socket.on("game:returnToLobby", handleServerReturnToLobby);
        socket.on("game:countdown", handleCountdown);
        socket.on("game:mapUpdated", handleMapUpdated);

        return () => {
            socket.off("game:started", handleGameStarted);
            socket.off("game:returnToLobby", handleServerReturnToLobby);
            socket.off("game:countdown", handleCountdown);
            socket.off("game:mapUpdated", handleMapUpdated);
        };
    }, [socket, navigate, gameState, lobbyData]);

    // Handle navigation from lobby and store lobby data
    useEffect(() => {
        const navData = location.state as LobbyData | null;

        if (navData) {
            // Store lobby data for return navigation
            setLobbyData({
                roomCode: navData.roomCode,
                hostId: navData.hostId,
                gameMode: navData.gameMode,
                currentPlayerId: navData.currentPlayerId,
            });

            // For multiplayer games coming from lobby
            console.log("Initializing from lobby data:", navData);

            // Store current player ID
            if (navData.currentPlayerId) {
                localStorage.setItem("currentPlayerId", navData.currentPlayerId);
            }

            // Request game state from server
            if (socket && navData.roomCode && !gameStateRequested.current) {
                console.log("Requesting game state from server...");
                gameStateRequested.current = true;
                socket.emit("game:requestState", { roomCode: navData.roomCode });
            }
        } else {
            // Single player demo
            initializeDemoGame();
        }
    }, [location.state, socket]);

    const initializeDemoGame = () => {
        const demoPlayers: Player[] = [
            {
                id: "demo1",
                name: "Player 1",
                isHost: true,
                length: 3,
                moveInterval: SPEED_CONFIG.INITIAL_MOVE_INTERVAL.EASY,
                ticksSinceLastMove: 0,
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
        ];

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
            gameEndTime: null,
            inputLocked: false,
        });

        setIsLoading(false);
    };

    // Button click handler - sends command to server
    const handleReturnToLobbyClick = () => {
        if (lobbyData.roomCode) {
            socket?.emit("game:returnToLobby", { roomCode: lobbyData.roomCode });
        } else {
            // Fallback for single player
            navigate("/");
        }
    };

    // Quit handler - disconnects and goes to lobby page
    const handleQuit = () => {
        // Navigate to home with reset parameter to disconnect from socket
        navigate("/home?reset=true");
    };

    if (isLoading || !gameState) {
        return (
            <div className="game-loading">
                <div className="loading-spinner"></div>
                <p>Waiting for server game initialization...</p>
            </div>
        );
    }

    const gridProps: GameGrid = {
        cellSize: gameState.environment.grid.cellSize,
        gridWidth: gameState.environment.grid.gridWidth,
        gridHeight: gameState.environment.grid.gridHeight,
    };

    const isMultiplayer = !!(lobbyData.roomCode);

    return (
        <div className="game-page">
            <div className="game-header">
                <h2>Snake Battle</h2>
                <div className="game-actions">
                    <button onClick={handleReturnToLobbyClick} className="btn-secondary">
                        Return to Lobby
                    </button>
                </div>
            </div>
            <div className="game-container">
            {countdown !== null && (
                <div className="game-countdown-overlay">
                <span className={`countdown-number${countdown === 0 ? " go" : ""}`}>
                    {countdown === 0 ? "GO!" : countdown}
                </span>
                </div>
            )}
                <Game
                    // Spread GameGrid props
                    cellSize={gridProps.cellSize}
                    gridWidth={gridProps.gridWidth}
                    gridHeight={gridProps.gridHeight}
                    // Spread GameState props
                    players={gameState.players}
                    fruits={gameState.fruits}
                    isGameOver={gameState.isGameOver}
                    gameStartTime={gameState.gameStartTime}
                    environment={gameState.environment}
                    gameEndTime={gameState.gameEndTime}
                    // Additional props
                    roomCode={lobbyData.roomCode}
                    isMultiplayer={isMultiplayer}
                    onReturnToLobby={handleReturnToLobbyClick}
                    onQuit={handleQuit}
                    inputLocked={gameState.inputLocked}
                />
            </div>
        </div>
    );
};

export default GamePage;