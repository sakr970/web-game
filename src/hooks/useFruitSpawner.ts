import React, { useCallback, useEffect } from "react";
import { getRandomEmptyCell } from "../utils/gridUtils";
import type { Fruit, GameEnviroment } from "../types";

export function useFruitSpawner(
    gridWidth: number,
    gridHeight: number,
    occupiedCells: Set<string>,
    fruits: Fruit[],
    setFruits: React.Dispatch<React.SetStateAction<Fruit[]>>,
    environment: GameEnviroment,
    isMultiplayer: boolean = false
) {
  const checkFruitCollision = useCallback(
      (x: number, y: number) => {
        const fruit = fruits.find(
            (f) => f.position.x === x && f.position.y === y
        );
        if (fruit) {
          // In multiplayer, DO NOT remove fruit locally or spawn replacement
          // Server will handle it
          if (!isMultiplayer) {
            setFruits((prev) => prev.filter((f) => f.id !== fruit.id));
            // Spawn replacement fruit
            setTimeout(() => spawnFruit(), 500);
          }
          return fruit;
        }
        return null;
      },
      [fruits, isMultiplayer, setFruits]
  );

  // Fruit management functions
  const spawnFruit = useCallback(() => {
    if (isMultiplayer) return; // Never spawn locally in multiplayer

    if (fruits.length >= environment.maxFruits) return;

    // Create enhanced occupied set that includes existing fruits
    const enhancedOccupied = new Set(occupiedCells);
    fruits.forEach((fruit) => {
      enhancedOccupied.add(`${fruit.position.x},${fruit.position.y}`);
    });

    const cell = getRandomEmptyCell(gridWidth, gridHeight, enhancedOccupied);
    if (cell) {
      const fruitType = Math.random() < 0.1 ? "bonus" : "normal";
      const newFruit: Fruit = {
        id: `fruit_${Date.now()}_${Math.random().toString(36).slice(2)}`,
        position: { x: cell.x, y: cell.y },
        type: fruitType,
        points: fruitType === "bonus" ? 3 : 1,
        spawnTime: Date.now(),
      };
      setFruits((prev) => [...prev, newFruit]);
    }
  }, [
    fruits,
    environment.maxFruits,
    gridWidth,
    gridHeight,
    occupiedCells,
    setFruits,
    isMultiplayer,
  ]);

  // Initialize fruits only in single player
  useEffect(() => {
    if (!isMultiplayer && fruits.length < environment.minFruits) {
      for (let i = 0; i < environment.minFruits; i++) {
        setTimeout(() => spawnFruit(), i * 200);
      }
    }
  }, [fruits.length, environment.minFruits, spawnFruit, isMultiplayer]);

  return {
    spawnFruit,
    checkFruitCollision,
  };
}