import React from "react";
import { useNavigate } from "react-router-dom";
import type { Player } from "../types";
import '../styles/GameOverOverlay.css'

interface GameOverOverlayProps {
    winner: string | null;
    players: Player[];
    onReturnToLobby?: () => void;
    onQuit?: () => void;
    currentPlayerId?: string;
    isMultiplayer?: boolean;
}

const GameOverOverlay: React.FC<GameOverOverlayProps> = ({ 
    winner, 
    players, 
    onReturnToLobby,
    currentPlayerId,
    isMultiplayer = false
}) => {
    const navigate = useNavigate();
    
    // Sort players by score
    const sortedPlayers = [...players].sort((a, b) => b.score - a.score);
    
    // Check if current player is host
    const currentPlayer = players.find(p => p.id === currentPlayerId);
    const isHost = currentPlayer?.isHost || false;
    
    
    const handleReturnToLobby = () => {
        if (onReturnToLobby) {
            onReturnToLobby();
        } else {
            // Fallback navigation
            navigate('/home');
        }
    };

    const handleQuitToHome = () => {
        navigate('/home');
    };

    return (
        <div className="game-over-overlay">
            <div className="game-over-content">
                <h1 className="game-over-title">Game Over!</h1>

                {winner && (
                    <div className="winner-announcement">
                        <div className="winner-trophy">🏆</div>
                        <div className="winner-text">
                            <div className="winner-label">Winner</div>
                            <div className="winner-name">{winner}</div>
                        </div>
                        <div className="winner-trophy">🏆</div>
                    </div>
                )}

                <div className="final-scores">
                    <h3>Final Scores</h3>
                    <div className="scores-list">
                        {sortedPlayers.map((player, index) => (
                            <div
                                key={player.id}
                                className={`score-item ${index === 0 ? 'winner' : ''} ${!player.isAlive ? 'eliminated' : ''}`}
                            >
                                <span className="rank">#{index + 1}</span>
                                <span className="player-name">{player.name}</span>
                                <span className="player-score">{player.score} pts</span>
                                {!player.isAlive && <span className="status">(Eliminated)</span>}
                            </div>
                        ))}
                    </div>
                </div>

                <div className="game-over-actions">
                    {isMultiplayer ? (
                        // Multiplayer game over actions
                        <>
                            {isHost ? (
                                // Host controls
                                <>
                                    <button onClick={handleReturnToLobby} className="btn-primary w-full">
                                        Return to Lobby
                                    </button>
                                    <button onClick={handleQuitToHome} className="btn-secondary w-full">
                                        Quit to Home
                                    </button>
                                </>
                            ) : (
                                // Non-host UI
                                <>
                                    <p className="waiting-message">Waiting for host to return to lobby...</p>
                                    <button onClick={handleQuitToHome} className="btn-secondary">
                                        Quit to Home
                                    </button>
                                </>
                            )}
                        </>
                    ) : (
                        // Single player game over actions
                        <>
                            <button onClick={() => window.location.reload()} className="btn-primary">
                                Play Again
                            </button>
                            <button onClick={handleQuitToHome} className="btn-secondary">
                                Quit to Home
                            </button>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
};

export default GameOverOverlay;