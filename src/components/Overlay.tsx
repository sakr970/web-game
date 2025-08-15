import React, { useState, useEffect, useRef, useMemo } from "react";
import PauseMenu from "./PauseMenu";

interface OverlayProps {
  currentPlayerId: string | null;
  scores: { id: string; score: number }[];
}

const Overlay: React.FC<OverlayProps> = ({ currentPlayerId, scores }) => {
  const [paused, setPaused] = useState(false);
  
  const togglePause = () => setPaused((prev) => !prev);

  // Memoize score to prevent unnecessary re-renders
  const currentPlayerScore = useMemo(() => 
    scores.find((p) => p.id === currentPlayerId)?.score ?? 0,
    [scores, currentPlayerId]
  );

  // Direct DOM manipulation timer - no React state updates
  const startTimeRef = useRef<number>(Date.now());
  const animationFrameRef = useRef<number | undefined>(undefined);
  const timerElementRef = useRef<HTMLDivElement>(null);
  const initialTime = parseInt(localStorage.getItem("gameLength") || "300", 10);
  
  useEffect(() => {
    if (!paused) {
      const updateTimer = () => {
        const elapsed = Math.floor((Date.now() - startTimeRef.current) / 1000);
        const timeLeft = Math.max(0, initialTime - elapsed);
        
        // Direct DOM update - bypasses React entirely
        if (timerElementRef.current) {
          timerElementRef.current.textContent = `Time: ${timeLeft}s`;
        }
        
        if (timeLeft > 0) {
          animationFrameRef.current = requestAnimationFrame(updateTimer);
        }
      };
      
      animationFrameRef.current = requestAnimationFrame(updateTimer);
    }

    return () => {
      if (animationFrameRef.current !== undefined) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    };
  }, [paused, initialTime]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        e.preventDefault();
        togglePause();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <div className="overlay gridColumn">
      <div className="flexCenter" ref={timerElementRef}>Time: {initialTime}s</div>
      <div className="flexCenter">Points: {currentPlayerScore}</div>
      <button className="navButtonGrey" onClick={togglePause}>
        | |
      </button>

      {paused && <PauseMenu onResume={() => setPaused(false)} />}
    </div>
  );
};

export default Overlay;
