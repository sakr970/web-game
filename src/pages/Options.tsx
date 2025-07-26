import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { CONFIG } from "../constants";

const DEFAULT_SIZE = CONFIG.FONT_SIZE_DEFAULT;

function Options() {
  const [fontSize, setFontSize] = useState(() => {
    const stored = localStorage.getItem("fontSize");
    return stored ? parseInt(stored) : DEFAULT_SIZE;
  });

  const navigate = useNavigate();
  const increaseFont = () => setFontSize((prev) => Math.min(prev + 2, 40));
  const decreaseFont = () => setFontSize((prev) => Math.max(prev - 2, 12));

  useEffect(() => {
    document.documentElement.style.setProperty(
      "--global-font-size",
      `${fontSize}px`
    );
    localStorage.setItem("fontSize", fontSize.toString());
  }, [fontSize]);

  return (
    <div className="w-full flexCenter">
      <div className="grid menu gap1em">
        <div className="gridColumn">
          <button className="navButtonGrey" onClick={decreaseFont}>
            Decrease Font
          </button>
          <button className="navButtonGreen" onClick={increaseFont}>
            Increase Font
          </button>
        </div>
        <button className="navButtonGrey" onClick={() => navigate(-1)}>
          Back
        </button>
      </div>
    </div>
  );
}

export default Options;
