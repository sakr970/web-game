import { useState } from "react";
import { useNavigate } from "react-router-dom";
function Solo() {
    const navigate = useNavigate();
    const [name, setName] = useState(() => localStorage.getItem("name") || "");
    return (
        <div className="w-full flexCenter">
            <div className="grid menu gap1em">
                <form method="post" className="grid gap1em">
                    <input
                        type="text"
                        placeholder="Name"
                        className="input"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                    />
                    <button type="submit" className="navButtonGreen">Start</button>
                </form>
                <button
                    className="navButtonGrey"
                    onClick={() =>
                        navigate("/home")
                    }
                >
                    Back
                </button>
            </div>
        </div>
    );
}

export default Solo