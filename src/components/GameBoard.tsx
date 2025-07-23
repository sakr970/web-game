import React, { useEffect, useMemo, useCallback } from "react";
import "../styles/GameBoard.css";
import { useFruits } from "../hooks/useFruits";
import type { Player, GameEnviroment, Fruit } from "../types.ts";
// import type { Socket } from "socket.io-client";

interface GameBoardProps {
  players: Player[];
  environment: GameEnviroment;
  // socket?: Socket;
  onGameStateChange?: (fruits: Fruit[]) => void;
}

export const GameBoard: React.FC<GameBoardProps> = ({
  players,
  environment,
  // socket,
  onGameStateChange,
}) => {
  const { gridWidth, gridHeight, cellSize, gameMode, maxFruits, obstacles } =
    environment;

  // Calculate all occupied cells
  const occupiedCells = useMemo(() => {
    const occupied = new Set<string>();

    // Add player positions
    players.forEach((player) => {
      if (player.isAlive && player.snakeBody) {
        player.snakeBody.forEach((segment) => {
          occupied.add(`${segment.x},${segment.y}`);
        });
      } else {
        occupied.add(`${player.posX},${player.posY}`);
      }
    });

    // Add obstacles
    if (gameMode === "hard") {
      obstacles.forEach((obstacle) => {
        occupied.add(`${obstacle.x},${obstacle.y}`);
      });
    }

    return occupied;
  }, [players, gameMode, obstacles]);

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { fruits, spawnFruit, removeFruit, maintainFruitCount } = useFruits({
    gridWidth,
    gridHeight,
    occupiedCells,
    maxFruits,
    minFruits: environment.minFruits,
    // socket,
  });

  // Notify parent of fruit changes
  useEffect(() => {
    if (onGameStateChange) {
      onGameStateChange(fruits);
    }
  }, [fruits, onGameStateChange]);

  // Initialize fruits on mount
  useEffect(() => {
    maintainFruitCount();
  }, [maintainFruitCount]);

  // Memoize lookups for player and fruit positions
  const gameElementsMap = useMemo(() => {
    const playerMap = new Map<string, Player>();
    const fruitMap = new Map<string, Fruit>();
    const obstacleSet = new Set<string>();

    // Map players
    players.forEach((player) => {
      if (player.isAlive && player.snakeBody) {
        player.snakeBody.forEach((segment, index) => {
          const key = `${segment.x},${segment.y}`;
          playerMap.set(key, { ...player, isHead: index === 0 });
        });
      } else {
        playerMap.set(`${player.posX},${player.posY}`, {
          ...player,
          isHead: true,
        });
      }
    });

    // Map fruits
    fruits.forEach((fruit) => {
      fruitMap.set(`${fruit.x},${fruit.y}`, fruit);
    });

    // Map obstacles
    if (gameMode === "hard") {
      obstacles.forEach((obstacle) => {
        obstacleSet.add(`${obstacle.x},${obstacle.y}`);
      });
    }

    return { playerMap, fruitMap, obstacleSet };
  }, [players, fruits, gameMode, obstacles]);

  // Dynamic cell size for responsiveness
  const responseiveCellSize = useMemo(() => {
    const containerWidth = Math.min(window.innerWidth * 0.9, 1000);
    const containerHeight = Math.min(window.innerHeight * 0.8, 700);

    const cellSizeByWidth = Math.floor(containerWidth / gridWidth);
    const cellSizeByHeight = Math.floor(containerHeight / gridHeight);

    return Math.max(8, Math.min(cellSizeByWidth, cellSizeByHeight, cellSize));
  }, [gridWidth, gridHeight, cellSize]);

  // Grid boundary styles
  const gridStyles = useMemo(
    () => ({
      gridTemplateColumns: `repeat(${gridWidth}, ${responseiveCellSize}px)`,
      gridTemplateRows: `repeat(${gridHeight}, ${responseiveCellSize}px)`,
      width: `${gridWidth * responseiveCellSize}px`,
      height: `${gridHeight * responseiveCellSize}px`,
    }),
    [gridWidth, gridHeight, responseiveCellSize]
  );

  // Cell render
  const renderCell = useCallback(
    (index: number) => {
      const x = index % gridWidth;
      const y = Math.floor(index / gridWidth);
      const key = `${x},${y}`;

      const player = gameElementsMap.playerMap.get(key);
      const fruit = gameElementsMap.fruitMap.get(key);
      const isObstacle = gameElementsMap.obstacleSet.has(key);
      const isWall = x < 0 || x >= gridWidth || y < 0 || y >= gridHeight;

      // Determine cell class
      const cellClass = [
        "cell",
        fruit && "cell--fruit",
        fruit && `cell--fruit-${fruit.type}`,
        player && "cell--player",
        player?.isHead && "cell--head",
        isObstacle && "cell--obstacle",
        isWall && "cell--wall",
      ]
        .filter(Boolean)
        .join(" ");

      return (
        <div
          key={key}
          className={cellClass}
          style={{
            backgroundColor: player ? player.colorHead : undefined,
            width: `${responseiveCellSize}px`,
            height: `${responseiveCellSize}px`,
          }}
          data-x={x}
          data-y={y}
          data-fruit-type={fruit?.type}
          data-fruit-points={fruit?.points}
          title={
            player
              ? `${player.name} (${player.score} pts)`
              : fruit
              ? `${fruit.type} fruit (+${fruit.points} pts)`
              : isObstacle
              ? "Obstacle"
              : ""
          }
        />
      );
    },
    [gridWidth, gameElementsMap, responseiveCellSize]
  );

  return (
    <div className="game-board-container">
      {/* Game Environment Information */}
      <div className="game-environment-info">
        <div className="environment-stats">
          <span className="grid-size">
            {gridWidth} x {gridHeight}
          </span>
          <span className="game-mode">{gameMode.toUpperCase()} MODE </span>
          <span className="game-mode">{gameMode.toUpperCase()} MODE</span>
          <span className="fruit-count">
            {fruits.length}/{maxFruits} Fruits
          </span>
        </div>
      </div>

      {/* Game Grid */}
      <div className="game-grid" style={gridStyles}>
        {Array.from({ length: gridWidth * gridHeight }, (_, index) =>
          renderCell(index)
        )}
      </div>

      {/* Grid Legend */}
      <div className="grid-legend">
        <div className="legend-item">
          <span className="legend-color" style={{ backgroundColor: "green" }} />
          <span className="legend-label">Fruit</span>
        </div>
        <div className="legend-item">
          <span className="legend-color" style={{ backgroundColor: "red" }} />
          <span className="legend-label">Obstacle</span>
        </div>
        <div className="legend-item">
          <span className="legend-color" style={{ backgroundColor: "blue" }} />
          <span className="legend-label">Player</span>
        </div>
      </div>
    </div>
  );
};

export default GameBoard;
