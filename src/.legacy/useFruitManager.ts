import { useCallback } from "react";
import { getRandomEmptyCell } from "../utils/gridUtils";
import type { Fruit, GameEnviroment } from "../types";

export function useFruitManager(
  gridWidth: number,
  gridHeight: number,
  occupiedCells: Set<string>,
  fruits: Fruit[],
  setFruits: React.Dispatch<React.SetStateAction<Fruit[]>>,
  environment: GameEnviroment
) {
  // Fruit spawning logic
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
    setFruits,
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
    [fruits, spawnFruit, setFruits]
  );

  return {
    spawnFruit,
    checkFruitCollision,
  };
}
