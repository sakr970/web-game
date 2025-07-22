// Renders the grid and handles game logic
import React, { useEffect, useMemo } from "react";
import "../styles/GameBoard.css";
import { useFruits } from "../hooks/useFruits";
import type { Player } from "../types.ts";
import type { Socket } from "socket.io-client";

export type Fruit = { x: number; y: number; id: string };

export const GameBoard: React.FC<{
  players: Player[];
  gridWidth: number;
  gridHeight: number;
  cellSize: number;
  socket?: Socket; // Optional socket for real-time updates
}> = ({ players, gridWidth, gridHeight, cellSize, socket }) => {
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
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { fruits, setFruits, spawnInitialFruits, respawnFruit } = useFruits(
    gridWidth,
    gridHeight,
    occupied,
    socket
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

  const fruitMap = useMemo(() => {
    const map = new Map<string, Fruit>();
    fruits.forEach((f) => {
      map.set(`${f.x},${f.y}`, f);
    });
    return map;
  }, [fruits]);

  return (
    <div
      className="game-board"
      style={{
        gridTemplateColumns: `repeat(${gridWidth}, ${cellSize}px)`,
        gridTemplateRows: `repeat(${gridHeight}, ${cellSize}px)`,
      }}
    >
      {Array.from({ length: gridWidth * gridHeight }).map((_, index) => {
        const x = index % gridWidth;
        const y = Math.floor(index / gridWidth);
        const key = `${x},${y}`;
        const player = playerMap.get(key);
        const fruit = fruitMap.get(key);
        return (
          <div
            key={key}
            className={
              "cell" +
              (fruit ? " cell--fruit" : "") +
              (player ? " cell--player" : "")
            }
          />
        );
      })}
    </div>
  );
};
export default GameBoard;
