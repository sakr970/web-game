// Renders the grid and handles game logic
import React, { useEffect, useState } from "react";
import "../styles/GameBoard.css";
import { getRandomEmptyCell } from "../utils/gridUtils";
import type { Player } from "../types.ts";

const GRID_WIDTH = 30;
const GRID_HEIGHT = 30;
const CELL_SIZE = 20; //px

type Fruit = { x: number; y: number; id: string };

export const GameBoard: React.FC<{ players: Player[] }> = ({ players }) => {
  const [fruits, setFruits] = useState<Fruit[]>([]);

  // Generate fruit positions at random empty cells
  useEffect(() => {
    const spawnFruit = () => {
      const occupied = new Set(players.map((p) => `${p.posX},${p.posY}`));
      const cell = getRandomEmptyCell(GRID_WIDTH, GRID_HEIGHT, occupied);
      if (cell) {
        setFruits((prev) => [
          ...prev,
          { x: cell.x, y: cell.y, id: Math.random().toString(36).slice(2) },
        ]);
      }
    };
    // Spawn 10 fruits at start
    for (let i = 0; i < 10; i++) {
      spawnFruit();
    }
  }, [players]);

  // Render grid cells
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
