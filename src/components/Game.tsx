import React, { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useSocket } from "../utils/SocketContext";
import type { Fruit, GameGrid, GameState, Player } from "../types";
import Overlay from "./Overlay";

// Import all the custom hooks
import { useGameState } from "../hooks/useGameState";
import { useResponsiveGrid } from "../hooks/useResponsiveGrid";
import { useFruitSpawner } from "../hooks/useFruitSpawner";
import { useGameRenderer } from "../hooks/useGameRenderer";
import { useSnakeMovement } from "../hooks/useSnakeMovement";
import { useGameLoop } from "../hooks/useGameLoop";
import { useKeyboardControls } from "../hooks/useKeyboardControls";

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
  const roomCode = gameData?.roomCode;

  const { socket } = useSocket();

  // Game state management
  const { fruits, setFruits, currentPlayerId, playersRef } =
    useGameState(initialPlayers);
  const [players, setPlayers] = useState(initialPlayers);
  const [connectionStatus, setConnectionStatus] = useState<
    "connected" | "connecting" | "disconnected"
  >("connecting");
  const [networkError, setNetworkError] = useState<string>("");

  // Update playersRef when players change
  useEffect(() => {
    playersRef.current = players;
  }, [players, playersRef]);

  // Initialize socket connection
  useEffect(() => {
    if (!isMultiplayer) {
      setConnectionStatus("connected");
      return;
    }

    if (!socket) {
      console.log("Socket not available, waiting for connection...");
      setConnectionStatus("connecting");
      return;
    }

    console.log("Setting up multiplayer game with existing socket");
    setupMultiplayerEventHandlers();
    setConnectionStatus("connected");

    // Cleanup socket
    return () => {
      if (socket) {
        console.log("Cleaning up socket connection");
        socket.off("playerMoved");
        socket.off("playerReset");
        socket.off("fruitCollected");
        socket.off("fruitSpawned");
        socket.off("playerDisconnected");
        socket.off("gameSync");
        socket.off("gameEnded");
      }
    };
  }, [isMultiplayer, roomCode, socket]);

  // Setup multiplayer event handlers
  const setupMultiplayerEventHandlers = () => {
    if (!socket) return;

    // Handle other player movement
    socket.on(
      "playerMoved",
      (data: {
        playerId: string;
        position: { x: number; y: number };
        direction: string;
        snakeBody: { x: number; y: number }[];
        score: number;
        timestamp: number;
      }) => {
        console.log("Player moved:", data);

        setPlayers((prevPlayers) =>
          prevPlayers.map((player) =>
            player.id === data.playerId
              ? {
                  ...player,
                  posX: data.position.x,
                  posY: data.position.y,
                  direction: data.direction as Player["direction"],
                  snakeBody: data.snakeBody,
                  score: data.score,
                  length: data.snakeBody.length,
                }
              : player
          )
        );
      }
    );

    // Handle player reset
    socket.on(
      "playerReset",
      (data: {
        playerId: string;
        newPosition: { x: number; y: number };
        newScore: number;
        newSnakeBody: { x: number; y: number }[];
      }) => {
        setPlayers((prevPlayers) =>
          prevPlayers.map((player) =>
            player.id === data.playerId
              ? {
                  ...player,
                  posX: data.newPosition.x,
                  posY: data.newPosition.y,
                  score: data.newScore,
                  length: 3,
                  isAlive: true,
                  snakeBody: data.newSnakeBody || [
                    data.newPosition,
                    { x: data.newPosition.x - 1, y: data.newPosition.y },
                    { x: data.newPosition.x - 2, y: data.newPosition.y },
                  ],
                }
              : player
          )
        );
      }
    );

    // Handle fruit collection
    socket.on(
      "fruitCollected",
      (data: { playerId: string; fruitId: string; newScore: number }) => {
        console.log("Fruit collected:", data);
        // Update player score and remove fruit
        setPlayers((prevPlayers) =>
          prevPlayers.map((player) =>
            player.id === data.playerId
              ? {
                  ...player,
                  score: data.newScore,
                  length: player.length + 1,
                }
              : player
          )
        );

        // Remove collected fruit from state
        setFruits((prevFruits) =>
          prevFruits.filter((fruit) => fruit.id !== data.fruitId)
        );
      }
    );

    // Handle new fruit spawning
    socket.on(
      "fruitSpawned",
      (data: {
        fruit: {
          id: string;
          position: { x: number; y: number };
          type: "normal" | "bonus";
          points: number;
          spawnTime: number;
        };
      }) => {
        console.log("New fruit spawned:", data.fruit);
        setFruits((prevFruits) => [...prevFruits, data.fruit]);
      }
    );

    // Handle player disconnection
    socket.on(
      "playerDisconnected",
      (data: { playerId: string; playerName: string }) => {
        console.log(`Player ${data.playerName} disconnected`);
        setPlayers((prevPlayers) =>
          prevPlayers.filter((player) => player.id !== data.playerId)
        );
        // Show temporary message
        setNetworkError(`Player ${data.playerName} has disconnected.`);
        setTimeout(() => setNetworkError(""), 3000);
      }
    );

    // Handle game state synchronization
    socket.on("gameSync", (data: { players: Player[]; fruits: Fruit[] }) => {
      console.log("Game state synchronized:", data);
      setPlayers(data.players);
      setFruits(data.fruits);
    });

    // Handle game end
    socket.on(
      "gameEnded",
      (data: {
        winner: Player | null;
        finalScores: { playerId: string; score: number }[];
      }) => {
        // Show game end overlay or redirect to results page
        console.log(`Game ended. Winner: ${data.winner}`);
        // Redirect to lobby or results page
        navigate("/lobby", {
          state: {
            players: data.finalScores,
            roomCode: roomCode,
            gameEnded: true,
            winner: data.winner ? data.winner.id : null,
          },
        });
      }
    );
  };

  // Monitor socket connection status
  useEffect(() => {
    if (!socket || !isMultiplayer) return;

    const handleConnect = () => {
      console.log("Socket connected in game");
      setConnectionStatus("connected");
    };

    const handleDisconnect = (reason: string) => {
      console.log("Socket disconnected in game", reason);
      setConnectionStatus("disconnected");
      if (reason === "io server disconnect") {
        setNetworkError("Server disconnected. Game may be unstable.");
      } else {
        setNetworkError("Connection lost. Attempting to reconnect...");
      }
    };

    const handleConnectError = (error: Error) => {
      console.error("Socket connection error:", error);
      setConnectionStatus("disconnected");
      setNetworkError("Failed to connect to server. Please try again.");
    };

    const handleReconnect = (attempt: number) => {
      console.log(`Socket reconnected after ${attempt} attempts`);
      setConnectionStatus("connected");
      setNetworkError("");
    };

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("connect_error", handleConnectError);
    socket.on("reconnect", handleReconnect);

    // Set initial connection status
    if (socket.connected) {
      setConnectionStatus("connected");
    } else {
      setConnectionStatus("connecting");
    }

    return () => {
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("connect_error", handleConnectError);
      socket.off("reconnect", handleReconnect);
    };
  }, [socket, isMultiplayer]);

  // Responsive grid sizing
  const responsiveSize = useResponsiveGrid(gridWidth, gridHeight, cellSize);

  // Calculate occupied cells for fruit spawning
  const occupiedCells = useMemo(() => {
    const occupied = new Set<string>();

    // Add all snake body segments
    players.forEach((player) => {
      if (player.isAlive && player.snakeBody && player.snakeBody.length > 0) {
        player.snakeBody.forEach((segment) => {
          occupied.add(`${segment.x},${segment.y}`);
        });
      } else {
        occupied.add(`${player.posX},${player.posY}`);
      }
    });

    // Add existing fruit positions to prevent spawning fruits on top of each other
    fruits.forEach((fruit) => {
      occupied.add(`${fruit.position.x},${fruit.position.y}`);
    });

    // Add obstacles if hard mode
    if (
      environment.gameMode === "hard" &&
      environment.obstacles &&
      environment.obstacles.length > 0
    ) {
      environment.obstacles.forEach((obstacle) => {
        occupied.add(`${obstacle.x},${obstacle.y}`);
      });
    }

    return occupied;
  }, [players, fruits, environment]);

  // Fruit management
  const { checkFruitCollision } = useFruitSpawner(
    gridWidth,
    gridHeight,
    occupiedCells,
    fruits,
    setFruits,
    environment
  );

  // DOM rendering
  const { updateCellDOM, addCellAt, tracker, cellsRef } = useGameRenderer(
    responsiveSize,
    fruits
  );

  // Snake movement logic
  const { canMove, movePlayer } = useSnakeMovement(
    responsiveSize,
    playersRef.current
  );

  // Complete move function
  const move = (player: Player) => {
    if (isMultiplayer && player.id !== currentPlayerId) {
      return; // Only allow current player to move
    }
    const moveResult = canMove(player);
    if (!moveResult) {
      handleCollision(player);
      return;
    }

    // Store previous position for multiplayer updates
    const previousPosition = { x: player.posX, y: player.posY };
    const previousScore = player.score;

    // Move the player
    movePlayer(player, checkFruitCollision, tracker, addCellAt);

    // Check for update to sync
    const positionChanged =
      player.posX !== previousPosition.x || player.posY !== previousPosition.y;
    const scoreChanged = player.score !== previousScore;

    if (isMultiplayer && socket && (positionChanged || scoreChanged)) {
      socket.emit("playerMoved", {
        roomCode,
        playerId: player.id,
        position: { x: player.posX, y: player.posY },
        direction: player.direction,
        snakeBody: player.snakeBody,
        score: player.score,
      });
    }

    // Update only changed cells in the DOM
    const changedIndices = tracker.getChangedIndices();
    changedIndices.forEach((index) => updateCellDOM(index));
  };

  // // Predictive state
  // const [predictedPlayers, setPredictedPlayers] = useState(initialPlayers);
  // const [serverSequence, setServerSequence] = useState(0);
  // const pendingInputs = useRef<
  //   Array<{ id: number; input: string; timestamp: number }>
  // >([]);

  // // Optimistic movement
  // const handleOptimisticMove = (direction: string) => {
  //   if (!isMultiplayer) return;

  //   const inputId = Date.now();
  //   const currentPlayer = predictedPlayers.find(
  //     (p) => p.id === currentPlayerId
  //   );

  //   if (currentPlayer) {
  //     // Apply movement immediately
  //     const newPlayer = { ...currentPlayer };
  //     applyMovement(newPlayer, direction);

  //     setPredictedPlayers((prev) =>
  //       prev.map((p) => (p.id === currentPlayerId ? newPlayer : p))
  //     );

  //     // Store input for server reconciliation
  //     pendingInputs.current.push({
  //       id: inputId,
  //       input: direction,
  //       timestamp: Date.now(),
  //     });

  //     // Emit optimistic move to server
  //     socket.emit("playerInput", {
  //       roomCode,
  //       playerId: currentPlayerId,
  //       input: direction,
  //       inputId,
  //       timestamp: Date.now(),
  //     });
  //   }
  // };

  // // Server reconciliation
  // socket.on(
  //   "gameState",
  //   (data: {
  //     players: Player[];
  //     fruits: Fruit[];
  //     sequence: number;
  //     acknowledgedInputs: number[];
  //   }) => {
  //     setServerSequence(data.sequence);

  //     // Remove acknowledged inputs
  //     pendingInputs.current = pendingInputs.current.filter(
  //       (input) => !data.acknowledgedInputs.includes(input.id)
  //     );

  //     // Apply server state
  //     setPlayers(data.players);
  //     setFruits(data.fruits);

  //     // Re-apply pending inputs
  //     let predictedState = [...data.players];
  //     const currentPlayer = predictedState.find(
  //       (p) => p.id === currentPlayerId
  //     );
  //     if (currentPlayer) {
  //       pendingInputs.current.forEach((input) => {
  //         applyMovement(currentPlayer, input.input);
  //       });
  //     }
  //     setPredictedPlayers(predictedState);
  //   }
  // );

  // Handle collision logic - update with resetPlayer function
  const handleCollision = (player: Player) => {
    if (!canMove(player)) return;
    // resetPlayer(player);
  };

  /* example for resetPlayer function
  // Reset player state after collision or death
  const resetPlayer = (player: Player) => {
    const startPosition = [
      { x: 8, y: 8 },
      { x: 40, y: 8 },
      { x: 8, y: 22 },
      { x: 40, y: 22 },
    ];

    const playerIndex = players.findIndex((p) => p.id === player.id);
    const startPos = startPosition[playerIndex % startPosition.length];

    player.posX = startPos.x;
    player.posY = startPos.y;
    player.direction = playerIndex % 2 === 0 ? "right" : "left";
    player.length = 3;
    player.snakeBody = [
      { x: startPos.x, y: startPos.y },
      { x: startPos.x - (playerIndex % 2 === 0 ? 1 : -1), y: startPos.y },
      { x: startPos.x - (playerIndex % 2 === 0 ? 2 : -2), y: startPos.y },
    ];

    player.isAlive = true;
    player.score = Math.max(0, player.score - 5);

    // Emit reset event for multiplayer
    if (isMultiplayer && socket) {
      socket.emit("playerReset", {
        roomCode,
        playerId: player.id,
        newPosition: { x: player.posX, y: player.posY },
        newScore: player.score,
        newSnakeBody: player.snakeBody,
      });
    }
  };
  */

  // Game loop
  const { togglePause } = useGameLoop({
    players,
    move,
  });

  // Keyboard controls
  useKeyboardControls({
    currentPlayerId,
    players: playersRef.current,
    onTogglePause: togglePause,
  });

  // Update DOM when fruits change
  useEffect(() => {
    for (
      let i = 0;
      i < responsiveSize.actualGridWidth * responsiveSize.actualGridHeight;
      i++
    ) {
      updateCellDOM(i);
    }
  }, [
    fruits,
    responsiveSize.actualGridWidth,
    responsiveSize.actualGridHeight,
    updateCellDOM,
  ]);

  // Initialize all snakes
  useEffect(() => {
    players.forEach((player: Player) => {
      if (player.isAlive) {
        // Initialize snake body
        player.snakeBody.forEach((segment, index) => {
          const type = index === 0 ? "head" : "body";
          addCellAt(segment.x, segment.y, type, player);
        });

        // Set default speed if not set
        if (!player.speed) {
          player.speed = environment.gameMode === "hard" ? 100 : 150;
        }
      }
    });

    // Initial render
    const changedIndices = tracker.getChangedIndices();
    changedIndices.forEach((index: number) => updateCellDOM(index));
  }, [addCellAt, updateCellDOM, environment.gameMode, players, tracker]);

  // Connection status indicator
  const renderConnectionStatus = () => {
    if (!isMultiplayer) return null;

    return (
      <div className={`connection-status ${connectionStatus}`}>
        {connectionStatus === "connecting" && "🔄 Connecting..."}
        {connectionStatus === "connected" && "🟢 Connected"}
        {connectionStatus === "disconnected" && "🔴 Disconnected"}
      </div>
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
    <div className="game-container">
      <Overlay
        currentPlayerId={currentPlayerId}
        scores={players.map((player) => ({
          id: player.id,
          score: player.score,
        }))}
      />
      <div className="game-info">
        {isMultiplayer && renderConnectionStatus()}
        {networkError && <div className="network-error">{networkError}</div>}
        <div className="players-status">
          {players.map((player) => (
            <div
              key={player.id}
              className={`player-status ${
                player.id === currentPlayerId ? "current" : ""
              } ${!player.isAlive ? "eliminated" : ""}`}
            >
              <strong>
                {player.name} {player.id === currentPlayerId ? "(You)" : ""}
              </strong>
              <br />
              Score: {player.score} | Length: {player.length}
            </div>
          ))}
        </div>
        <p>
          Game Mode: {environment.gameMode} | Fruits: {fruits.length}/
          {environment.maxFruits} | Controls: Arrow Keys/WASD to move, Space to
          pause
        </p>
      </div>

      <div style={gridStyle}>
        {Array.from({
          length:
            responsiveSize.actualGridWidth * responsiveSize.actualGridHeight,
        }).map((_, index) => (
          <div
            key={index}
            ref={(el) => {
              if (el) cellsRef.current[index] = el;
            }}
            style={cellStyle}
          />
        ))}
      </div>
    </div>
  );
};

export default Game;
