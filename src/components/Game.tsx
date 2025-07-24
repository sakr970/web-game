import React, { useRef, useEffect, useMemo } from "react";
import type { GameGrid, GameState, Player } from "../types";
import CellTracker from "../utils/CellTracker";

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
  players,
  environment,
}) => {
  // DOM refs
  const gridRef = useRef<HTMLDivElement>(null);
  const cellsRef = useRef<HTMLDivElement[]>([]);
  const trackerRef = useRef(new CellTracker(gridWidth * gridHeight));

  // Game state management
  const {
    fruits,
    setFruits,
    playersRef,
    isGameActiveRef,
    frameRef,
    lastTimeRef,
    moveCounterRef,
    currentPlayerId,
  } = useGameState(players);

  // Responsive grid sizing
  const responsiveSize = useResponsiveGrid(gridWidth, gridHeight, cellSize);

  // Calculate occupied cells for fruit spawning
  const occupiedCells = useMemo(() => {
    const occupied = new Set<string>();

    // Add all snake body segments
    players.forEach((player) => {
      if (player.isAlive && player.snakeBody) {
        player.snakeBody.forEach((segment) => {
          occupied.add(`${segment.x},${segment.y}`);
        });
      } else {
        occupied.add(`${player.posX},${player.posY}`);
      }
    });

    // Add existing fruit positions to prevent spawning fruits on top of each other
    fruits.forEach((fruit) => {
      occupied.add(`${fruit.x},${fruit.y}`);
    });

    // Add obstacles if hard mode
    if (environment.gameMode === "hard" && environment.obstacles) {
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
  const { updateCellDOM, addCellAt } = useGameRenderer(
    responsiveSize,
    fruits,
    trackerRef,
    cellsRef
  );

  // Snake movement logic
  const { canMove, movePlayer } = useSnakeMovement(responsiveSize, playersRef);

  // Complete move function
  const move = (player: Player) => {
    if (!canMove(player)) {
      isGameActiveRef.current = false;
      return;
    }

    movePlayer(player, checkFruitCollision, trackerRef, addCellAt);

    // Update only changed cells in the DOM
    const changedIndices = trackerRef.current.getChangedIndices();
    changedIndices.forEach((index) => updateCellDOM(index));
  };

  // Game loop
  useGameLoop({
    isGameActiveRef,
    playersRef,
    lastTimeRef,
    moveCounterRef,
    frameRef,
    move,
  });

  // Keyboard controls
  useKeyboardControls({
    currentPlayerId,
    playersRef,
    isGameActiveRef,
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
  }, [addCellAt, updateCellDOM, environment.gameMode, playersRef]);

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
      <div className="game-info">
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
          />
        ))}
      </div>
    </div>
  );
};

export default Game;
