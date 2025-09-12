// Shared constants for both client and server
export const CONFIG = {
  FONT_SIZE_DEFAULT: 20,
  GAME_LENGTH_SECONDS: 900,
};

export const SPEED_CONFIG = {
  // Initial move intervals for game modes (in ticks, 60 FPS = 16.67ms per tick)
  INITIAL_MOVE_INTERVAL: {
    EASY: 6, // 6 ticks = 100ms (faster)
    HARD: 4, // 4 ticks = 67ms (much faster)
  },

  // Speed increase settings
  FRUITS_PER_SPEED_INCREASE: 5, // Speed increases every N fruits
  INTERVAL_DECREASE_AMOUNT: 1, // Ticks to decrease per speed increase
  MINIMUM_MOVE_INTERVAL: 3, // Fastest possible speed (3 ticks = 50ms)
  BONUS_FRUIT_SPEED_MULTIPLIER: 2, // Bonus fruits count as 2 normal fruits for speed
};

export const COLOR_OPTIONS = [
  "#E53935",
  "#1E88E5",
  "#43A047",
  "#FDD835",
  "#8E24AA",
  "#FB8C00",
  "#00897B",
  "#D81B60",
];
