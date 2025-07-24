import { useState, useCallback, useEffect, useMemo } from "react";
import { getRandomEmptyCell } from "../utils/gridUtils.ts";
import type { Fruit } from "../types.ts";

interface UseFruitsProps {
  gridWidth: number;
  gridHeight: number;
  occupiedCells: Set<string>;
  maxFruits: number;
  minFruits: number;
}

export function useFruits({
  gridWidth,
  gridHeight,
  occupiedCells,
  maxFruits,
  minFruits,
}: UseFruitsProps) {
  const [fruits, setFruits] = useState<Fruit[]>([]);

  // Fruit spawning logic
  const fruitTypes = useMemo(() => {
    return [
      { type: "normal" as const, probability: 0.9, points: 1 },
      { type: "bonus" as const, probability: 0.1, points: 3 },
    ];
  }, []);

  // Generate a random fruit based on type probabilities
  const generateRandomFruit = useCallback(() => {
    const random = Math.random();
    let cumulativeProbability = 0;

    for (const fruitType of fruitTypes) {
      cumulativeProbability += fruitType.probability;
      if (random < cumulativeProbability) {
        return fruitType;
      }
    }
    return fruitTypes[0]; // Fallback to the first type if something goes wrong
  }, [fruitTypes]);

  const spawnFruit = useCallback(() => {
    if (fruits.length >= maxFruits) return null;

    // Create dynamic occupied set to avoid conflicts
    const currentOccupied = new Set(occupiedCells);
    fruits.forEach((fruit) => {
      currentOccupied.add(`${fruit.x},${fruit.y}`);
    });

    const cell = getRandomEmptyCell(gridWidth, gridHeight, currentOccupied);

    if (cell) {
      const fruitType = generateRandomFruit();
      const newFruit: Fruit = {
        id: `fruit_${Date.now()}_${Math.random().toString(36).slice(2)}`,
        x: cell.x,
        y: cell.y,
        type: fruitType.type,
        points: fruitType.points,
        spawnTime: Date.now(),
      };
      setFruits((prev) => [...prev, newFruit]);
    }

    return null;
  }, [
    gridWidth,
    gridHeight,
    occupiedCells,
    fruits,
    maxFruits,
    generateRandomFruit,
    // socket,
  ]);

  // Remove fruit by ID
  const removeFruit = useCallback((fruitId: string) => {
    setFruits((prev) => prev.filter((fruit) => fruit.id !== fruitId));
  }, []);

  // Maintain fruit count
  const maintainFruitCount = useCallback(() => {
    const currentCount = fruits.length;
    if (currentCount < minFruits) {
      const needed = minFruits - currentCount;
      for (let i = 0; i < needed; i++) {
        setTimeout(() => spawnFruit(), 1000 * i); // Staggered spawn
      }
    }
  }, [fruits, minFruits, spawnFruit]);

  // Auto-maintain fruit count
  useEffect(() => {
    const interval = setInterval(() => {
      maintainFruitCount();
    }, 2000); // Check every 2 seconds

    return () => clearInterval(interval);
  }, [maintainFruitCount]);

  // Remove fruit when eaten
  const checkFruitCollision = useCallback(
    (x: number, y: number) => {
      const fruit = fruits.find((f) => f.x === x && f.y === y);
      if (fruit) {
        removeFruit(fruit.id);
        // Spawn replacement fruit after delay
        setTimeout(() => spawnFruit(), 500);
        return fruit;
      }
      return null;
    },
    [fruits, removeFruit, spawnFruit]
  );

  return {
    fruits,
    spawnFruit,
    removeFruit,
    maintainFruitCount,
    checkFruitCollision,
  };
}
