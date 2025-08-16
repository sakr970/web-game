import React, { useCallback, useEffect, useRef, useState, useMemo } from "react";
import type { Fruit, GameGrid, GameState, Player, Direction, Obstacles } from "../types";
import GameOverOverlay from "./GameOverOverlay";
import Overlay from "./Overlay";
import "../styles/GameOverOverlay.css";
import "../styles/Game.css";

// Import hooks
import { useResponsiveGrid } from "../hooks/useResponsiveGrid";
import { useGameRenderer } from "../hooks/useGameRenderer";
import { useMultiplayer } from "../hooks/useMultiplayer";
import { useInterpolation } from "../hooks/useInterpolation";
import { useGameLoop } from "../hooks/useGameLoop";
import { useSnakeMovement } from "../hooks/useSnakeMovement";

interface GameProps extends GameGrid, GameState {
  roomCode?: string;
  isMultiplayer?: boolean;
  onReturnToLobby?: () => void;
  onQuit?: () => void;
  inputLocked?: boolean;
}

const Game: React.FC<GameProps> = ({
                                     cellSize,
                                     gridWidth,
                                     gridHeight,
                                     players: initialPlayers,
                                     fruits: initialFruits,
                                     environment,
                                     roomCode,
                                     isMultiplayer = false,
                                     onReturnToLobby,
                                     onQuit,
                                     gameEndTime,
                                     inputLocked = false,
                                   }) => {
  // Game state
  const [players, setPlayers] = useState(initialPlayers);
  const [fruits, setFruits] = useState(initialFruits);
  const [obstacles, setObstacles] = useState<Obstacles[]>(environment.obstacles || []);
  const [timeLeft, setTimeLeft] = useState<number | null>(typeof gameEndTime === "number" ? gameEndTime - Date.now() : null);
  const [gameEnded, setGameEnded] = useState(false);
  const [winner, setWinner] = useState<string | null>(null);
  const [isPaused, setIsPaused] = useState(false);

  // Refs for real-time updates
  const playersRef = useRef(players);
  const localPlayerRef = useRef<Player | null>(null);
  const currentDirection = useRef<string>("right");
  const lastRenderTime = useRef(0);

  // Current player ID
  const currentPlayerId = useMemo(() => {
    const storedId = localStorage.getItem("currentPlayerId");
    return storedId || players[0]?.id || "";
  }, [players]);

  // Initialize interpolation hook (only for multiplayer)
  const {
    addState,
    getAllInterpolatedStates,
    updateRenderTime,
    smoothPosition,
  } = useInterpolation({
    interpolationDelay: 100,
    bufferSize: 20,
  });

  // Update refs
  useEffect(() => {
    playersRef.current = players;
    localPlayerRef.current = players.find(p => p.id === currentPlayerId) || null;
  }, [players, currentPlayerId]);

  // Responsive grid sizing
  const responsiveSize = useResponsiveGrid(gridWidth, gridHeight, cellSize);

  // DOM rendering with performance optimizations
  const { addCellAt, tracker, registerCell, batchUpdateCells, getFruitAt } = useGameRenderer(
      responsiveSize,
      fruits
  );

  // Initialize cellsRef
  const cellsRef = useRef<HTMLDivElement[]>([]);

  // ============================================
  // Multiplayer handling
  // ============================================

  const handleGameStateUpdate = useCallback((state: {
    players: Player[];
    fruits?: Fruit[];
    obstacles?: Obstacles[];
    timestamp?: number;
  }) => {
    console.log("Game handleGameStateUpdate called:", { 
      playersCount: state.players.length, 
      fruitsCount: state.fruits?.length || 0,
      isMultiplayer 
    });
    const timestamp = state.timestamp || Date.now();

    // Only add to interpolation buffer in multiplayer for other players
    if (isMultiplayer) {
      state.players.forEach((player: Player) => {
        if (player.id !== currentPlayerId) {
          addState(player, timestamp);
        }
      });
    }

    // Update players state
    setPlayers(state.players);

    // Update fruits if changed
    if (state.fruits) {
      setFruits(state.fruits);
    }

    // Update obstacles if changed
    if (state.obstacles) {
      setObstacles(state.obstacles);
    }
  }, [currentPlayerId, addState, isMultiplayer]);

  const handleFruitSpawned = useCallback((fruit: Fruit) => {
    setFruits(prev => [...prev, fruit]);
  }, []);

  const handleFruitEaten = useCallback((data: {
    fruitId: string;
    playerId: string;
    newScore: number;
  }) => {
    // Brief eating animation effect
    const fruit = fruits.find(f => f.id === data.fruitId);
    if (fruit) {
      const cellIndex = Math.round(fruit.position.y) * gridWidth + Math.round(fruit.position.x);
      const cell = cellsRef.current[cellIndex];
      if (cell) {
        cell.classList.add('eating-effect');
        setTimeout(() => {
          cell.classList.remove('eating-effect');
        }, 150);
      }
    }

    // Remove fruit
    setFruits(prev => prev.filter(f => f.id !== data.fruitId));

    // Update player score
    setPlayers(prev => prev.map(p =>
        p.id === data.playerId
            ? { ...p, score: data.newScore }
            : p
    ));
  }, [fruits, gridWidth]);

  const handlePlayerDied = useCallback((data: {
    playerId: string;
  }) => {
    setPlayers(prev => prev.map(p =>
        p.id === data.playerId
            ? { ...p, isAlive: false }
            : p
    ));
  }, []);

  const handleGameEnded = useCallback((data: {
    winner: string | null;
    finalPlayers?: Player[];
  }) => {
    // Update players with final states first
    if (data.finalPlayers) {
      setPlayers(data.finalPlayers);
    }
    
    // Small delay to ensure state update processes before showing game over screen
    setTimeout(() => {
      setGameEnded(true);
      setWinner(data.winner);
    }, 100);
  }, []);

    // Handle player respawn
    const handlePlayerRespawned = useCallback((data: {
      playerId: string;
      position: { x: number; y: number };
    }) => {
      setPlayers(prev => prev.map(p =>
          p.id === data.playerId
              ? { ...p, isAlive: true, position: data.position }
              : p
      ));
    }, []);

  // Multiplayer hook
  const {
    sendInput,
  } = useMultiplayer({
    roomCode: roomCode || "",
    currentPlayerId: currentPlayerId || "",
    onGameStateUpdate: handleGameStateUpdate,
    onFruitSpawned: handleFruitSpawned,
    onFruitEaten: handleFruitEaten,
    onPlayerDied: handlePlayerDied,
    onGameEnded: handleGameEnded,
    onPlayerRespawned: handlePlayerRespawned
  });
    
    useEffect(() => {
        if (!gameEndTime) return;
        const interval = setInterval(() => {
            const timeLeft = gameEndTime - Date.now();
            setTimeLeft(timeLeft > 0 ? timeLeft : 0);
        }, 1000);

        return () => clearInterval(interval);
    }, [gameEndTime]);

  // ============================================
  // Initialize fruits for single player
  // ============================================

  useEffect(() => {
    if (!isMultiplayer && fruits.length === 0) {
      // Spawn initial fruits
      const initialFruits: Fruit[] = [];
      const fruitCount = environment.minFruits || 4;

      for (let i = 0; i < fruitCount; i++) {
        initialFruits.push({
          id: `fruit-${Date.now()}-${i}`,
          position: {
            x: Math.floor(Math.random() * gridWidth),
            y: Math.floor(Math.random() * gridHeight),
          },
          type: Math.random() > 0.8 ? "bonus" : "normal",
          points: Math.random() > 0.8 ? 50 : 10,
          spawnTime: Date.now(),
        });
      }

      setFruits(initialFruits);
    }
  }, [isMultiplayer, fruits.length, gridWidth, gridHeight, environment.minFruits]);

  // ============================================
  // Movement and collision detection
  // ============================================

  const { movePlayer, canMove } = useSnakeMovement(responsiveSize, players);

  // Use optimized O(1) fruit lookup
  const checkFruitCollision = useCallback(
      (x: number, y: number): Fruit | null => {
        return getFruitAt(x, y);
      },
      [getFruitAt]
  );

  const handleMove = useCallback(
      (player: Player) => {
        if (!canMove(player)) {
          // Player died
          if (isMultiplayer) {
            // Server will handle death
            return;
          } else {
            // Single player - handle locally
            setPlayers(prev => prev.map(p =>
                p.id === player.id ? { ...p, isAlive: false } : p
            ));
            return;
          }
        }

        // Track eaten fruit
        let eatenFruitId: string | null = null;

        // Create a modified checkFruitCollision that tracks which fruit was eaten
        const checkAndTrackFruit = (x: number, y: number): Fruit | null => {
          const fruit = checkFruitCollision(x, y);
          if (fruit) {
            eatenFruitId = fruit.id;
          }
          return fruit;
        };

        // Move the player (this updates player in place and handles scoring)
        movePlayer(player, checkAndTrackFruit, tracker, addCellAt);

        // Handle fruit spawning in single player
        if (eatenFruitId && !isMultiplayer) {
          // Remove eaten fruit
          setFruits(prev => prev.filter(f => f.id !== eatenFruitId));

          // Spawn new fruit at random position
          const newFruit: Fruit = {
            id: `fruit-${Date.now()}-${Math.random()}`,
            position: {
              x: Math.floor(Math.random() * gridWidth),
              y: Math.floor(Math.random() * gridHeight),
            },
            type: Math.random() > 0.8 ? "bonus" : "normal",
            points: Math.random() > 0.8 ? 50 : 10,
            spawnTime: Date.now(),
          };
          setFruits(prev => [...prev, newFruit]);
        }

        // Update player state with the modified player
        setPlayers(prev => prev.map(p =>
            p.id === player.id ? { ...player } : p
        ));
      },
      [canMove, movePlayer, checkFruitCollision, tracker, addCellAt, isMultiplayer, gridWidth, gridHeight]
  );

  // ============================================
  // Game controls
  // ============================================

  const handleDirectionChange = useCallback(
      (newDirection: string) => {
        if (inputLocked) return; // Ignore input if locked
        const player = localPlayerRef.current;
        if (!player || !player.isAlive || gameEnded || isPaused) return;

        // Prevent reverse direction
        const opposites: { [key: string]: string } = {
          up: "down",
          down: "up",
          left: "right",
          right: "left",
        };

        if (opposites[newDirection] === currentDirection.current) return;

        currentDirection.current = newDirection;

        if (isMultiplayer) {
          // Send input to server (prediction is handled internally by useMultiplayer)
          sendInput(newDirection as Direction);
        } else {
          // Update local player direction
          setPlayers(prev => prev.map(p =>
              p.id === currentPlayerId
                  ? { ...p, direction: newDirection as Direction }
                  : p
          ));
        }
      },
      [isMultiplayer, sendInput, currentPlayerId, gameEnded, isPaused, inputLocked]
  );

  // Keyboard controls
  useEffect(() => {
    const handleKeyPress = (event: KeyboardEvent) => {
      switch (event.key) {
        case 'ArrowLeft':
        case 'a':
          handleDirectionChange('left');
          break;
        case 'ArrowRight':
        case 'd':
          handleDirectionChange('right');
          break;
        case 'ArrowUp':
        case 'w':
          handleDirectionChange('up');
          break;
        case 'ArrowDown':
        case 's':
          handleDirectionChange('down');
          break;
      }
    };

    window.addEventListener('keydown', handleKeyPress);
    return () => window.removeEventListener('keydown', handleKeyPress);
  }, [handleDirectionChange]);

  // ============================================
  // Optimized game loop
  // ============================================

  const { pauseGame, resumeGame } = useGameLoop({
    players: isMultiplayer ? [] : players, // Disable local game loop in multiplayer
    move: handleMove,
    currentPlayerId: isMultiplayer ? currentPlayerId : undefined,
    isMultiplayer,
  });

  // Custom pause handlers that work for both single and multiplayer
  const handlePause = useCallback(() => {
    setIsPaused(true);
    if (!isMultiplayer) {
      pauseGame(); // Only pause local game loop in single player
    }
  }, [isMultiplayer, pauseGame]);

  const handleResume = useCallback(() => {
    setIsPaused(false);
    if (!isMultiplayer) {
      resumeGame(); // Only resume local game loop in single player
    }
  }, [isMultiplayer, resumeGame]);

  // ============================================
  // Interpolation render loop (multiplayer only)
  // ============================================

  useEffect(() => {
    if (!isMultiplayer || gameEnded || isPaused) return;

    let animationId: number;
    const interpolationLoop = (timestamp: number) => {
      // Throttle to ~30 FPS for interpolation
      if (timestamp - lastRenderTime.current < 33.33) {
        animationId = requestAnimationFrame(interpolationLoop);
        return;
      }
      lastRenderTime.current = timestamp;

      // Update render time
      const deltaTime = updateRenderTime();

      // Get interpolated states for remote players only
      const interpolatedStates = getAllInterpolatedStates(playersRef.current, currentPlayerId);

      // Update only remote players with interpolated positions
      const updatedPlayers = playersRef.current.map(player => {
        if (player.id === currentPlayerId) {
          // Local player - no interpolation
          return player;
        }

        // Find interpolated state for this player
        const interpolated = interpolatedStates.find(p => p.id === player.id);
        if (interpolated && interpolated.snakeBody.length > 0) {
          // Apply smooth interpolation to head position only
          const smoothedHead = smoothPosition(
              player.snakeBody[0],
              interpolated.snakeBody[0],
              deltaTime / 1000,
              5 // Reduced smoothing factor for less lag
          );

          return {
            ...interpolated,
            snakeBody: [smoothedHead, ...interpolated.snakeBody.slice(1)],
            posX: Math.round(smoothedHead.x),
            posY: Math.round(smoothedHead.y),
          };
        }

        return player;
      });

      // More precise change detection - only check integer positions
      const hasChanges = updatedPlayers.some((player, index) => {
        const currentPlayer = playersRef.current[index];
        if (!currentPlayer || !player.snakeBody[0] || !currentPlayer.snakeBody[0]) return true;
        
        return (
          Math.round(player.snakeBody[0].x) !== Math.round(currentPlayer.snakeBody[0].x) ||
          Math.round(player.snakeBody[0].y) !== Math.round(currentPlayer.snakeBody[0].y) ||
          player.snakeBody.length !== currentPlayer.snakeBody.length ||
          player.isAlive !== currentPlayer.isAlive
        );
      });
      
      if (hasChanges) {
        setPlayers(updatedPlayers);
      }

      animationId = requestAnimationFrame(interpolationLoop);
    };

    animationId = requestAnimationFrame(interpolationLoop);

    return () => {
      cancelAnimationFrame(animationId);
    };
  }, [isMultiplayer, gameEnded, isPaused, updateRenderTime, getAllInterpolatedStates, currentPlayerId, smoothPosition]);

  // ============================================
  // Check for game over
  // ============================================

  useEffect(() => {
    const alivePlayers = players.filter(p => p.isAlive);

    if (!gameEnded && alivePlayers.length <= 1 && !isMultiplayer && players.length > 0) {
      setGameEnded(true);
      setWinner(alivePlayers[0]?.name || null);
      pauseGame();
    }
  }, [players, gameEnded, isMultiplayer, pauseGame]);

  // ============================================
  // Render cells when state changes (OPTIMIZED)
  // ============================================

  const lastRenderedPlayersRef = useRef<Player[]>([]);

  useEffect(() => {
    console.log("Render effect triggered:", { 
      playersCount: players.length, 
      fruitsCount: fruits.length,
      isMultiplayer,
      firstPlayerAlive: players[0]?.isAlive,
      firstPlayerBodyLength: players[0]?.snakeBody?.length
    });
    if (!cellsRef.current) return;

    // Store current state for next comparison (shallow copy is sufficient)
    lastRenderedPlayersRef.current = players.map(p => ({ ...p, snakeBody: [...p.snakeBody] }));

    // Use differential rendering with CellTracker's dirty tracking
    const totalCells = gridWidth * gridHeight;

    // Clear all cells first
    for (let i = 0; i < totalCells; i++) {
      tracker.setCell(i, null);
    }

    // Render all players
    players.forEach((player) => {
      if (player.isAlive && player.snakeBody) {
        player.snakeBody.forEach((segment, index) => {
          const x = Math.round(segment.x);
          const y = Math.round(segment.y);

          if (x >= 0 && x < gridWidth && y >= 0 && y < gridHeight) {
            const type = index === 0 ? "head" : "body";
            addCellAt(x, y, type, player);
          }
        });
      }
    });


    // Use CellTracker's batch update for optimal performance
    tracker.batchUpdate((dirtyIndices) => {
      batchUpdateCells(dirtyIndices);
    });
  }, [players, gridWidth, gridHeight, tracker, addCellAt, batchUpdateCells]); // Remove fruits from dependencies to prevent excessive re-renders

  // Separate effect for fruit rendering to avoid flickering
  useEffect(() => {
    if (!cellsRef.current) return;
    
    // Mark fruit positions as dirty to ensure they're rendered
    fruits.forEach((fruit) => {
      const x = Math.round(fruit.position.x);
      const y = Math.round(fruit.position.y);
      if (x >= 0 && x < gridWidth && y >= 0 && y < gridHeight) {
        const index = y * gridWidth + x;
        // Force update of this cell to ensure fruit is rendered
        const dirtyIndices = [index];
        batchUpdateCells(dirtyIndices);
      }
    });
  }, [fruits, gridWidth, gridHeight, batchUpdateCells]);

  // ============================================
  // Render
  // ============================================

  // Memoize grid cells to prevent recreation on every render
  const gridCells = useMemo(() => {
    const cells = [];
    const totalCells = gridWidth * gridHeight;

    for (let i = 0; i < totalCells; i++) {
      cells.push(
          <div
              key={i}
              className="game-cell-optimized"
              ref={(el) => {
                if (el) {
                  cellsRef.current[i] = el;
                  // Register cell with tracker
                  registerCell(i, el);
                }
              }}
              style={{
                width: `${responsiveSize.cellSize}px`,
                height: `${responsiveSize.cellSize}px`,
                backgroundColor: "transparent",
              }}
          />
      );
    }
    return cells;
  }, [gridWidth, gridHeight, responsiveSize.cellSize, registerCell]);

  return (
      <div className="game-wrapper">
        <Overlay 
          currentPlayerId={currentPlayerId}
          scores={players.map(p => ({ id: p.id, score: p.score }))}
          onPause={handlePause}
          onResume={handleResume}
          roomCode={roomCode}
          isMultiplayer={isMultiplayer}
        />

        <div className="game-info">
          <div className="game-info-header">
            <h3>
              Snake Battle - {environment.gameMode.toUpperCase()} Mode -{" "}
              {gameEndTime && timeLeft !== null && timeLeft > 0 && (
                <span>
                  Time Left: {Math.floor(timeLeft / 60000)}:
                  {String(Math.floor((timeLeft % 60000) / 1000)).padStart(2, "0")}
                </span>
              )}
            </h3>
          </div>
          <div className="players-status">
            {players.map((player) => {
              const isCurrentPlayer = player.id === currentPlayerId;
              const className = `player-status ${isCurrentPlayer ? "current" : ""} ${!player.isAlive ? "eliminated" : ""}`;

              return (
                <div key={player.id} className={className}>
                  <strong>{player.name}</strong>
                  {isCurrentPlayer && " (You)"}
                  <br />
                  Score: {player.score} | Length: {player.length}
                </div>
              );
            })}
          </div>
        </div>

        <div className="game-container">
          <div
              className={`game-grid performance-mode ${!gameEnded ? "playing" : ""}`}
              style={useMemo(() => ({
                display: "grid",
                gridTemplateColumns: `repeat(${gridWidth}, ${responsiveSize.cellSize}px)`,
                gridTemplateRows: `repeat(${gridHeight}, ${responsiveSize.cellSize}px)`,
                gap: "0px",
                backgroundColor: "#111",
                border: "2px solid #333",
                borderRadius: "8px",
              }), [gridWidth, gridHeight, responsiveSize.cellSize])}
          >
            {obstacles.map((obstacle, index) => (
              <div
                key={`obstacle-${obstacle.x}-${obstacle.y}-${index}`}
                className="game-cell obstacle-cell"
                style={{
                  width: `${responsiveSize.cellSize}px`,
                  height: `${responsiveSize.cellSize}px`,
                  position: "absolute",
                  left: obstacle.x * responsiveSize.cellSize,
                  top: obstacle.y * responsiveSize.cellSize,
                  backgroundColor: "#333",
                  border: "2px solid #ff3333",
                  borderRadius: "4px",
                  zIndex: 2,
                  opacity: 1,
                }}
              />
            ))}
            {gridCells}
          </div>
        </div>

        {gameEnded && (
            <GameOverOverlay
                winner={winner}
                players={players}
                onReturnToLobby={onReturnToLobby}
                onQuit={onQuit}
                currentPlayerId={currentPlayerId}
                isMultiplayer={isMultiplayer}
            />
        )}
      </div>
  );
};

export default React.memo(Game);