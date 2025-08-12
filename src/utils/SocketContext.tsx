import {createContext, type ReactNode, useCallback, useEffect, useState} from "react";
import io from "socket.io-client";

// Use ReturnType to get the type of what io() returns
type SocketType = ReturnType<typeof io>;

// Define the context type
interface SocketContextType {
    socket: SocketType | null;
    resetConnection: () => void;
}

// Create context with the proper type
export const SocketContext = createContext<SocketContextType | null>(null);

export function SocketProvider({ children }: { children: ReactNode }) {
    const [socket, setSocket] = useState<SocketType | null>(null);
    const [reconnectTrigger, setReconnectTrigger] = useState(0);

    useEffect(() => {
        const newSocket = io("http://localhost:5000", {
            forceNew: true,
            transports: ['websocket'], // Force WebSocket for lowest latency
            timeout: 5000,
            upgrade: false // Skip polling, go straight to WebSocket
        });

        newSocket.on('connect', () => {
            console.log('Socket connected:', newSocket.id);
            setSocket(newSocket);
        });

        newSocket.on('disconnect', () => {
            console.log('Socket disconnected:', newSocket.id);
        });

        return () => {
            newSocket.disconnect();
        };
    }, [reconnectTrigger]);

    const resetConnection = useCallback(() => {
        setSocket(null);
        setReconnectTrigger(prev => prev + 1);
    }, []);

    return (
        <SocketContext.Provider value={{socket, resetConnection}}>
            {children}
        </SocketContext.Provider>
    );
}

