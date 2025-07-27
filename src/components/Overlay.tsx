import React, { useState, useEffect, useRef } from "react";
import PauseMenu from "./PauseMenu";

interface OverlayProps {
  currentPlayerId: string | null;
  scores: { id: string; score: number }[];
}

const Overlay: React.FC<OverlayProps> = ({ currentPlayerId, scores }) => {
  const [paused, setPaused] = useState(false);
  const [timeLeft, setTimeLeft] = useState<number>(
    parseInt(localStorage.getItem("gameLength") || "300", 10)
  );

  const timerRef = useRef<number | null>(null);

  const togglePause = () => setPaused((prev) => !prev);

  const currentPlayerScore =
    scores.find((p) => p.id === currentPlayerId)?.score ?? 0;

  // Timer logic
  useEffect(() => {
    if (!paused && timeLeft > 0 && timerRef.current === null) {
      timerRef.current = window.setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            clearInterval(timerRef.current!);
            timerRef.current = null;
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }

    if (paused && timerRef.current !== null) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    return () => {
      if (timerRef.current !== null) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [paused, timeLeft]);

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
      <div className="flexCenter">Time: {timeLeft}s</div>
      <div className="flexCenter">Points: {currentPlayerScore}</div>
      <button className="navButtonGrey" onClick={togglePause}>
        | |
      </button>

      {paused && <PauseMenu onResume={() => setPaused(false)} />}
    </div>
  );
};

export default Overlay;
