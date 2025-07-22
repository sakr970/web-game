import { useState, useCallback } from "react";
import { getRandomEmptyCell } from "../utils/gridUtils.ts";

type Fruit = { x: number; y: number; id: string };

export function useFruits(
  gridwidth: number,
  gridHeight: number,
  occupied: Set<string>,
  initialCount = 10
) {
  const [fruits, setFruits] = useState<Fruit[]>([]);

  // Spawn initial fruits
  const spawnInitialFruits = useCallback(() => {
    const newFruits: Fruit[] = [];
    for (let i = 0; i < initialCount; i++) {
      const cell = getRandomEmptyCell(gridwidth, gridHeight, occupied);
      if (cell) {
        newFruits.push({ ...cell, id: Math.random().toString(36).slice(2) });
        occupied.add(`${cell.x},${cell.y}`);
      }
    }
    setFruits(newFruits);
  }, [gridwidth, gridHeight, occupied, initialCount]);

  // Respawn fruit after one is eaten
  const respawnFruit = useCallback(() => {
    const cell = getRandomEmptyCell(gridwidth, gridHeight, occupied);
    if (cell) {
      setFruits((prev) => [
        ...prev,
        { ...cell, id: Math.random().toString(36).slice(2) },
      ]);
    }
  }, [gridwidth, gridHeight, occupied]);

  // Remove fruit when eaten
  //TODO: Implement logic to remove fruit when eaten by a player

  return { fruits, setFruits, spawnInitialFruits, respawnFruit };
}
