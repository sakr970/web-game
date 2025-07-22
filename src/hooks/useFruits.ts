import { useState, useCallback, useEffect } from "react";
import { getRandomEmptyCell } from "../utils/gridUtils.ts";
import type { Socket } from "socket.io-client";

type Fruit = { x: number; y: number; id: string };

export function useFruits(
  gridWidth: number,
  gridHeight: number,
  occupied: Set<string>,
  socket?: Socket, // Replace with actual socket type if available
  initialCount = 10
) {
  const [fruits, setFruits] = useState<Fruit[]>([]);

  // Spawn initial fruits
  const spawnInitialFruits = useCallback(() => {
    const newFruits: Fruit[] = [];
    for (let i = 0; i < initialCount; i++) {
      const cell = getRandomEmptyCell(gridWidth, gridHeight, occupied);
      if (cell) {
        newFruits.push({ ...cell, id: Math.random().toString(36).slice(2) });
        occupied.add(`${cell.x},${cell.y}`);
      }
    }
    setFruits(newFruits);

    // Sync with server
    if (socket) {
      socket.emit("fruits-spawn", newFruits);
    }
  }, [gridWidth, gridHeight, occupied, initialCount, socket]);

  // Respawn fruit after one is eaten
  const respawnFruit = useCallback(() => {
    const cell = getRandomEmptyCell(gridWidth, gridHeight, occupied);
    if (cell) {
      const newFruit: Fruit = {
        ...cell,
        id: Math.random().toString(36).slice(2),
      };
      setFruits((prev) => [...prev, newFruit]);

      // Sync with server
      if (socket) {
        socket.emit("fruit-respawn", newFruit);
      }
    }
  }, [gridWidth, gridHeight, occupied, socket]);

  // Listen for server updates
  useEffect(() => {
    if (!socket) return;

    socket.on("fruit-eaten", (fruitId: string) => {
      setFruits((prev) => prev.filter((f) => f.id !== fruitId));
    });

    socket.on("fruit-respawn", (newFruit: Fruit) => {
      setFruits((prev) => [...prev, newFruit]);
    });

    return () => {
      socket.off("fruit-eaten");
      socket.off("fruit-respawn");
    };
  }, [socket]);

  // Remove fruit when eaten
  //TODO: Implement logic to remove fruit when eaten by a player

  return { fruits, setFruits, spawnInitialFruits, respawnFruit };
}
