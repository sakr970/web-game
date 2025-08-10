export const CONFIG = {
  FONT_SIZE_DEFAULT: 20,
  GAME_LENGTH: 300
};

export const SPEED_CONFIG = {
  // Initial move intervals for game modes (in ticks, 60 FPS = 16.67ms per tick)
  INITIAL_MOVE_INTERVAL: {
    EASY: 6,  // 6 ticks = 100ms (faster)
    HARD: 4   // 4 ticks = 67ms (much faster)
  },

  // Speed increase settings
  FRUITS_PER_SPEED_INCREASE: 1,     // Speed increases every N fruits
  INTERVAL_DECREASE_AMOUNT: 1,      // Ticks to decrease per speed increase
  MINIMUM_MOVE_INTERVAL: 3,         // Fastest possible speed (3 ticks = 50ms)

  // Optional: Different speed increases for different fruit types
  BONUS_FRUIT_SPEED_MULTIPLIER: 2   // Bonus fruits count as 2 normal fruits for speed
};