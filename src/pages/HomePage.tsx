import "../styles/uniform.css";
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import {useSocket} from "../utils/SocketContext.tsx";

type Option = 'chooseGame' | 'solo' | 'multi' | 'options' | 'joinMultiplayer' | 'createMultiplayer';

function ChooseGame({
    setSelectedOption
}: {
    setSelectedOption: (option: Option) => void;
}) {
    return (
        <>
            <button
                className="navButtonGreen"
                onClick={() => setSelectedOption("solo")}
            >
                Solo
            </button>
            <button
                className="navButtonGreen"
                onClick={() => setSelectedOption('multi')}
            >
                Multi
            </button>
        </>
    );
}

function HomePage() {
    const navigate = useNavigate();
    const [selectedOption, setSelectedOption] = useState<Option>('chooseGame');
    const { resetConnection } = useSocket();

    useEffect(() => {
        if (selectedOption === 'options') {
            navigate("/options");
        } else if (selectedOption === 'multi') {
            navigate("/lobby");
        } else if (selectedOption === 'solo') {
            navigate("/solo");
        }
    }, [selectedOption, navigate]);

    useEffect(() => {
        // Only reset connection when explicitly requested via URL parameter
        const urlParams = new URLSearchParams(window.location.search);
        if (urlParams.get('reset') === 'true') {
            resetConnection();
            // Clean up URL parameter
            window.history.replaceState({}, '', window.location.pathname);
        }
    }, [resetConnection]);


    const renderContent = () => {
        if (selectedOption === 'chooseGame') {
            return <ChooseGame setSelectedOption={setSelectedOption} />;
        }
        return null;
    };

    return (
        <div className="w-full flexCenter">
            <div className="grid menu gap1em">
                {renderContent()}
                    <button
                        className="navButtonGrey"
                        onClick={() => setSelectedOption('options')}
                    >
                        Options
                    </button>
            </div>
        </div>
    );
}

export default HomePage;
