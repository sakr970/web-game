import { useCallback, useRef, useEffect } from "react";
import type { Player, PlayerCell, Fruit } from "../types";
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

  useEffect(() => {
    trackerRef.current = new CellTracker(
      responsiveSize.actualGridWidth * responsiveSize.actualGridHeight
    );
  }, [responsiveSize.actualGridWidth, responsiveSize.actualGridHeight]);

  const updateCellDOM = useCallback(
    (index: number) => {
      const cell = trackerRef.current.getCell(index);
      const domCell = cellsRef.current[index];

      if (domCell) {
        // Check if there's a fruit at this position
        const x = index % responsiveSize.actualGridWidth;
        const y = Math.floor(index / responsiveSize.actualGridWidth);
        const fruit = fruits.find(
          (f) => f.position.x === x && f.position.y === y
        );

        if (fruit) {
          domCell.style.backgroundColor =
            fruit.type === "bonus" ? "#FFD700" : "#FF4444";
          domCell.style.borderRadius = "50%";
        } else if (cell) {
          domCell.style.backgroundColor = cell.color;
          domCell.style.borderRadius = cell.type === "head" ? "50%" : "2px";
        } else {
          domCell.style.backgroundColor = "#000";
          domCell.style.borderRadius = "1px";
        }
      }
    },
    [responsiveSize.actualGridWidth, fruits]
  );

  const coordinateToIndex = useCallback(
    (x: number, y: number): number => {
      return y * responsiveSize.actualGridWidth + x;
    },
    [responsiveSize.actualGridWidth]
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
        lifetime: 9999, // High value since we manage snake body manually
        index,
        type,
        color: type === "head" ? player.colorHead : player.colorBody,
      };

      trackerRef.current.setCell(index, cell);
    },
    [coordinateToIndex]
  );

  const registerCell = useCallback(
    (index: number, element: HTMLDivElement | null) => {
      if (element) {
        cellsRef.current[index] = element;
      }
    },
    []
  );

  return {
    updateCellDOM,
    addCellAt,
    coordinateToIndex,
    registerCell,
    tracker: trackerRef.current,
    cellsRef, // Expose cellsRef for direct access
  };
}
