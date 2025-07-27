import { useNavigate } from "react-router-dom";
function PauseMenu({ onResume }: { onResume: () => void }) {
    const navigate = useNavigate();
    return (
        <>
            <div className="w-full flexCenter overlay positionCenter">
                <div className="grid menu gap1em  padding1 backGroundWhite">
                    <button className="navButtonGreen" onClick={onResume}>Resume</button>
                    <button className="navButtonGrey" onClick={() => navigate("/home")}>Main Menu</button>
                </div>
            </div>
        </>
    )
}

export default PauseMenu