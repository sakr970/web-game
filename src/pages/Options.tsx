import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { CONFIG } from "../constants";
import { audioManager } from '../utils/AudioManager';

const DEFAULT_SIZE = CONFIG.FONT_SIZE_DEFAULT;
const GAME_LENGTH = CONFIG.GAME_LENGTH_SECONDS;

function Options() {
  const navigate = useNavigate();

  const [fontSize, setFontSize] = useState(() => {
    const stored = localStorage.getItem("fontSize");
    return stored ? parseInt(stored) : DEFAULT_SIZE;
  });

  const [name, setName] = useState(() => localStorage.getItem("name") || "");
  {/*
  const [gameLength, setGameLength] = useState(() => {
    const stored = localStorage.getItem("gameLength");
    return stored ? parseInt(stored) : GAME_LENGTH;
  });
*/}
  const [bgVolume, setBgVolume] = useState(() => {
    const stored = localStorage.getItem("bgVolume");
    return stored ? parseFloat(stored) : 0.5;
  });

  const [effectsVolume, setEffectsVolume] = useState(() => {
    const stored = localStorage.getItem("effectsVolume");
    return stored ? parseFloat(stored) : 0.5;
  });

  useEffect(() => {
    document.documentElement.style.setProperty('--global-font-size', `${fontSize}px`);
    localStorage.setItem("fontSize", fontSize.toString());
  }, [fontSize]);

  useEffect(() => {
    localStorage.setItem("name", name);
  }, [name]);
{/*
  useEffect(() => {
    localStorage.setItem("gameLength", gameLength.toString());
  }, [gameLength]);
*/}
  useEffect(() => {
    localStorage.setItem("bgVolume", bgVolume.toString());
    audioManager.setBackgroundVolume(bgVolume);
  }, [bgVolume]);

  useEffect(() => {
    localStorage.setItem("effectsVolume", effectsVolume.toString());
  }, [effectsVolume]);

  const increaseFont = () => setFontSize(prev => Math.min(prev + 2, 20));
  const decreaseFont = () => setFontSize(prev => Math.max(prev - 2, 6));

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
        {/*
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
        */}
        <div className="grid">
          <label className="flexCenter">Background Volume: {Math.round(bgVolume * 100)}%</label>
          <input
            type="range"
            min="0"
            max="1"
            step="0.01"
            value={bgVolume}
            onChange={(e) => setBgVolume(parseFloat(e.target.value))}
          />
        </div>

        <div className="grid">
          <label className="flexCenter">Effects Volume: {Math.round(effectsVolume * 100)}%</label>
          <input
            type="range"
            min="0"
            max="1"
            step="0.01"
            value={effectsVolume}
            onChange={(e) => setEffectsVolume(parseFloat(e.target.value))}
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
