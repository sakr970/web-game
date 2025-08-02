// Grid helpers: random cell, collision, etc.

export function getRandomEmptyCell(
  width: number,
  height: number,
  occupied: Set<string>
): { x: number; y: number } | null {
  const emptyCells: { x: number; y: number }[] = [];

  for (let x = 0; x < width; x++) {
    for (let y = 0; y < height; y++) {
      if (!occupied.has(`${x},${y}`)) {
        emptyCells.push({ x, y });
      }
    }
  }

  if (emptyCells.length === 0) return null;

  return emptyCells[Math.floor(Math.random() * emptyCells.length)];
}
