import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
  useMemo,
} from "react";
import type {
  GameGrid,
  GameState,
  Player,
  PlayerCell,
  Fruit,
} from "../types.ts";
import CellTracker from "../utils/CellTracker.tsx";
import { getRandomEmptyCell } from "../utils/gridUtils.ts";

const Game: React.FC<GameGrid & GameState> = ({
  cellSize,
  gridWidth,
  gridHeight,
  players,
  environment,
}) => {
  const gridRef = useRef<HTMLDivElement>(null);
  const cellsRef = useRef<HTMLDivElement[]>([]);
  const trackerRef = useRef(new CellTracker(gridWidth * gridHeight));
  const frameRef = useRef<number>(0);
  const lastTimeRef = useRef<number>(0);
  const isGameActiveRef = useRef(true);
  const playersRef = useRef(players);
  const moveCounterRef = useRef(0);

  // Fruit system state
  const [fruits, setFruits] = useState<Fruit[]>([]);

  // Responsive grid sizing
  const [responsiveSize, setResponsiveSize] = useState({
    cellSize: cellSize,
    actualGridWidth: gridWidth,
    actualGridHeight: gridHeight,
  });

  // Current player (the one controlling from this client)
  const currentPlayerId =
    localStorage.getItem("currentPlayerId") || players[0]?.id;

  // Calculate responsive grid size based on viewport
  useEffect(() => {
    const calculateResponsiveSize = () => {
      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;

      // Reserve space for UI elements (header, padding, etc.)
      const availableWidth = viewportWidth * 0.95;
      const availableHeight = viewportHeight * 0.8; // Leave space for game info

      // Calculate optimal cell size that fits both dimensions
      const maxCellWidth = Math.floor(availableWidth / gridWidth);
      const maxCellHeight = Math.floor(availableHeight / gridHeight);
      const optimalCellSize = Math.min(maxCellWidth, maxCellHeight, 20); // Max 20px

      setResponsiveSize({
        cellSize: Math.max(optimalCellSize, 8), // Min 8px
        actualGridWidth: gridWidth,
        actualGridHeight: gridHeight,
      });
    };

    calculateResponsiveSize();
    window.addEventListener("resize", calculateResponsiveSize);

    return () => window.removeEventListener("resize", calculateResponsiveSize);
  }, [gridWidth, gridHeight]);

  // Calculate occupied cells for fruit spawning
  const occupiedCells = useMemo(() => {
    const occupied = new Set<string>();
    players.forEach((player) => {
      if (player.isAlive && player.snakeBody) {
        player.snakeBody.forEach((segment) => {
          occupied.add(`${segment.x},${segment.y}`);
        });
      } else {
        occupied.add(`${player.posX},${player.posY}`);
      }
    });
    // Add obstacles if hard mode
    if (environment.gameMode === "hard" && environment.obstacles) {
      environment.obstacles.forEach((obstacle) => {
        occupied.add(`${obstacle.x},${obstacle.y}`);
      });
    }
    return occupied;
  }, [players, environment]);

  // Update players ref when props change
  useEffect(() => {
    playersRef.current = players;
  }, [players]);

  const coordinateToIndex = useCallback(
    (x: number, y: number): number => {
      return y * responsiveSize.actualGridWidth + x;
    },
    [responsiveSize.actualGridWidth]
  );

  // Fruit management functions
  const spawnFruit = useCallback(() => {
    if (fruits.length >= environment.maxFruits) return;

    const cell = getRandomEmptyCell(gridWidth, gridHeight, occupiedCells);
    if (cell) {
      const fruitType = Math.random() < 0.1 ? "bonus" : "normal";
      const newFruit: Fruit = {
        id: `fruit_${Date.now()}_${Math.random().toString(36).slice(2)}`,
        x: cell.x,
        y: cell.y,
        type: fruitType,
        points: fruitType === "bonus" ? 3 : 1,
        spawnTime: Date.now(),
      };
      setFruits((prev) => [...prev, newFruit]);
    }
  }, [
    fruits.length,
    environment.maxFruits,
    gridWidth,
    gridHeight,
    occupiedCells,
  ]);

  const checkFruitCollision = useCallback(
    (x: number, y: number) => {
      const fruit = fruits.find((f) => f.x === x && f.y === y);
      if (fruit) {
        setFruits((prev) => prev.filter((f) => f.id !== fruit.id));
        // Spawn replacement fruit
        setTimeout(() => spawnFruit(), 500);
        return fruit;
      }
      return null;
    },
    [fruits, spawnFruit]
  );

  // Initialize fruits
  useEffect(() => {
    if (fruits.length < environment.minFruits) {
      for (let i = 0; i < environment.minFruits; i++) {
        setTimeout(() => spawnFruit(), i * 200);
      }
    }
  }, [fruits.length, environment.minFruits, spawnFruit]);

  // React re-rendering:
  // <div style={{backgroundColor: cell?.color || '#000'}} />

  // Direct manipulation (current):
  // domCell.style.backgroundColor = cell ? cell.color : '#000';

  // React Way: Virtual DOM diffing → reconciliation → DOM update
  // Direct Way: Immediate DOM style change
  const updateCellDOM = useCallback(
    (index: number) => {
      const cell = trackerRef.current.getCell(index);
      const domCell = cellsRef.current[index];

      if (domCell) {
        // Check if there's a fruit at this position
        const x = index % responsiveSize.actualGridWidth;
        const y = Math.floor(index / responsiveSize.actualGridWidth);
        const fruit = fruits.find((f) => f.x === x && f.y === y);

        if (fruit) {
          domCell.style.backgroundColor =
            fruit.type === "bonus" ? "#FFD700" : "#FF4444";
          domCell.style.borderRadius = "50%";
        } else if (cell) {
          domCell.style.backgroundColor = cell.color;
          domCell.style.borderRadius = cell.type === "head" ? "50%" : "2px";
        } else {
          domCell.style.backgroundColor = "#000";
          domCell.style.borderRadius = "0px";
        }
      }
    },
    [responsiveSize.actualGridWidth, fruits]
  );

  // Update DOM when fruits change
  useEffect(() => {
    // Re-render all cells to show/hide fruits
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

  const addCellAt = useCallback(
    (
      x: number,
      y: number,
      type: "head" | "body" | "nothing",
      player: Player
    ) => {
      if (type === "nothing") return;

      const index = coordinateToIndex(x, y);
      const cell: PlayerCell = {
        player: player.name,
        lifetime: 9999, // High value since we manage snake body manually
        index,
        type,
        color: type === "head" ? player.colorHead : player.colorBody,
      };

      trackerRef.current.setCell(index, cell);
    },
    [coordinateToIndex]
  );

  const canMove = useCallback(
    (player: Player): boolean => {
      const nextX =
        player.posX +
        (player.direction === "left"
          ? -1
          : player.direction === "right"
          ? 1
          : 0);
      const nextY =
        player.posY +
        (player.direction === "up" ? -1 : player.direction === "down" ? 1 : 0);

      // Check boundaries
      if (
        nextX < 0 ||
        nextX >= responsiveSize.actualGridWidth ||
        nextY < 0 ||
        nextY >= responsiveSize.actualGridHeight
      ) {
        return false;
      }

      // Check self-collision by checking against actual snake body
      const wouldCollideWithSelf = player.snakeBody.some(
        (segment) => segment.x === nextX && segment.y === nextY
      );
      if (wouldCollideWithSelf) {
        return false;
      }

      // Check collision with other players
      for (const otherPlayer of playersRef.current) {
        if (otherPlayer.id !== player.id && otherPlayer.isAlive) {
          const collisionWithOther = otherPlayer.snakeBody.some(
            (segment) => segment.x === nextX && segment.y === nextY
          );
          if (collisionWithOther) {
            return false;
          }
        }
      }

      return true;
    },
    [responsiveSize.actualGridWidth, responsiveSize.actualGridHeight]
  );

  const move = useCallback(
    (player: Player) => {
      if (!canMove(player)) {
        isGameActiveRef.current = false;
        return;
      }

      // Move player head to new position
      switch (player.direction) {
        case "left":
          player.posX -= 1;
          break;
        case "right":
          player.posX += 1;
          break;
        case "up":
          player.posY -= 1;
          break;
        case "down":
          player.posY += 1;
          break;
      }

      // Check fruit collision and grow snake if fruit eaten
      const eatenFruit = checkFruitCollision(player.posX, player.posY);
      if (eatenFruit) {
        player.score += eatenFruit.points;
        player.length += 1;
      }

      // Update snake body array: add new head position
      player.snakeBody.unshift({ x: player.posX, y: player.posY });

      // Remove tail if snake didn't grow (no fruit eaten)
      let removedTail = null;
      if (!eatenFruit && player.snakeBody.length > player.length) {
        removedTail = player.snakeBody.pop();
      }

      // Clear the old tail position from the grid if it was removed
      if (removedTail) {
        const tailIndex = coordinateToIndex(removedTail.x, removedTail.y);
        trackerRef.current.setCell(tailIndex, null);
      }

      // Re-render the entire snake body to ensure no loose parts
      player.snakeBody.forEach((segment, index) => {
        const type = index === 0 ? "head" : "body";
        addCellAt(segment.x, segment.y, type, player);
      });

      // Update only changed cells in the DOM
      const changedIndices = trackerRef.current.getChangedIndices();
      changedIndices.forEach((index) => updateCellDOM(index));
    },
    [canMove, addCellAt, updateCellDOM, checkFruitCollision, coordinateToIndex]
  );

  // Initialize all snakes
  useEffect(() => {
    playersRef.current.forEach((player) => {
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
    const changedIndices = trackerRef.current.getChangedIndices();
    changedIndices.forEach((index) => updateCellDOM(index));
  }, [addCellAt, updateCellDOM, environment.gameMode]);

  // Optimized game loop
  const gameLoop = useCallback(
    (timestamp: number) => {
      if (!isGameActiveRef.current) return;

      const deltaTime = timestamp - lastTimeRef.current;
      moveCounterRef.current += deltaTime;

      // Move all players based on their individual speeds
      playersRef.current.forEach((player) => {
        if (player.isAlive) {
          const playerSpeed = player.speed || 150; // Default speed

          // Each player has their own movement timing
          if (moveCounterRef.current >= playerSpeed) {
            move(player);
          }
        }
      });

      // Reset counter after moving
      if (moveCounterRef.current >= 150) {
        // Use minimum speed as base
        moveCounterRef.current = 0;
      }

      lastTimeRef.current = timestamp;
      frameRef.current = requestAnimationFrame(gameLoop);
    },
    [move]
  );

  // Start game loop
  useEffect(() => {
    lastTimeRef.current = performance.now();
    frameRef.current = requestAnimationFrame(gameLoop);

    return () => {
      if (frameRef.current) {
        cancelAnimationFrame(frameRef.current);
      }
    };
  }, [gameLoop]);

  // Keyboard controls
  useEffect(() => {
    const handleKeyPress = (event: KeyboardEvent) => {
      // Find current player
      const currentPlayer = playersRef.current.find(
        (p) => p.id === currentPlayerId
      );
      if (!currentPlayer) return;

      const prevDirection = currentPlayer.direction;

      if (
        [
          "ArrowUp",
          "ArrowDown",
          "ArrowLeft",
          "ArrowRight",
          " ",
          "w",
          "a",
          "s",
          "d",
        ].includes(event.key.toLowerCase())
      ) {
        event.preventDefault();
      }

      switch (event.key.toLowerCase()) {
        case "arrowup":
        case "w":
          if (prevDirection !== "down") currentPlayer.direction = "up";
          break;
        case "arrowdown":
        case "s":
          if (prevDirection !== "up") currentPlayer.direction = "down";
          break;
        case "arrowleft":
        case "a":
          if (prevDirection !== "right") currentPlayer.direction = "left";
          break;
        case "arrowright":
        case "d":
          if (prevDirection !== "left") currentPlayer.direction = "right";
          break;
        case " ":
          isGameActiveRef.current = !isGameActiveRef.current;
          if (isGameActiveRef.current) {
            lastTimeRef.current = performance.now();
            frameRef.current = requestAnimationFrame(gameLoop);
          }
          break;
        case "escape":
          isGameActiveRef.current = false;
          break;
      }
    };
    document.addEventListener("keydown", handleKeyPress);
    return () => document.removeEventListener("keydown", handleKeyPress);
  }, [gameLoop, currentPlayerId]);

  const gridStyle: React.CSSProperties = {
    display: "grid",
    gridTemplateColumns: `repeat(${gridWidth}, ${responsiveSize.cellSize}px)`,
    gridTemplateRows: `repeat(${gridHeight}, ${responsiveSize.cellSize}px)`,
    gap: "0px", // Remove grid lines
    backgroundColor: "#111", // Dark background
    border: "2px solid #333",
    borderRadius: "8px",
    overflow: "hidden",
  };

  const cellStyle: React.CSSProperties = {
    width: `${responsiveSize.cellSize}px`,
    height: `${responsiveSize.cellSize}px`,
    backgroundColor: "#000",
    border: "none", // Remove cell borders for clean look
  };

  //   // Get current player for display
  //   const currentPlayer =
  //     players.find((p) => p.id === currentPlayerId) || players[0];

  return (
    <div className="game-container">
      <div
        className="game-info"
        style={{ marginBottom: "10px", color: "#fff" }}
      >
        {/* Players status */}
        <div
          className="players-status"
          style={{ display: "flex", gap: "1rem", marginBottom: "0.5rem" }}
        >
          {players.map((player) => (
            <div
              key={player.id}
              style={{
                padding: "0.5rem",
                backgroundColor:
                  player.id === currentPlayerId
                    ? "rgba(255,255,255,0.2)"
                    : "rgba(255,255,255,0.1)",
                borderRadius: "4px",
                border:
                  player.id === currentPlayerId
                    ? "2px solid #4CAF50"
                    : "1px solid transparent",
              }}
            >
              <div style={{ color: player.colorHead, fontWeight: "bold" }}>
                {player.name} {player.id === currentPlayerId && "(You)"}
              </div>
              <div style={{ fontSize: "0.8rem" }}>
                Score: {player.score} | Length: {player.length}
                {!player.isAlive && (
                  <span style={{ color: "#ff4444" }}> - ELIMINATED</span>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Game info */}
        <div style={{ fontSize: "0.9rem", opacity: 0.8 }}>
          <span>Game Mode: {environment.gameMode} | </span>
          <span>
            Fruits: {fruits.length}/{environment.maxFruits} |{" "}
          </span>
          <span>Controls: Arrow Keys/WASD to move, Space to pause</span>
        </div>
      </div>
      <div ref={gridRef} style={gridStyle}>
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
            className="cell"
          />
        ))}
      </div>
    </div>
  );
};

export default Game;
