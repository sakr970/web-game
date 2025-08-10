import { useRef, useCallback, useEffect } from "react";
import type { Player, Position } from "../types";

interface InterpolationBuffer {
    playerId: string;
    states: Array<{
        state: Player;
        timestamp: number;
    }>;
    currentInterpolation: {
        from: Player | null;
        to: Player | null;
        startTime: number;
        duration: number;
    };
}

interface UseInterpolationProps {
    interpolationDelay?: number; // How far behind real-time to render (ms)
    bufferSize?: number; // Max states to keep in buffer
}

export function useInterpolation({
                                     interpolationDelay = 20, // 20ms behind for smooth interpolation (minimal lag)
                                     bufferSize = 10,
                                 }: UseInterpolationProps = {}) {
    const buffers = useRef<Map<string, InterpolationBuffer>>(new Map());
    const renderTime = useRef<number>(0);
    const lastUpdateTime = useRef<number>(Date.now());

    // Initialize buffer for a player
    const initializeBuffer = useCallback((playerId: string) => {
        if (!buffers.current.has(playerId)) {
            buffers.current.set(playerId, {
                playerId,
                states: [],
                currentInterpolation: {
                    from: null,
                    to: null,
                    startTime: 0,
                    duration: 0,
                },
            });
        }
    }, []);

    // Add state to interpolation buffer
    const addState = useCallback(
        (player: Player, timestamp: number) => {
            initializeBuffer(player.id);
            const buffer = buffers.current.get(player.id)!;

            // Add new state to buffer
            buffer.states.push({ state: { ...player }, timestamp });

            // Sort by timestamp
            buffer.states.sort((a, b) => a.timestamp - b.timestamp);

            // Keep buffer size limited
            if (buffer.states.length > bufferSize) {
                buffer.states = buffer.states.slice(-bufferSize);
            }
        },
        [bufferSize, initializeBuffer]
    );

    // Linear interpolation for position
    const lerpPosition = useCallback(
        (from: Position, to: Position, alpha: number): Position => {
            alpha = Math.max(0, Math.min(1, alpha)); // Clamp between 0 and 1
            return {
                x: from.x + (to.x - from.x) * alpha,
                y: from.y + (to.y - from.y) * alpha,
            };
        },
        []
    );

    // Interpolate snake body
    const interpolateSnakeBody = useCallback(
        (fromBody: Position[], toBody: Position[], alpha: number): Position[] => {
            const result: Position[] = [];
            const maxLength = Math.max(fromBody.length, toBody.length);

            for (let i = 0; i < maxLength; i++) {
                if (i < fromBody.length && i < toBody.length) {
                    // Both bodies have this segment - interpolate
                    result.push(lerpPosition(fromBody[i], toBody[i], alpha));
                } else if (i < toBody.length) {
                    // New segment appeared - fade in
                    result.push(toBody[i]);
                }
                // If only in fromBody, we're shrinking - let it disappear
            }

            return result;
        },
        [lerpPosition]
    );

    // Get interpolated state for a player at current render time
    const getInterpolatedState = useCallback(
        (playerId: string, currentTime: number): Player | null => {
            const buffer = buffers.current.get(playerId);
            if (!buffer || buffer.states.length === 0) {
                return null;
            }

            // Calculate render time (slightly in the past for interpolation)
            const targetTime = currentTime - interpolationDelay;

            // Find the two states to interpolate between
            let fromState: Player | null = null;
            let toState: Player | null = null;
            let fromTime = 0;
            let toTime = 0;

            for (let i = 0; i < buffer.states.length - 1; i++) {
                if (
                    buffer.states[i].timestamp <= targetTime &&
                    buffer.states[i + 1].timestamp >= targetTime
                ) {
                    fromState = buffer.states[i].state;
                    toState = buffer.states[i + 1].state;
                    fromTime = buffer.states[i].timestamp;
                    toTime = buffer.states[i + 1].timestamp;
                    break;
                }
            }

            // If we couldn't find states to interpolate between
            if (!fromState || !toState) {
                // Use the latest state we have if render time is ahead
                if (buffer.states.length > 0) {
                    const lastState = buffer.states[buffer.states.length - 1];
                    if (lastState.timestamp <= targetTime) {
                        // Extrapolate slightly if needed (but limit it)
                        const timeDiff = targetTime - lastState.timestamp;
                        if (timeDiff < 200) {
                            // Max 200ms extrapolation
                            return lastState.state;
                        }
                    }
                    // Too far ahead or behind, return latest known state
                    return lastState.state;
                }
                return null;
            }

            // Calculate interpolation alpha
            const duration = toTime - fromTime;
            const elapsed = targetTime - fromTime;
            const alpha = duration > 0 ? elapsed / duration : 0;

            // Don't interpolate if player died
            if (!fromState.isAlive || !toState.isAlive) {
                return toState;
            }

            // Interpolate the player state
            const interpolated: Player = {
                ...toState, // Use latest non-position data
                snakeBody: interpolateSnakeBody(
                    fromState.snakeBody,
                    toState.snakeBody,
                    alpha
                ),
                position: lerpPosition(
                    fromState.position || fromState.snakeBody[0],
                    toState.position || toState.snakeBody[0],
                    alpha
                ),
                posX: 0, // Will be set below
                posY: 0, // Will be set below
            };

            // Update posX and posY based on interpolated position
            if (interpolated.position) {
                interpolated.posX = Math.round(interpolated.position.x);
                interpolated.posY = Math.round(interpolated.position.y);
            }

            return interpolated;
        },
        [interpolationDelay, interpolateSnakeBody, lerpPosition]
    );

    // Get all interpolated states
    const getAllInterpolatedStates = useCallback(
        (players: Player[], currentPlayerId: string): Player[] => {
            const currentTime = Date.now();
            const result: Player[] = [];

            for (const player of players) {
                if (player.id === currentPlayerId) {
                    // Don't interpolate current player (use prediction instead)
                    result.push(player);
                } else {
                    // Interpolate other players
                    const interpolated = getInterpolatedState(player.id, currentTime);
                    result.push(interpolated || player);
                }
            }

            return result;
        },
        [getInterpolatedState]
    );

    // Clean up old states periodically
    const cleanupOldStates = useCallback(() => {
        const currentTime = Date.now();
        const cutoffTime = currentTime - interpolationDelay - 1000; // Keep 1 second of history

        for (const buffer of buffers.current.values()) {
            buffer.states = buffer.states.filter(
                (state) => state.timestamp > cutoffTime
            );
            // Remove empty buffers to prevent memory leaks
            if (buffer.states.length === 0) {
                buffers.current.delete(buffer.playerId);
            }
        }
    }, [interpolationDelay]);

    // Smooth position update for visual rendering
    const smoothPosition = useCallback(
        (
            current: Position,
            target: Position,
            deltaTime: number,
            speed: number = 10
        ): Position => {
            const t = Math.min(1, deltaTime * speed);
            return lerpPosition(current, target, t);
        },
        [lerpPosition]
    );

    // Calculate smooth render position for cell-based movement
    const getCellRenderPosition = useCallback(
        (gridPosition: Position, smoothOffset: Position): Position => {
            return {
                x: gridPosition.x + smoothOffset.x,
                y: gridPosition.y + smoothOffset.y,
            };
        },
        []
    );

    // Update render time
    const updateRenderTime = useCallback(() => {
        const now = Date.now();
        const deltaTime = now - lastUpdateTime.current;
        lastUpdateTime.current = now;
        renderTime.current = now - interpolationDelay;
        return deltaTime;
    }, [interpolationDelay]);

    // Cleanup effect - run during idle time instead of fixed intervals
    useEffect(() => {
        let cleanupScheduled = false;
        
        const scheduleCleanup = () => {
            if (cleanupScheduled) return;
            cleanupScheduled = true;
            
            // Use requestIdleCallback if available, otherwise use requestAnimationFrame
            if ('requestIdleCallback' in window) {
                (window as Window & {requestIdleCallback?: (callback: () => void) => void}).requestIdleCallback?.(() => {
                    cleanupOldStates();
                    cleanupScheduled = false;
                });
            } else {
                requestAnimationFrame(() => {
                    cleanupOldStates();
                    cleanupScheduled = false;
                });
            }
        };
        
        // Schedule cleanup every few seconds, but only during idle time
        const interval = setInterval(scheduleCleanup, 3000);
        return () => clearInterval(interval);
    }, [cleanupOldStates]);

    return {
        addState,
        getInterpolatedState,
        getAllInterpolatedStates,
        smoothPosition,
        getCellRenderPosition,
        updateRenderTime,
        lerpPosition,
        interpolateSnakeBody,
    };
}

// Helper function for easing
export function easeInOutQuad(t: number): number {
    return t < 0.5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
}

// Helper function for cubic interpolation (smoother than linear)
export function cubicInterpolation(
    p0: number,
    p1: number,
    p2: number,
    p3: number,
    t: number
): number {
    const a = -0.5 * p0 + 1.5 * p1 - 1.5 * p2 + 0.5 * p3;
    const b = p0 - 2.5 * p1 + 2 * p2 - 0.5 * p3;
    const c = -0.5 * p0 + 0.5 * p2;
    const d = p1;

    return a * t * t * t + b * t * t + c * t + d;
}