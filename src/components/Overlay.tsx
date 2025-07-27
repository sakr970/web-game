import { useState } from "react";
import PauseMenu from "./PauseMenu";

function Overlay() {
    const [paused, setPaused] = useState(false);
    const time = localStorage.getItem("gameLength") || 300;
    const points = 0;

    const togglePause = () => {
        setPaused(prev => !prev);
    };

    return (
        <div className="overlay gridColumn">
            <div className="flexCenter">Time: {time}</div>
            <div className="flexCenter">Points: {points}</div>
            <button className="navButtonGrey" onClick={togglePause}>
                | |
            </button>

            {paused && <PauseMenu onResume={() => setPaused(false)} />}
        </div>
    );
}

export default Overlay;
