# Game Component Refactoring Guide

## Overview

The original `Game.tsx` component was quite large (~500+ lines) and handled multiple responsibilities. This refactoring splits it into focused, reusable hooks and utilities.

## File Structure

### 📁 `hooks/`

- **`useGameState.ts`** - Manages game state, refs, and player data
- **`useResponsiveGrid.ts`** - Handles responsive grid sizing based on viewport
- **`useFruitSpawner.ts`** - Manages fruit spawning, collision detection, and removal
- **`useGameRenderer.ts`** - Handles DOM manipulation and cell rendering
- **`useSnakeMovement.ts`** - Snake movement logic and collision detection
- **`useGameLoop.ts`** - Game loop with requestAnimationFrame
- **`useKeyboardControls.ts`** - Keyboard input handling

### 📁 `utils/`

- **`gameLogic.ts`** - Pure functions for game calculations

### 📁 `components/`

- **`GameRefactored.tsx`** - Clean, hook-based Game component

## Benefits of This Refactoring

### 1. **Separation of Concerns**

Each hook has a single responsibility:

- State management is separate from rendering
- Input handling is isolated
- Game logic is pure and testable

### 2. **Reusability**

Hooks can be reused in other components:

```typescript
// Use responsive grid in other games
const gridSize = useResponsiveGrid(30, 20);

// Reuse fruit management in different game modes
const { spawnFruit } = useFruitSpawner(props);
```

### 3. **Testability**

Pure functions in `gameLogic.ts` are easily testable:

```typescript
import { gameLogic } from "../utils/gameLogic";

test("should calculate next position correctly", () => {
  const player = { posX: 5, posY: 5, direction: "right" };
  const result = gameLogic.calculateNextPosition(player);
  expect(result).toEqual({ x: 6, y: 5 });
});
```

### 4. **Maintainability**

- Each file is focused and small (~50-100 lines)
- Easy to locate specific functionality
- Changes are isolated to relevant files

### 5. **Type Safety**

Better TypeScript support with explicit interfaces:

```typescript
interface ResponsiveSize {
  cellSize: number;
  actualGridWidth: number;
  actualGridHeight: number;
}
```

## Migration Strategy

### Option 1: Gradual Migration

1. Keep original `Game.tsx`
2. Create new `GameRefactored.tsx`
3. Test thoroughly
4. Replace import in `GamePage.tsx` when ready

### Option 2: Direct Replacement

Replace the import in `GamePage.tsx`:

```typescript
// Before
import Game from "../components/Game.tsx";

// After
import Game from "../components/GameRefactored.tsx";
```

## Usage Example

```typescript
// GamePage.tsx
import GameRefactored from "../components/GameRefactored";

// Component automatically uses all hooks internally
<GameRefactored
  cellSize={gameState.environment.cellSize}
  gridWidth={gameState.environment.gridWidth}
  gridHeight={gameState.environment.gridHeight}
  players={gameState.players}
  environment={gameState.environment}
  fruits={gameState.fruits}
  score={gameState.score}
  isGameOver={gameState.isGameOver}
  gameStartTime={gameState.gameStartTime}
/>;
```

## Performance Benefits

1. **Selective Re-renders**: Hooks only trigger re-renders when their specific data changes
2. **Memoization**: Critical calculations are memoized with `useCallback` and `useMemo`
3. **Direct DOM Manipulation**: Maintained for performance-critical rendering
4. **Optimized Game Loop**: Separate hook for game loop management

## Testing Strategy

Each hook can be tested independently:

```typescript
// Example test for useSnakeMovement
import { renderHook } from "@testing-library/react-hooks";
import { useSnakeMovement } from "./useSnakeMovement";

test("should detect collision with walls", () => {
  const { result } = renderHook(() => useSnakeMovement(mockProps));
  const canMove = result.current.canMove(playerAtEdge);
  expect(canMove).toBe(false);
});
```

## Future Enhancements

With this structure, it's easy to add:

- **`useMultiplayer.ts`** - Socket.IO integration
- **`useGameAI.ts`** - AI players
- **`usePowerUps.ts`** - Special game items
- **`useGameRecording.ts`** - Replay functionality

## Conclusion

This refactoring makes the codebase more maintainable, testable, and scalable while preserving all existing functionality. Each piece has a clear purpose and can evolve independently.
