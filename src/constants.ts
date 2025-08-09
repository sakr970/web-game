export const CONFIG = {
  FONT_SIZE_DEFAULT: 20,
  GAME_LENGTH: 300
};

export const SPEED_CONFIG = {
  // Initial speeds for game modes
  INITIAL_SPEED: {
    EASY: 150,
    HARD: 100
  },

  // Speed increase settings
  FRUITS_PER_SPEED_INCREASE: 1,     // Speed increases every N fruits
  SPEED_INCREASE_AMOUNT: 1,         // Milliseconds to decrease per speed increase
  MINIMUM_SPEED: 80,                // Fastest possible speed (lower = faster)

  // Optional: Different speed increases for different fruit types
  BONUS_FRUIT_SPEED_MULTIPLIER: 2   // Bonus fruits count as 2 normal fruits for speed
};