import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import type { Fruit, GameGrid, GameState, Player } from "../types";
import { useSocket } from "../utils/SocketContext";
//import Overlay from "./Overlay";

// Import all the custom hooks
import { useGameStateSync } from "../hooks/useGameStateSync";
import { useKeyboardControls } from "../hooks/useKeyboardControls";
import { useGameLoop } from "../hooks/useGameLoop";
import { useConnectionManager } from "../hooks/useConnectionManager";
import { useResponsiveGrid } from "../hooks/useResponsiveGrid";
import { useGameRenderer } from "../hooks/useGameRenderer";
import { useSnakeMovement } from "../hooks/useSnakeMovement";
//import { useFruitSpawner } from "../hooks/useFruitSpawner";
import { useServerValidation } from "../hooks/useServerValidation";

const Game: React.FC<GameGrid & GameState> = ({
  cellSize,
  gridWidth,
  gridHeight,
  players: initialPlayers,
  environment,
}) => {
  const location = useLocation();
  const navigate = useNavigate();
  const gameData = location.state;

  // Determine if its multiplayer game
  const isMultiplayer =
    gameData?.isMultiplayer &&
    gameData?.roomCode &&
    gameData?.roomCode !== "SOLO";
  const roomCode = gameData?.roomCode || "SOLO";

  const { socket } = useSocket();

  // Get current player ID
  const currentPlayerId = useMemo(() => {
    return gameData?.currentPlayerId || initialPlayers[0]?.id || "player1";
  }, [gameData?.currentPlayerId, initialPlayers]);

  const [localFruits, setLocalFruits] = useState<Fruit[]>([]);

  // Enhanced state management with sync
  const { gameState, sendInput, isStateStale, pendingInputsCount } =
    useGameStateSync(initialPlayers, currentPlayerId, isMultiplayer, roomCode);

  // Connection management
  const { connectionState, isReconnecting } = useConnectionManager(
    isMultiplayer,
    roomCode
  );

  // Server validation for multiplayer
  const { requestValidation } = useServerValidation(
    roomCode,
    isMultiplayer,
    (state) => {
      // Update game state on server validation
      Object.assign(gameState, state);
    },
    (playerId, isValid) => {
      // Handle collision resolution
      const player = gameState.players.find((p) => p.id === playerId);
      if (player) {
        player.isAlive = isValid;
        if (!isValid) {
          player.snakeBody = []; // Clear snake body on death
        }
      }
    }
  );

  // Responsive grid sizing
  const responsiveSize = useResponsiveGrid(gridWidth, gridHeight, cellSize);

  const currentFruits = isMultiplayer ? gameState.fruits : localFruits;

  // Calculate occupied cells for fruit spawning
  const occupiedCells = useMemo(() => {
    const occupied = new Set<string>();

    // Add all snake body segments
    gameState.players.forEach((player: Player) => {
      if (player.isAlive) {
        player.snakeBody.forEach((segment: { x: number; y: number }) => {
          occupied.add(`${segment.x},${segment.y}`);
        });
      }
    });

    // Add fruit positions to prevent spawning fruits on top of each other
    currentFruits.forEach((fruit: Fruit) => {
      occupied.add(`${fruit.position.x},${fruit.position.y}`);
    });

    // Add environment obstacles
    environment?.obstacles?.forEach((obstacle: { x: number; y: number }) => {
      occupied.add(`${obstacle.x},${obstacle.y}`);
    });

    return occupied;
  }, [gameState.players, currentFruits, environment]);

  // Fruit spawning logic
  const spawnFruit = useCallback(() => {
    if (!isMultiplayer) {
      // Single player mode, spawn fruits locally
      let attempts = 0;
      let position: { x: number; y: number };
      do {
        position = {
          x: Math.floor(Math.random() * gridWidth),
          y: Math.floor(Math.random() * gridHeight),
        };
        attempts++;
      } while (
        occupiedCells.has(`${position.x},${position.y}`) &&
        attempts < 50
      );
      if (attempts < 50) {
        const newFruit: Fruit = {
          id: `fruit-${Date.now()}-${Math.random().toString(36).slice(2)}`,
          position,
          type: Math.random() < 0.1 ? "bonus" : "normal",
          points: Math.random() < 0.1 ? 3 : 1,
          spawnTime: Date.now(),
        };
        setLocalFruits((prevFruits) => [...prevFruits, newFruit]);
      }
    }
  }, [isMultiplayer, gridWidth, gridHeight, occupiedCells]);

  // Fruit management
  const checkFruitCollision = useCallback(
    (x: number, y: number) => {
      const fruit = currentFruits.find(
        (f: Fruit) => f.position.x === x && f.position.y === y
      );
      if (fruit && !isMultiplayer) {
        setLocalFruits((prevFruits) =>
          prevFruits.filter((f) => f.id !== fruit.id)
        );
        setTimeout(() => {
          spawnFruit();
        }, 100);
        return fruit;
      }
      return null;
    },
    [currentFruits, isMultiplayer, spawnFruit]
  );

  // DOM rendering
  const { addCellAt, clearCellAt, tracker, cellsRef } = useGameRenderer(
    responsiveSize,
    currentFruits
  );

  // Snake movement logic
  const { canMove, movePlayer } = useSnakeMovement(
    responsiveSize,
    gameState.players
  );

  // handle collection logic
  const handleCollision = useCallback(
    (
      player: Player,
      collisionType: "wall" | "self" | "fruit" | "player" | "obstacle" | "none",
      position: { x: number; y: number }
    ) => {
      if (isMultiplayer && socket) {
        requestValidation("collision", {
          playerId: player.id,
          collisionType,
          position,
          timestamp: Date.now(),
        });
        socket.emit("playerCollision", {
          roomCode,
          playerId: player.id,
          collisionType,
          position,
          timestamp: Date.now(),
        });
      } else {
        player.isAlive = false;
        player.snakeBody.forEach((segment) => {
          clearCellAt(segment.x, segment.y);
        });
      }
    },
    [isMultiplayer, roomCode, socket, requestValidation, clearCellAt]
  );

  // Single player move function
  const move = useCallback(
    (player: Player) => {
      const nextPosition = { x: player.posX, y: player.posY };

      switch (player.direction) {
        case "up":
          nextPosition.y -= 1;
          break;
        case "down":
          nextPosition.y += 1;
          break;
        case "left":
          nextPosition.x -= 1;
          break;
        case "right":
          nextPosition.x += 1;
          break;
      }

      if (!canMove(player, isMultiplayer)) {
        let collisionType:
          | "wall"
          | "self"
          | "fruit"
          | "player"
          | "obstacle"
          | "none" = "none";
        if (
          nextPosition.x < 0 ||
          nextPosition.x >= responsiveSize.actualGridWidth ||
          nextPosition.y < 0 ||
          nextPosition.y >= responsiveSize.actualGridHeight
        ) {
          collisionType = "wall";
        } else if (
          player.snakeBody.some(
            (segment) =>
              segment.x === nextPosition.x && segment.y === nextPosition.y
          )
        ) {
          collisionType = "self";
        } else if (
          environment?.obstacles?.some(
            (obstacle) =>
              obstacle.x === nextPosition.x && obstacle.y === nextPosition.y
          )
        ) {
          collisionType = "obstacle";
        } else if (
          gameState.players.some(
            (p) =>
              p.id !== player.id &&
              p.snakeBody.some(
                (segment) =>
                  segment.x === nextPosition.x && segment.y === nextPosition.y
              )
          )
        ) {
          collisionType = "player";
        }
        handleCollision(player, collisionType, nextPosition);
        return;
      }

      // Move the player
      movePlayer(player, checkFruitCollision, tracker, addCellAt);
    },
    [
      canMove,
      isMultiplayer,
      handleCollision,
      movePlayer,
      checkFruitCollision,
      tracker,
      addCellAt,
      responsiveSize.actualGridWidth,
      responsiveSize.actualGridHeight,
      gameState.players,
      environment,
    ]
  );

  // Game loop with RAF
  const { isPaused, gameTime, togglePause, resetGame } = useGameLoop({
    players: gameState.players,
    isMultiplayer,
    gameState,
    onMove: isMultiplayer ? undefined : move,
    targetFPS: 10,
  });

  // Handle input
  const handleInput = useCallback(
    (direction: string) => {
      const validDirections = ["up", "down", "left", "right"];
      if (!validDirections.includes(direction)) return;

      if (isMultiplayer) {
        sendInput(direction);
      } else {
        // Direct application for single player
        const currentPlayer = gameState.players.find(
          (p: Player) => p.id === currentPlayerId
        );
        if (currentPlayer && currentPlayer.isAlive) {
          const opposites: { [key: string]: string } = {
            up: "down",
            down: "up",
            left: "right",
            right: "left",
          };
          if (opposites[direction] !== currentPlayer.direction) {
            currentPlayer.direction = direction as Player["direction"];
          }
        }
      }
    },
    [isMultiplayer, sendInput, gameState.players, currentPlayerId]
  );

  // Keyboard controls with input buffering
  useKeyboardControls({
    currentPlayerId,
    players: gameState.players,
    onTogglePause: togglePause,
    onInput: handleInput,
    isMultiplayer,
  });

  // Initialize fruits
  useEffect(() => {
    if (!isMultiplayer && localFruits.length < environment.minFruits) {
      const fruitsToSpawn = environment.minFruits - localFruits.length;
      for (let i = 0; i < fruitsToSpawn; i++) {
        setTimeout(() => spawnFruit(), i * 100);
      }
    }
  }, [isMultiplayer, localFruits.length, environment.minFruits, spawnFruit]);

  // Initialize all snakes on first render
  useEffect(() => {
    gameState.players.forEach((player: Player) => {
      if (player.snakeBody && player.snakeBody.length > 0) {
        player.snakeBody.forEach((segment, index) => {
          const type = index === 0 ? "head" : "body";
          addCellAt(segment.x, segment.y, type, player);
        });
      }
    });

    currentFruits.forEach((fruit: Fruit) => {
      addCellAt(fruit.position.x, fruit.position.y, "fruit");
    });
  }, [gameState.players, currentFruits, addCellAt]);

  // handle game end condition
  useEffect(() => {
    if (isMultiplayer) return;

    const alivePlayers = gameState.players.filter((p: Player) => p.isAlive);
    if (alivePlayers.length === 0) {
      setTimeout(() => {
        navigate("/lobby", {
          state: {
            gameEnded: true,
            players: gameState.players.map((p: Player) => ({
              id: p.id,
              score: p.score,
            })),
          },
        });
      }, 2000);
    }
  }, [gameState.players, isMultiplayer, navigate]);

  const handleReset = useCallback(() => {
    for (let y = 0; y < responsiveSize.actualGridHeight; y++) {
      for (let x = 0; x < responsiveSize.actualGridWidth; x++) {
        clearCellAt(x, y);
      }
    }
    if (!isMultiplayer) {
      setLocalFruits([]);
    }
    resetGame();
  }, [
    responsiveSize.actualGridHeight,
    responsiveSize.actualGridWidth,
    clearCellAt,
    isMultiplayer,
    resetGame,
  ]);

  // Connection status updates
  const renderConnectionStatus = () => {
    if (!isMultiplayer) return null;

    return (
      <div className={`connection-status ${connectionState.status}`}>
        {isReconnecting && "Reconnecting..."}
        {connectionState.status === "connected" && "Connected"}
        {connectionState.status === "disconnected" && "Disconnected"}
      </div>
    );
  };

  // Performance warnings
  const renderPerformanceWarnings = () => {
    if (!isMultiplayer) return null;

    return (
      <>
        {isStateStale && (
          <div className="network-error">
            Game state may be outdated. Check your connection.
          </div>
        )}
        {pendingInputsCount > 5 && (
          <div className="network-error">
            High input latency detected. You may experience lag.
          </div>
        )}
      </>
    );
  };

  // Grid styles
  const gridStyle: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns: `repeat(${responsiveSize.actualGridWidth}, ${responsiveSize.cellSize}px)`,
    gridTemplateRows: `repeat(${responsiveSize.actualGridHeight}, ${responsiveSize.cellSize}px)`,
    gap: "0px", // No grid lines
    backgroundColor: "#111",
    border: "2px solid #333",
    borderRadius: "8px",
    overflow: "hidden",
  };

  const cellStyle: React.CSSProperties = {
    width: `${responsiveSize.cellSize}px`,
    height: `${responsiveSize.cellSize}px`,
    backgroundColor: "#000",
    border: "none", // No cell borders
  };

  return (
    <div className="game-page">
      {renderConnectionStatus()}
      {renderPerformanceWarnings()}

      <div className="game-header">
        <h2>Snake Game {isMultiplayer && `- Room: ${roomCode}`}</h2>
        <div className="game-actions">
          <button className="btn-secondary" onClick={togglePause}>
            {isPaused ? "Resume" : "Pause"}
          </button>
          <button className="btn-secondary" onClick={handleReset}>
            Reset
          </button>
          <button className="btn-secondary" onClick={() => navigate("/lobby")}>
            Exit Game
          </button>
        </div>
      </div>

      <div className="players-status">
        {gameState.players.map((player: Player) => (
          <div
            key={player.id}
            className={`player-status ${
              player.id === currentPlayerId ? "current" : ""
            } ${!player.isAlive ? "eliminated" : ""}`}
          >
            <div>{player.name}</div>
            <div>Score: {player.score}</div>
            {!player.isAlive && <div>💀 Eliminated</div>}
          </div>
        ))}
      </div>

      <div className="game-container">
        <div className="game-info">
          <span>Time: {Math.floor(gameTime / 1000)}s</span>
          {isPaused && <span> | PAUSED</span>}
          {isMultiplayer && <span> | Ping: {connectionState.latency}ms</span>}
        </div>

        <div style={gridStyle} ref={cellsRef}>
          {Array.from({
            length:
              responsiveSize.actualGridWidth * responsiveSize.actualGridHeight,
          }).map((_, index) => (
            <div key={index} style={cellStyle} />
          ))}
        </div>
      </div>
    </div>
  );
};

export default Game;
