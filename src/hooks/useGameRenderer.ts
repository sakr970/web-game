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
  const cellsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    trackerRef.current = new CellTracker(
      responsiveSize.actualGridWidth * responsiveSize.actualGridHeight
    );
  }, [responsiveSize.actualGridWidth, responsiveSize.actualGridHeight]);

  const updateCellDOM = useCallback(
    (index: number) => {
      const cell = trackerRef.current.getCell(index);
      const domCell = cellsRef.current?.children[index] as HTMLDivElement;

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
      type: "head" | "body" | "nothing" | "fruit",
      player?: Player
    ) => {
      if (type === "nothing") return;

      const index = coordinateToIndex(x, y);
      const cell = cellsRef.current?.children[index] as HTMLDivElement;

      if (cell) {
        if (type === "fruit") {
          const fruit = fruits.find(
            (f) => f.position.x === x && f.position.y === y
          );
          cell.className = "cell fruit";
          cell.style.backgroundColor =
            fruit?.type === "bonus" ? "#FFD700" : "#FF4444";
          cell.style.borderRadius = "50%";
        } else if (player) {
          cell.className = `cell ${type}`;
          cell.style.backgroundColor =
            type === "head" ? player.colorHead : player.colorBody;
          cell.style.borderRadius = type === "head" ? "50%" : "2px";

          const playerCell: PlayerCell = {
            playerId: player.id,
            lifetime: 9999, // High value since we manage snake body manually
            index,
            type: type as "head" | "body",
            color: type === "head" ? player.colorHead : player.colorBody,
          };

          trackerRef.current.setCell(index, playerCell);
        }
      }
    },
    [coordinateToIndex, fruits]
  );

  const clearCellAt = useCallback(
    (x: number, y: number) => {
      if (!cellsRef.current) return;

      const index = coordinateToIndex(x, y);
      const cell = cellsRef.current.children[index] as HTMLDivElement;

      if (cell) {
        cell.className = "cell";
        cell.style.backgroundColor = "#000";
        cell.style.borderRadius = "1px";
        trackerRef.current.setCell(index, null);
      }
    },
    [coordinateToIndex]
  );

  return {
    updateCellDOM,
    addCellAt,
    coordinateToIndex,
    clearCellAt,
    tracker: trackerRef.current,
    cellsRef, // Expose cellsRef for direct access
  };
}
