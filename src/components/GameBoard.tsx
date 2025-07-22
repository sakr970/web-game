// Renders the grid and handles game logic
import React, { use, useEffect, useState } from "react";
import "../styles/GameBoard.css";
import { useFruits } from "../hooks/useFruits";
import type { Player } from "../types.ts";

export type Fruit = { x: number; y: number; id: string };

export const GameBoard: React.FC<{
  players: Player[];
  gridWidth: number;
  gridHeight: number;
  cellSize: number;
}> = ({ players, gridWidth, gridHeight, cellSize }) => {
  const occupied = useMemo(
    () =>
      new Set(
        players.flatMap(
          (p) =>
            p.snakeBody?.map((seg) => `${seg.x},${seg.y}`) ?? [
              `${p.posX},${p.posY}`,
            ]
        )
      ),
    [players]
  );
  const { fruits, setFruits, spawnInitialFruits, respawnFruit } = useFruits(
    gridWidth,
    gridHeight,
    occupied
  );

  useEffect(() => {
    spawnInitialFruits();
  }, [spawnInitialFruits]);

  // Memoize player and fruit lookups
  const playerMap = useMemo(() => {
    const map = new Map<string, Player>();
    players.forEach((p) => {
      (p.snakeBody ?? [{ x: p.posX, y: p.posY }]).forEach((seg) => {
        map.set(`${seg.x},${seg.y}`, p);
      });
    });
    return map;
  }, [players]);

  return (
    <div
      className="game-board"
      style={{
        gridTemplateColumns: `repeat(${GRID_WIDTH}, ${CELL_SIZE}px)`,
        gridTemplateRows: `repeat(${GRID_HEIGHT}, ${CELL_SIZE}px)`,
      }}
    >
      {Array.from({ length: GRID_WIDTH * GRID_HEIGHT }).map((_, index) => {
        const x = index % GRID_WIDTH;
        const y = Math.floor(index / GRID_WIDTH);
        const player = players.find((p) => p.posX === x && p.posY === y);
        const fruit = fruits.find((f) => f.x === x && f.y === y);
        return (
          <div key={index} className="cell">
            {fruit && <div className="fruit" />}
            {player && (
              <div
                className="snake-head"
                style={{ backgroundColor: player.color }}
                title={player.name}
              />
            )}
          </div>
        );
      })}
    </div>
  );
};
export default GameBoard;
