import { useCallback, useEffect, useRef } from "react";

interface InputBuffer {
  direction: string;
  timestamp: number;
  processed: boolean;
}

export function useInputBuffer(
  onInput: (direction: string) => void,
  currentDirection: string,
  isAlive: boolean,
  maxBufferSize: number = 3
) {
  const inputBuffer = useRef<InputBuffer[]>([]);
  const lastProcessedTime = useRef(Date.now());
  const processingInterval = useRef<NodeJS.Timeout | null>(null);

  // Process buffered inputs
  const processInputBuffer = useCallback(() => {
    const now = Date.now();
    const minInterval = 100; // Minimum interval between processing inputs

    if (now - lastProcessedTime.current < minInterval) return;

    const nextInputIndex = inputBuffer.current.findIndex(
      (input) => !input.processed
    );
    if (nextInputIndex !== -1) {
      const nextInput = inputBuffer.current[nextInputIndex];

      if (isAlive || nextInput) {
        const opposite: { [key: string]: string } = {
          up: "down",
          down: "up",
          left: "right",
          right: "left",
        };

        if (opposite[nextInput.direction] !== currentDirection) {
          nextInput.processed = true;
          lastProcessedTime.current = now;
          onInput(nextInput.direction);
        } else {
          nextInput.processed = true; // Mark as processed even if it's opposite
        }
      }
    }

    // Clean up processed inputs
    inputBuffer.current = inputBuffer.current.filter(
      (input) => !input.processed
    );
  }, [isAlive, currentDirection, onInput]);

  // Add input to buffer
  const bufferInput = useCallback(
    (direction: string) => {
      if (!isAlive) return;

      const timestamp = Date.now();

      // Remove duplicated recent inputs
      inputBuffer.current = inputBuffer.current.filter(
        (input) =>
          input.direction !== direction || timestamp - input.timestamp > 50
      );

      // Add to buffer if not full
      if (inputBuffer.current.length < maxBufferSize) {
        inputBuffer.current.push({ direction, timestamp, processed: false });
      }
    },
    [isAlive, maxBufferSize]
  );

  // Start processing interval
  useEffect(() => {
    processingInterval.current = setInterval(processInputBuffer, 50);
    return () => {
      if (processingInterval.current) {
        clearInterval(processingInterval.current);
      }
    };
  }, [processInputBuffer]);

  return {
    bufferInput,
    clearBuffer: () => {
      inputBuffer.current = [];
    },
    bufferSize: inputBuffer.current.length,
  };
}
