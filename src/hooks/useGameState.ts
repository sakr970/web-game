import { useState, useRef, useEffect } from "react";
import type { Player, Fruit } from "../types";

export function useGameState(players: Player[]) {
  // Fruit system state
  const [fruits, setFruits] = useState<Fruit[]>([]);

  // Game refs
  const playersRef = useRef(players);
  const isGameActiveRef = useRef(true);
  const frameRef = useRef<number>(0);
  const lastTimeRef = useRef<number>(0);
  const moveCounterRef = useRef(0);

  // Current player ID
  const currentPlayerId =
    localStorage.getItem("currentPlayerId") || players[0]?.id;

  // Update players ref when props change
  useEffect(() => {
    playersRef.current = players;
  }, [players]);

  return {
    fruits,
    setFruits,
    playersRef,
    isGameActiveRef,
    frameRef,
    lastTimeRef,
    moveCounterRef,
    currentPlayerId,
  };
}
