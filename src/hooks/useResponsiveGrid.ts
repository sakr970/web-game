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
      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;

      // Reserve space for UI elements (header, padding, etc.)
      const availableWidth = viewportWidth * 0.95;
      const availableHeight = viewportHeight * 0.8; // Leave space for game info

      // Calculate optimal cell size that fits both dimensions
      const maxCellWidth = Math.floor(availableWidth / gridWidth);
      const maxCellHeight = Math.floor(availableHeight / gridHeight);
      const optimalCellSize = Math.min(maxCellWidth, maxCellHeight, 20); // Max 20px

      setResponsiveSize({
        cellSize: Math.max(optimalCellSize, 8), // Min 8px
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
