import "../styles/uniform.css";
import { useState } from "react";

function Options() {
    return <div>List of options</div>;
}

function Multi({
    setSelectedOption
}: {
    setSelectedOption: (option: Option) => void;
}) {
    return <>
        <button className="navButtonGreen" onClick={() => setSelectedOption('joinMultiplayer')}>Join by Code</button>
        <button className="navButtonGreen" onClick={() => setSelectedOption('createMultiplayer')}>Create Room</button>
    </>
}

function Solo() {
    return <input type="text" placeholder="Name" className="input" />;
}

type Option = 'home' | 'chooseGame' | 'solo' | 'multi' | 'options' | 'joinMultiplayer' | 'createMultiplayer';

function ChooseGame({
    setSelectedOption
}: {
    setSelectedOption: (option: Option) => void;
}) {
    return (
        <>
            <button
                className="navButtonGreen"
                onClick={() => setSelectedOption('solo')}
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
function JoinMultiplayer() {
    return (
        <>
        <form method="post" className="grid gap1em">
            <input type="text" placeholder="Room Name" className="input" />
            <input type="text" placeholder="Name" className="input" />
            <button type="submit" className="navButtonGreen">Join</button>
        </form>
        </>
    );
}
function CreateMultiplayer() {
    return (
        <>
        <form method="post" className="grid gap1em">
            <input type="text" placeholder="Room Name" className="input" />
            <input type="text" placeholder="Name" className="input"/>
            <button type="submit" className="navButtonGreen">Create</button>
        </form>
        </>
    );
}
function getPreviousState(currentState: Option): Option {
    switch (currentState) {
        case 'chooseGame':
        case 'options':
            return 'home';
        case 'joinMultiplayer':
        case 'createMultiplayer':
            return 'multi';
        case 'solo':
        case 'multi':
            return 'chooseGame';
        default:
            return 'home';
    }
}

function HomePage() {
    const [selectedOption, setSelectedOption] = useState<Option>('home');

    const renderContent = () => {
        switch (selectedOption) {
            case 'home':
                return (
                    <button
                        className="navButtonGreen"
                        onClick={() => setSelectedOption('chooseGame')}
                    >
                        Start
                    </button>
                );
            case 'chooseGame':
                return (
                    <ChooseGame
                        setSelectedOption={setSelectedOption}
                    />
                );
            case 'options':
                return <Options />;
            case 'solo':
                return <Solo />;
            case 'multi':
                return <Multi setSelectedOption={setSelectedOption} />;
            case 'joinMultiplayer':
                return <JoinMultiplayer/>;
            case 'createMultiplayer':
                return <CreateMultiplayer />;
            default:
                return null;
        }
    };

    return (
        <div className="w-full flexCenter">
            <div className="grid menu gap1em">
                {renderContent()}

                {selectedOption !== 'home' && (
                    <button
                        className="navButtonGrey"
                        onClick={() => setSelectedOption(getPreviousState(selectedOption))}
                    >
                        Back
                    </button>
                )}

                {selectedOption === 'home' && (
                    <button
                        className="navButtonGrey"
                        onClick={() => setSelectedOption('options')}
                    >
                        Options
                    </button>
                )}
            </div>
        </div>
    );
}

export default HomePage;
