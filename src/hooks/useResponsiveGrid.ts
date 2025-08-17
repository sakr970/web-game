import { useEffect, useState } from "react";

export function useResponsiveGrid(
  gridWidth: number,
  gridHeight: number,
  defaultCellSize: number = 20
) {
  const [responsiveSize, setResponsiveSize] = useState({
    cellSize: defaultCellSize,
    actualGridWidth: gridWidth,
    actualGridHeight: gridHeight,
  });

  // Calculate responsive grid size based on viewport
  useEffect(() => {
    const calculateResponsiveSize = () => {

      // Reserve space for UI elements (header, padding, etc.)
      const availableWidth = window.innerWidth * 0.95;
      const availableHeight = window.innerHeight * 0.8; // Leave space for game info

      // Calculate optimal cell size that fits both dimensions
      const cellWidth = Math.floor(availableWidth / gridWidth);
      const cellHeight = Math.floor(availableHeight / gridHeight);
      const cellSize = Math.max(8, Math.min(cellWidth, cellHeight));

      setResponsiveSize({
        cellSize: cellSize,
        actualGridWidth: gridWidth,
        actualGridHeight: gridHeight,
      });
    };

    calculateResponsiveSize();
    window.addEventListener("resize", calculateResponsiveSize);

    return () => window.removeEventListener("resize", calculateResponsiveSize);
  }, [gridWidth, gridHeight]);

  return responsiveSize;
}
