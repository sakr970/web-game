import type {PlayerCell} from "../types.ts";

interface CellState {
    cell: PlayerCell | null;
    lastRendered: PlayerCell | null;
    isDirty: boolean;
}

class CellTracker {
    private cells: (PlayerCell | null)[];
    private cellStates: CellState[];
    private dirtySet: Set<number>;
    private gridSize: number;

    constructor(gridSize: number) {
        this.gridSize = gridSize;
        this.cells = new Array(gridSize).fill(null);
        this.cellStates = new Array(gridSize).fill(null).map(() => ({
            cell: null,
            lastRendered: null,
            isDirty: false
        }));
        this.dirtySet = new Set();
    }

    setCell(index: number, cell: PlayerCell | null) {
        if (index < 0 || index >= this.gridSize) return;

        const state = this.cellStates[index];
        const existingCell = state.cell;
        
        // Check if cell actually changed
        const hasChanged = !this.cellsEqual(existingCell, cell);
        
        if (hasChanged) {
            this.cells[index] = cell;
            state.cell = cell;
            state.isDirty = true;
            this.dirtySet.add(index);
        }
    }

    private cellsEqual(a: PlayerCell | null, b: PlayerCell | null): boolean {
        if (a === null && b === null) return true;
        if (a === null || b === null) return false;
        
        return a.playerId === b.playerId &&
               a.type === b.type &&
               a.color === b.color;
    }

    getCell(index: number): PlayerCell | null {
        return this.cells[index];
    }

    getDirtyIndices(): number[] {
        return Array.from(this.dirtySet);
    }

    markCellRendered(index: number) {
        if (index < 0 || index >= this.gridSize) return;
        
        const state = this.cellStates[index];
        state.lastRendered = state.cell ? { ...state.cell } : null;
        state.isDirty = false;
        this.dirtySet.delete(index);
    }

    clearDirtySet() {
        this.dirtySet.clear();
        this.cellStates.forEach(state => {
            state.isDirty = false;
        });
    }

    getChangedIndices(): number[] {
        return this.getDirtyIndices();
    }

    updateLifetimes() {
        for (let i = 0; i < this.gridSize; i++) {
            const cell = this.cells[i];
            if (cell && cell.lifetime > 0) {
                cell.lifetime--;
                if (cell.lifetime === 0) {
                    this.setCell(i, null); // Use setCell to maintain dirty tracking
                }
            }
        }
    }

    batchUpdate(callback: (dirtyIndices: number[]) => void) {
        if (this.dirtySet.size === 0) return;
        
        const dirtyIndices = this.getDirtyIndices();
        callback(dirtyIndices);
        
        // Mark all as rendered
        dirtyIndices.forEach(index => this.markCellRendered(index));
    }
    resize(newGridSize: number) {
        this.gridSize = newGridSize;
        this.cells = new Array(newGridSize).fill(null);
        this.cellStates = new Array(newGridSize).fill(null).map(() => ({
            cell: null,
            lastRendered: null,
            isDirty: false
        }));
        this.dirtySet.clear();
    }
}

export default CellTracker;