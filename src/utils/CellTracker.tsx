import type { PlayerCell } from "../types.ts";

class CellTracker {
  private cells: (PlayerCell | null)[];
  private changedIndices: Set<number>;
  private gridSize: number;

  constructor(gridSize: number) {
    this.gridSize = gridSize;
    this.cells = new Array(gridSize).fill(null);
    this.changedIndices = new Set();
  }

  setCell(index: number, cell: PlayerCell | null) {
    if (index < 0 || index >= this.gridSize) return;

    const existingCell = this.cells[index];

    const hasChanged = this.hasCellChanged(existingCell, cell);

    if (hasChanged) {
      this.cells[index] = cell;
      this.changedIndices.add(index);
    }
  }

  private hasCellChanged(
    existing: PlayerCell | null,
    newCell: PlayerCell | null
  ): boolean {
    if ((existing === null) !== (newCell === null)) return true;

    if (existing === null || newCell === null) return false;

    if (existing && newCell) {
      return (
        existing.playerId !== newCell.playerId ||
        existing.type !== newCell.type ||
        existing.color !== newCell.color ||
        existing.position.x !== newCell.position.x ||
        existing.position.y !== newCell.position.y
      );
    }
    return false;
  }

  getCell(index: number): PlayerCell | null {
    return this.cells[index];
  }

  getChangedIndices(): number[] {
    const indices = Array.from(this.changedIndices);
    this.changedIndices.clear();
    return indices;
  }

  //   updateLifetimes() {
  //     for (let i = 0; i < this.gridSize; i++) {
  //       const cell = this.cells[i];
  //       if (cell && cell.lifetime > 0) {
  //         cell.lifetime--;
  //         if (cell.lifetime === 0) {
  //           this.cells[i] = null;
  //           this.changedIndices.add(i);
  //         }
  //       }
  //     }
  //   }
}

export default CellTracker;
