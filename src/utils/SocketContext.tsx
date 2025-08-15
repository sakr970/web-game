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
        // Use relative URL in development to leverage Vite proxy
        const socketUrl = import.meta.env.DEV ? "/" : "http://localhost:5000";
        
        const newSocket = io(socketUrl, {
            forceNew: true,
            transports: ['websocket'],
            timeout: 5000,
            upgrade: false,
            path: '/socket.io/'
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

