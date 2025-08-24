import { useNavigate } from "react-router-dom";

interface PauseMenuProps {
    onResume: () => void;
    returnToLobby: () => void;
    pausedByName?: string | null;
    onRestart: () => void;
}

function PauseMenu({ onResume, returnToLobby, pausedByName, onRestart }: PauseMenuProps) {
    const navigate = useNavigate();
    return (
        <>
            <div className="w-full flexCenter overlay positionCenter">
                <div className="grid menu gap1em padding1" style={{
                    background: "rgba(35, 35, 35, 0.95)",
                    borderRadius: "20px",
                    border: "2px solid rgba(255, 255, 255, 0.2)",
                    boxShadow: "0 10px 40px rgba(0, 0, 0, 0.5)",
                    color: "white"
                }}>
                    {pausedByName && (
                        <div style={{ textAlign: "center", marginBottom: "1rem", fontWeight: "bold"}}>
                            Game paused by {pausedByName}
                        </div>
                    )}
                    <button className="navButtonGreen" onClick={onResume}>Resume</button>
                    <button className="navButtonGrey" onClick={() => { onRestart() }}>Restart</button>
                    <button className="navButtonGrey" onClick={returnToLobby}>Lobby</button>
                    <button className="navButtonGrey" onClick={() => navigate("/home")}>Main Menu</button>
                </div>
            </div>
        </>
    )
}

export default PauseMenu