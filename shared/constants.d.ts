// Type declarations for constants.js
export interface ConfigType {
  FONT_SIZE_DEFAULT: number;
  GAME_LENGTH_SECONDS: number;
}

export interface SpeedConfigType {
  INITIAL_MOVE_INTERVAL: {
    EASY: number;
    HARD: number;
  };
  FRUITS_PER_SPEED_INCREASE: number;
  INTERVAL_DECREASE_AMOUNT: number;
  MINIMUM_MOVE_INTERVAL: number;
  BONUS_FRUIT_SPEED_MULTIPLIER: number;
}

export declare const CONFIG: ConfigType;
export declare const SPEED_CONFIG: SpeedConfigType;