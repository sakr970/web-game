import { useEffect } from "react";
import { audioManager } from "../utils/AudioManager";
import { useLocation } from "react-router-dom";

export default function GlobalMusic() {
    const location = useLocation();
    useEffect(() => {

        if (location.pathname === "/game") {
            audioManager.stopBackgroundMusic();
            return;
        }

        const handleFirstInteraction = () => {
            audioManager.playBackgroundMusic("/sound/gameBackground.mp3", true);
            audioManager.unmuteBackground();
            document.removeEventListener("click", handleFirstInteraction);
            document.removeEventListener("keydown", handleFirstInteraction);
        };

        document.addEventListener("click", handleFirstInteraction);
        document.addEventListener("keydown", handleFirstInteraction);

        return () => {
            document.removeEventListener("click", handleFirstInteraction);
            document.removeEventListener("keydown", handleFirstInteraction);
        };
    }, [location.pathname]);


    return null;
}
