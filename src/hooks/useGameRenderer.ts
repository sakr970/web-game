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
  const fruitPositionsRef = useRef<Set<string>>(new Set());
  
  useEffect(() => {
    // Clear previous lookup
    fruitLookupRef.current.clear();
    fruitPositionsRef.current.clear();
    
    // Build new lookup map
    fruits.forEach(fruit => {
      const key = `${Math.round(fruit.position.x)},${Math.round(fruit.position.y)}`;
      fruitLookupRef.current.set(key, fruit);
      fruitPositionsRef.current.add(key);
    });
  }, [fruits]);

  const updateCellDOM = useCallback(
      (index: number) => {
        const cell = trackerRef.current.getCell(index);
        const domCell = cellsRef.current[index];

        if (!domCell) return;

        // O(1) fruit lookup using pre-computed Map
        const x = index % responsiveSize.actualGridWidth;
        const y = Math.floor(index / responsiveSize.actualGridWidth);
        const positionKey = `${x},${y}`;
        const fruit = fruitLookupRef.current.get(positionKey);

        // Clear all existing classes for clean state
        domCell.className = 'game-cell-optimized';
        
        // Reset all styles including transforms and border-radius to prevent flickering
        domCell.style.setProperty('--snake-color', 'transparent');
        domCell.style.setProperty('--fruit-color', 'transparent');
        domCell.style.background = 'transparent';
        domCell.style.borderRadius = '0';
        domCell.style.transform = 'none';
        domCell.style.boxShadow = 'none';
        domCell.style.opacity = '1';
        domCell.style.zIndex = '0';
        
        if (fruit) {
          // Direct inline styling for fruits to prevent flickering
          if (fruit.type === "bonus") {
            domCell.style.background = '#FFD700';
            domCell.style.borderRadius = '50%';
            domCell.style.transform = 'scale(1.1)';
            domCell.style.boxShadow = '0 0 10px rgba(255, 215, 0, 0.5)';
          } else {
            domCell.style.background = '#FF4444';
            domCell.style.borderRadius = '50%';
            domCell.style.transform = 'scale(0.9)';
          }
          domCell.style.zIndex = '1';
        } else if (cell) {
          // Direct inline styling for snakes to prevent flickering
          domCell.style.background = cell.color;
          if (cell.type === "head") {
            domCell.style.borderRadius = '40%';
            domCell.style.transform = 'scale(1.15)';
            domCell.style.zIndex = '3';
          } else {
            domCell.style.borderRadius = '20%';
            domCell.style.opacity = '0.9';
            domCell.style.zIndex = '2';
          }
        }
      },
      [responsiveSize.actualGridWidth]
  );

  const coordinateToIndex = useCallback(
      (x: number, y: number): number => {
        // Round to nearest integer for grid alignment
        const gridX = Math.round(x);
        const gridY = Math.round(y);

        // Clamp to grid bounds
        const clampedX = Math.max(0, Math.min(responsiveSize.actualGridWidth - 1, gridX));
        const clampedY = Math.max(0, Math.min(responsiveSize.actualGridHeight - 1, gridY));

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

          // GPU acceleration and performance optimizations via CSS
          element.className = 'game-cell-optimized';
          
          // Set up CSS custom properties for dynamic styling
          element.style.setProperty('--snake-color', 'transparent');
          element.style.setProperty('--fruit-color', 'transparent');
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
      indices.forEach(index => updateCellDOM(index));
    });
  }, [updateCellDOM]);
  
  const batchUpdateCells = useCallback(
      (indices: number[]) => {
        indices.forEach(index => pendingUpdatesRef.current.add(index));
        scheduleUpdate();
      },
      [scheduleUpdate]
  );

  // Clear all cells efficiently
  const clearAllCells = useCallback(() => {
    const totalCells = responsiveSize.actualGridWidth * responsiveSize.actualGridHeight;
    for (let i = 0; i < totalCells; i++) {
      trackerRef.current.setCell(i, null);
      const domCell = cellsRef.current[i];
      if (domCell) {
        domCell.style.transition = "none";
        domCell.style.backgroundColor = "transparent";
        domCell.style.transform = "scale(1)";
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