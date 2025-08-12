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
  const previousPositions = useRef<Map<string, Position>>(new Map());
  const animationStartTime = useRef<Map<string, number>>(new Map());
  const animationProgress = useRef<Map<string, number>>(new Map());
  const animationFrameRef = useRef<number>(0);
  

  useEffect(() => {
    trackerRef.current = new CellTracker(
        responsiveSize.actualGridWidth * responsiveSize.actualGridHeight
    );
  }, [responsiveSize.actualGridWidth, responsiveSize.actualGridHeight]);

  // Pre-computed fruit lookup map for performance
  const fruitLookupRef = useRef<Map<string, Fruit>>(new Map());
  
  useEffect(() => {
    fruitLookupRef.current.clear();
    fruits.forEach(fruit => {
      const key = `${Math.round(fruit.position.x)},${Math.round(fruit.position.y)}`;
      fruitLookupRef.current.set(key, fruit);
    });
  }, [fruits]);

  const getInterpolatedPosition = useCallback((positionKey: string, segmentIndex?: number, playerId?: string): Position | null => {
    const currentPos = smoothPositions.current.get(positionKey);
    const previousPos = previousPositions.current.get(positionKey);
    const startTime = animationStartTime.current.get(positionKey);
    
    if (!currentPos || !previousPos || !startTime) {
      return currentPos || null;
    }
    
    const now = performance.now();
    const animationDuration = 150;
    
    // Add progressive delay for body segments to create trailing effect
    let delay = 0;
    if (positionKey.includes('-body-') && typeof segmentIndex === 'number') {
      delay = segmentIndex * 30; // 30ms delay per segment
    }
    
    const adjustedStartTime = startTime + delay;
    const elapsed = now - adjustedStartTime;
    
    // If we haven't reached this segment's start time yet, stay at previous position
    if (elapsed < 0) {
      return previousPos;
    }
    
    const progress = Math.min(elapsed / animationDuration, 1);
    
    animationProgress.current.set(positionKey, progress);
    
    if (progress >= 1) {
      previousPositions.current.delete(positionKey);
      animationStartTime.current.delete(positionKey);
      animationProgress.current.delete(positionKey);
      return currentPos;
    }
    
    // Linear interpolation
    return {
      x: previousPos.x + (currentPos.x - previousPos.x) * progress,
      y: previousPos.y + (currentPos.y - previousPos.y) * progress
    };
  }, []);

  const updateCellDOM = useCallback(
      (index: number) => {
        const cell = trackerRef.current.getCell(index);
        const domCell = cellsRef.current[index];

        if (!domCell) return;

        // Check if there's a fruit at this position (optimized lookup)
        const x = index % responsiveSize.actualGridWidth;
        const y = Math.floor(index / responsiveSize.actualGridWidth);
        const fruit = fruitLookupRef.current.get(`${x},${y}`);

        if (fruit) {
          // Fruit rendering (simplified for performance)
          domCell.style.backgroundColor = fruit.type === "bonus" ? "#FFD700" : "#FF4444";
          domCell.style.borderRadius = "50%";
          domCell.style.transform = "scale(1)";
          domCell.style.opacity = "1";
          domCell.style.boxShadow = fruit.type === "bonus" ? "0 0 5px #FFD700" : "none";
          domCell.style.zIndex = "1";
          domCell.style.transition = "none";
          domCell.style.animation = "none";
        } else if (cell) {
          // Snake segment rendering with interpolation
          domCell.style.backgroundColor = cell.color;
          domCell.style.borderRadius = cell.type === "head" ? "40%" : "10%";
          domCell.style.animation = "none";
          domCell.style.transition = "none";
          
          // Get interpolated position for smooth movement
          // Use unique key for each segment
          const positionKey = cell.type === "head" ? 
            `${cell.playerId}-head` : 
            `${cell.playerId}-body-${index}`;
          
          // Extract segment index from position key for body segments
          let segmentIndex: number | undefined;
          if (cell.type === "body") {
            const match = positionKey.match(/-body-(\d+)$/);
            segmentIndex = match ? parseInt(match[1], 10) : undefined;
          }
          
          const interpolatedPos = getInterpolatedPosition(positionKey, segmentIndex, cell.playerId);
          
          let baseTransform = "";
          if (interpolatedPos) {
            // Calculate pixel offset from grid position
            const gridX = index % responsiveSize.actualGridWidth;
            const gridY = Math.floor(index / responsiveSize.actualGridWidth);
            const offsetX = (interpolatedPos.x - gridX) * responsiveSize.cellSize;
            const offsetY = (interpolatedPos.y - gridY) * responsiveSize.cellSize;
            
            baseTransform = `translate(${offsetX}px, ${offsetY}px)`;
          }
          
          if (cell.type === "head") {
            // Head styling with interpolated position
            domCell.style.transform = baseTransform + " scale(1.15)";
            domCell.style.boxShadow = `0 0 4px ${cell.color}`;
            domCell.style.zIndex = "2";
            domCell.style.opacity = "1";
          } else {
            // Body styling with interpolated position
            domCell.style.transform = baseTransform + " scale(1)";
            domCell.style.boxShadow = "none";
            domCell.style.zIndex = "1";
            domCell.style.opacity = "0.8";
          }
        } else {
          // Empty cell (optimized)
          domCell.style.backgroundColor = "transparent";
          domCell.style.borderRadius = "0";
          domCell.style.transform = "scale(1)";
          domCell.style.boxShadow = "none";
          domCell.style.animation = "none";
          domCell.style.zIndex = "0";
          domCell.style.opacity = "0";
          domCell.style.transition = "none";
        }
      },
      [responsiveSize.actualGridWidth, responsiveSize.cellSize, getInterpolatedPosition]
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

  // Batch update cells for performance
  const batchUpdateCells = useCallback(
      (indices: number[]) => {
        requestAnimationFrame(() => {
          indices.forEach(index => updateCellDOM(index));
        });
      },
      [updateCellDOM]
  );

  const addCellAt = useCallback(
      (
          x: number,
          y: number,
          type: "head" | "body" | "nothing",
          player: Player,
          segmentIndex?: number // Add segment index for body parts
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

        // Create unique position key for each segment
        const positionKey = type === "head" ? 
          `${player.id}-head` : 
          `${player.id}-body-${segmentIndex || index}`;
        
        const newPosition = { x, y };
        const currentPosition = smoothPositions.current.get(positionKey);
        
        
        // If position changed, start animation
        if (currentPosition && (currentPosition.x !== x || currentPosition.y !== y)) {
          previousPositions.current.set(positionKey, currentPosition);
          animationStartTime.current.set(positionKey, performance.now());
          animationProgress.current.set(positionKey, 0);
          
          // Start animation loop if not already running
          if (animationFrameRef.current === 0) {
            const animationLoop = () => {
              const hasActiveAnimations = animationProgress.current.size > 0;
              
              if (hasActiveAnimations) {
                // Update all cells with active animations
                const indicesToUpdate: number[] = [];
                
                for (const [key] of animationProgress.current) {
                  const pos = smoothPositions.current.get(key);
                  if (pos) {
                    const index = coordinateToIndex(pos.x, pos.y);
                    indicesToUpdate.push(index);
                  }
                }
                
                batchUpdateCells(indicesToUpdate);
                animationFrameRef.current = requestAnimationFrame(animationLoop);
              } else {
                animationFrameRef.current = 0;
              }
            };
            animationFrameRef.current = requestAnimationFrame(animationLoop);
          }
        }
        
        smoothPositions.current.set(positionKey, newPosition);
      },
      [coordinateToIndex, batchUpdateCells]
  );

  const registerCell = useCallback(
      (index: number, element: HTMLDivElement | null) => {
        if (element) {
          cellsRef.current[index] = element;

          // Add base styles for smooth rendering
          element.style.willChange = "transform, opacity, background-color";
          element.style.backfaceVisibility = "hidden";
          element.style.perspective = "1000px";
        }
      },
      []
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

  // Cleanup animation frame on unmount
  useEffect(() => {
    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, []);

  return {
    updateCellDOM,
    addCellAt,
    coordinateToIndex,
    registerCell,
    batchUpdateCells,
    clearAllCells,
    tracker: trackerRef.current,
    cellsRef,
  };
}