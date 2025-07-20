import "../styles/uniform.css";
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";

function Solo() {
    return (
            <form method="post" className="grid gap1em">
                <input type="text" placeholder="Name" className="input" />
                <button type="submit" className="navButtonGreen">Start</button>
            </form>
    );
}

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
function getPreviousState(currentState: Option): Option {
    switch (currentState) {
        case 'options':
            return 'chooseGame';
        case 'joinMultiplayer':
        case 'createMultiplayer':
            return 'multi';
        case 'solo':
        case 'multi':
            return 'chooseGame';
        default:
            return 'chooseGame';
    }
}

function HomePage() {
  const navigate = useNavigate();
  const [selectedOption, setSelectedOption] = useState<Option>('chooseGame');

  useEffect(() => {
    if (selectedOption === 'options') {
      navigate("/options");
    } else if (selectedOption === 'multi') {
        navigate("/lobby");
    }
  }, [selectedOption, navigate]);

  const renderContent = () => {
    switch (selectedOption) {
      case 'chooseGame':
        return <ChooseGame setSelectedOption={setSelectedOption} />;
      case 'solo':
        return <Solo />;
      default:
        return null;
    }
  };

  return (
    <div className="w-full flexCenter">
      <div className="grid menu gap1em">
        {renderContent()}

        {selectedOption !== 'chooseGame' && (
          <button
            className="navButtonGrey"
            onClick={() =>
              setSelectedOption(getPreviousState(selectedOption))
            }
          >
            Back
          </button>
        )}

        {selectedOption === 'chooseGame' && (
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
