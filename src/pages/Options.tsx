import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";

const DEFAULT_SIZE = parseInt(import.meta.env.VITE_FONT_SIZE_DEFAULT) || 20;
const GAME_LENGTH = parseInt(import.meta.env.VITE_GAME_LENGTH_SECONDS) || 900;

function Options() {
  const navigate = useNavigate();

  const [fontSize, setFontSize] = useState(() => {
    const stored = localStorage.getItem("fontSize");
    return stored ? parseInt(stored) : DEFAULT_SIZE;
  });

  const [name, setName] = useState(() => localStorage.getItem("name") || "");
  const [gameLength, setGameLength] = useState(() => {
    const stored = localStorage.getItem("gameLength");
    return stored ? parseInt(stored) : GAME_LENGTH;
  });

  useEffect(() => {
    document.documentElement.style.setProperty('--global-font-size', `${fontSize}px`);
    localStorage.setItem("fontSize", fontSize.toString());
  }, [fontSize]);

  useEffect(() => {
    localStorage.setItem("name", name);
  }, [name]);

  useEffect(() => {
    localStorage.setItem("gameLength", gameLength.toString());
  }, [gameLength]);

  const increaseFont = () => setFontSize(prev => Math.min(prev + 2, 40));
  const decreaseFont = () => setFontSize(prev => Math.max(prev - 2, 12));

  return (
    <div className="w-full flexCenter">
      <div className="grid menu gap1em">
        <div className="flexCenter">Font Size: {fontSize}</div>
        <div className="gridColumn">
          <button className="navButtonGrey" onClick={decreaseFont}>
            Decrease Font
          </button>
          <button className="navButtonGreen" onClick={increaseFont}>
            Increase Font
          </button>
        </div>
        <div className="grid">
        <label htmlFor="name" className="flexCenter">Name</label>
        <input
          type="text"
          placeholder="Name"
          className="input"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        </div>
        <div className="grid">
        <label htmlFor="name" className="flexCenter">Game Length</label>
        <input
          type="number"
          placeholder="Game length"
          className="input"
          value={gameLength}
          min="1"
          onChange={(e) => setGameLength(parseInt(e.target.value))}
        />
        </div>
        <button className="navButtonGrey" onClick={() => navigate(-1)}>
          Back
        </button>
      </div>
    </div>
  );
}

export default Options;
