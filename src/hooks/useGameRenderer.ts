import { useCallback, useRef, useEffect } from "react";
import type { Player, PlayerCell, Fruit, Position } from "../types";
import CellTracker from "../utils/CellTracker";

interface ResponsiveSize {
  cellSize: number;
  actualGridWidth: number;
  actualGridHeight: number;
}

export function useGameRenderer(
  responsiveSize: ResponsiveSize,
  fruits: Fruit[]
) {
  const trackerRef = useRef(
    new CellTracker(
      responsiveSize.actualGridWidth * responsiveSize.actualGridHeight
    )
  );
  const cellsRef = useRef<HTMLDivElement[]>([]);
  const smoothPositions = useRef<Map<string, Position>>(new Map());

  useEffect(() => {
    trackerRef.current = new CellTracker(
      responsiveSize.actualGridWidth * responsiveSize.actualGridHeight
    );
  }, [responsiveSize.actualGridWidth, responsiveSize.actualGridHeight]);

  // Efficient fruit lookup using Map for O(1) access
  const fruitLookupRef = useRef<Map<string, Fruit>>(new Map());

  useEffect(() => {
    // Clear previous lookup
    fruitLookupRef.current.clear();
    fruits.forEach((fruit) => {
      const key = `${Math.round(fruit.position.x)},${Math.round(
        fruit.position.y
      )}`;
      fruitLookupRef.current.set(key, fruit);
      fruitPositionsRef.current.add(key);
    });
  }, [fruits]);

  const updateCellDOM = useCallback(
    (index: number) => {
      const cell = trackerRef.current.getCell(index);
      const domCell = cellsRef.current[index];

      if (!domCell) return;

      // Check if there's a fruit at this position (optimized lookup)
      const x = index % responsiveSize.actualGridWidth;
      const y = Math.floor(index / responsiveSize.actualGridWidth);

      // Use transform for position
      domCell.style.transform = `translate(${x * responsiveSize.cellSize}px, ${
        y * responsiveSize.cellSize
      }px)`;

      // Fruit rendering
      const fruit = fruitLookupRef.current.get(`${x},${y}`);
      if (fruit) {
        // Fruit rendering (simplified for performance)
        domCell.style.backgroundColor =
          fruit.type === "bonus" ? "#FFD700" : "#FF4444";
        domCell.style.borderRadius = "50%";
        // domCell.style.transform = "scale(1)";
        domCell.style.opacity = "1";
        domCell.style.boxShadow =
          fruit.type === "bonus" ? "0 0 5px #FFD700" : "none";
        domCell.style.zIndex = "1";
        domCell.style.transition = "background-color 0.1s, opacity 0.1s";
        // domCell.style.animation = "none";
      } else if (cell) {
        // Snake segment rendering (simplified)
        domCell.style.backgroundColor = cell.color;
        domCell.style.borderRadius = cell.type === "head" ? "40%" : "10%";
        // domCell.style.animation = "none";
        domCell.style.transition = "background-color 0.1s, opacity 0.1s";

        if (cell.type === "head") {
          // Head styling (simplified - no gradients for performance)
          //   domCell.style.transform = "scale(1.15)";
          domCell.style.boxShadow = `0 0 4px ${cell.color}`;
          domCell.style.zIndex = "2";
          domCell.style.opacity = "1";
        } else {
          // Body styling (simplified - no fade calculations)
          //   domCell.style.transform = "scale(1)";
          domCell.style.boxShadow = "none";
          domCell.style.zIndex = "1";
          domCell.style.opacity = "0.8";
        }
      } else {
        // Empty cell (optimized)
        domCell.style.backgroundColor = "transparent";
        domCell.style.borderRadius = "0";
        // domCell.style.transform = "scale(1)";
        domCell.style.boxShadow = "none";
        // domCell.style.animation = "none";
        domCell.style.zIndex = "0";
        domCell.style.opacity = "0";
        domCell.style.transition = "background-color 0.1s, opacity 0.1s";
      }
    },
    [responsiveSize.actualGridWidth, responsiveSize.cellSize]
  );

  const coordinateToIndex = useCallback(
    (x: number, y: number): number => {
      // Round to nearest integer for grid alignment
      const gridX = Math.round(x);
      const gridY = Math.round(y);

      // Clamp to grid bounds
      const clampedX = Math.max(
        0,
        Math.min(responsiveSize.actualGridWidth - 1, gridX)
      );
      const clampedY = Math.max(
        0,
        Math.min(responsiveSize.actualGridHeight - 1, gridY)
      );

      return clampedY * responsiveSize.actualGridWidth + clampedX;
    },
    [responsiveSize.actualGridWidth, responsiveSize.actualGridHeight]
  );

  const addCellAt = useCallback(
    (
      x: number,
      y: number,
      type: "head" | "body" | "nothing",
      player: Player
    ) => {
      if (type === "nothing") return;

      const index = coordinateToIndex(x, y);
      const cell: PlayerCell = {
        playerId: player.id,
        lifetime: 9999,
        index,
        type,
        color: type === "head" ? player.colorHead : player.colorBody,
      };

      trackerRef.current.setCell(index, cell);

      // Store smooth position for potential future subpixel rendering
      smoothPositions.current.set(`${player.id}-${type}`, { x, y });
    },
    [coordinateToIndex]
  );

  // Pre-allocated cell array to avoid DOM creation during gameplay
  const registerCell = useCallback(
    (index: number, element: HTMLDivElement | null) => {
      if (element) {
        cellsRef.current[index] = element;

        // Add base styles for smooth rendering
        element.style.position = "absolute";
        element.style.willChange = "transform, opacity, background-color";
        element.style.backfaceVisibility = "hidden";
        element.style.perspective = "1000px";
        element.style.transition =
          "transform 0.08s linear, background-color 0.1s, opacity 0.1s";
      }
    },
    []
  );

  // Batch DOM updates with requestAnimationFrame for 60 FPS rendering
  const pendingUpdatesRef = useRef<Set<number>>(new Set());
  const updateScheduledRef = useRef(false);

  const scheduleUpdate = useCallback(() => {
    if (updateScheduledRef.current) return;

    updateScheduledRef.current = true;
    requestAnimationFrame(() => {
      const indices = Array.from(pendingUpdatesRef.current);
      pendingUpdatesRef.current.clear();
      updateScheduledRef.current = false;

      // Batch all DOM updates in a single frame
      indices.forEach((index) => updateCellDOM(index));
    });
  }, [updateCellDOM]);

  const batchUpdateCells = useCallback(
    (indices: number[]) => {
      requestAnimationFrame(() => {
        indices.forEach((index) => updateCellDOM(index));
      });
    },
    [updateCellDOM]
  );

  // Clear all cells efficiently
  const clearAllCells = useCallback(() => {
    const totalCells =
      responsiveSize.actualGridWidth * responsiveSize.actualGridHeight;
    for (let i = 0; i < totalCells; i++) {
      trackerRef.current.setCell(i, null);
      const domCell = cellsRef.current[i];
      if (domCell) {
        // domCell.style.transition = "none";
        domCell.style.backgroundColor = "transparent";
        domCell.style.transform = "none";
        domCell.style.opacity = "0";
      }
    }
  }, [responsiveSize.actualGridWidth, responsiveSize.actualGridHeight]);

  // Efficient fruit checking method
  const isFruitAt = useCallback((x: number, y: number): boolean => {
    return fruitPositionsRef.current.has(`${x},${y}`);
  }, []);

  const getFruitAt = useCallback((x: number, y: number): Fruit | null => {
    return fruitLookupRef.current.get(`${x},${y}`) || null;
  }, []);

  return {
    updateCellDOM,
    addCellAt,
    coordinateToIndex,
    registerCell,
    batchUpdateCells,
    clearAllCells,
    isFruitAt,
    getFruitAt,
    tracker: trackerRef.current,
    cellsRef,
  };
}
