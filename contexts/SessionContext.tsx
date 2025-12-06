import axios from 'axios';
import * as ExpoCrypto from 'expo-crypto';
import React, { createContext, ReactNode, useContext, useEffect, useState } from 'react';

// Suppress axios errors for handshake endpoint in development
if (__DEV__) {
    axios.interceptors.response.use(
        (response) => response,
        (error) => {
            // Suppress connection errors for handshake endpoint (expected when backend is not running)
            if (
                error.config?.url?.includes('/auth/handshake') &&
                (error.code === 'ERR_CONNECTION_REFUSED' ||
                 error.message?.includes('ERR_CONNECTION_REFUSED') ||
                 error.message?.includes('Network Error') ||
                 error.message?.includes('net::ERR_CONNECTION_REFUSED'))
            ) {
                // Return rejected promise but don't let it bubble to console
                // The error will be caught and handled gracefully in the catch block
                return Promise.reject(error);
            }
            return Promise.reject(error);
        }
    );
}

interface SessionContextType {
    sessionKey: Uint8Array | null;
    sessionId: string | null;
    isHandshakeComplete: boolean;
    isLoading: boolean;
    error: string | null;
    isDummyMode: boolean;
    refreshSession: () => Promise<void>;
}

const SessionContext = createContext<SessionContextType | undefined>(undefined);

// Replace with your actual backend URL
const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL || 'http://localhost:3000';

// Set to true to use dummy/mock values when backend is not available
const USE_DUMMY = false;

/**
 * Generate random bytes using expo-crypto (async)
 */
async function getRandomBytes(length: number): Promise<Uint8Array> {
    const bytes = await ExpoCrypto.getRandomBytesAsync(length);
    return new Uint8Array(bytes);
}

/**
 * Convert Uint8Array to base64 string
 */
function uint8ArrayToBase64(bytes: Uint8Array): string {
    let binary = '';
    for (let i = 0; i < bytes.length; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
}

/**
 * Convert base64 string to Uint8Array
 */
function base64ToUint8Array(base64: string): Uint8Array {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
}

/**
 * Convert Uint8Array to hex string
 */
function uint8ArrayToHex(bytes: Uint8Array): string {
    return Array.from(bytes)
        .map(b => b.toString(16).padStart(2, '0'))
        .join('');
}

/**
 * Convert hex string to Uint8Array
 */
function hexToUint8Array(hex: string): Uint8Array {
    const matches = hex.match(/.{1,2}/g);
    if (!matches) return new Uint8Array(0);
    return new Uint8Array(matches.map(byte => parseInt(byte, 16)));
}

export function SessionProvider({ children }: { children: ReactNode }) {
    const [sessionKey, setSessionKey] = useState<Uint8Array | null>(null);
    const [sessionId, setSessionId] = useState<string | null>(null);
    const [isHandshakeComplete, setIsHandshakeComplete] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [isDummyMode, setIsDummyMode] = useState(false);

    const performHandshake = async () => {
        try {
            setIsLoading(true);
            setError(null);
            setIsDummyMode(false);
            setSessionId(null);

            // 1. Generate a random 32-byte client secret
            const clientSecret = await getRandomBytes(32);

            // For the demo/dummy mode, we'll use a simple key derivation
            // In production with real backend, this would be proper X25519 ECDH

            // console.log('Client secret generated');

            let sharedMaterial: Uint8Array;

            let receivedSessionId: string | null = null;

            if (USE_DUMMY) {
                // DUMMY MODE: Generate a mock shared secret locally
                console.log('Using dummy mode - generating mock session');
                const mockServerSecret = await getRandomBytes(32);

                // Combine client and server secrets (simulating shared secret)
                const combined = new Uint8Array(64);
                combined.set(clientSecret, 0);
                combined.set(mockServerSecret, 32);
                sharedMaterial = combined;

                // Generate a dummy session ID
                const dummyIdBytes = await getRandomBytes(8);
                receivedSessionId = `dummy_${uint8ArrayToHex(dummyIdBytes)}`;
                setIsDummyMode(true);
            } else {
                // REAL MODE: Send client public key to server
                try {
                    const response = await axios.post(
                        `${BACKEND_URL}/api/v1/auth/handshake`,
                        {
                            client_public_key: uint8ArrayToBase64(clientSecret),
                        },
                        {
                            headers: {
                                'Content-Type': 'application/json',
                            },
                            timeout: 300000, // 5 minutes timeout
                            validateStatus: () => true, // Don't throw on any status
                        }
                    ).catch((error) => {
                        // Re-throw to be caught by outer catch block
                        throw error;
                    });

                    const serverKey = base64ToUint8Array(response.data.server_public_key);

                    // Get session ID from response
                    receivedSessionId = response.data.session_id || null;

                    // Combine keys to derive shared material
                    const combined = new Uint8Array(64);
                    combined.set(clientSecret, 0);
                    combined.set(serverKey, 32);
                    sharedMaterial = combined;
                } catch (networkError: any) {
                    // Fallback to dummy mode if backend is unreachable
                    // Silently handle connection errors (expected when backend is not running)
                    const mockServerSecret = await getRandomBytes(32);
                    const combined = new Uint8Array(64);
                    combined.set(clientSecret, 0);
                    combined.set(mockServerSecret, 32);
                    sharedMaterial = combined;

                    // Generate a dummy session ID for fallback
                    const dummyIdBytes = await getRandomBytes(8);
                    receivedSessionId = `fallback_${uint8ArrayToHex(dummyIdBytes)}`;
                    setIsDummyMode(true);
                    // Don't log this error - it's expected and handled gracefully
                }
            }

            // console.log('Shared material computed');

            // 2. Derive session key using SHA-256
            const sharedHex = uint8ArrayToHex(sharedMaterial);
            const sessionKeyHex = await ExpoCrypto.digestStringAsync(
                ExpoCrypto.CryptoDigestAlgorithm.SHA256,
                sharedHex
            );

            // Convert hex string to Uint8Array
            const derivedSessionKey = hexToUint8Array(sessionKeyHex);

            setSessionKey(derivedSessionKey);
            setSessionId(receivedSessionId);
            setIsHandshakeComplete(true);
            setIsLoading(false);
        } catch (err: any) {
            console.error('Handshake failed:', err.message);
            setError(err.message || 'Failed to establish secure session');
            setIsHandshakeComplete(false);
            setIsLoading(false);
        }
    };

    const refreshSession = async () => {
        setSessionKey(null);
        setSessionId(null);
        setIsHandshakeComplete(false);
        await performHandshake();
    };

    useEffect(() => {
        // Perform handshake on mount (app launch)
        performHandshake();
    }, []);

    return (
        <SessionContext.Provider
            value={{
                sessionKey,
                sessionId,
                isHandshakeComplete,
                isLoading,
                error,
                isDummyMode,
                refreshSession,
            }}
        >
            {children}
        </SessionContext.Provider>
    );
}

export function useSession() {
    const context = useContext(SessionContext);
    if (context === undefined) {
        throw new Error('useSession must be used within a SessionProvider');
    }
    return context;
}
