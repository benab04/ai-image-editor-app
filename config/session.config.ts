/**
 * Session and Encryption Configuration
 */

export const SessionConfig = {
    /**
     * Backend API URL - should be set via environment variable
     * For local development:
     * - Android Emulator: use 10.0.2.2 instead of localhost
     * - iOS Simulator: use localhost or your machine's IP
     */
    backendUrl: process.env.EXPO_PUBLIC_BACKEND_URL || 'http://localhost:3000',

    /**
     * Handshake endpoint path
     */
    handshakeEndpoint: '/api/v1/auth/handshake',

    /**
     * Request timeout in milliseconds
     */
    timeout: 180000, // 3 minutes

    /**
     * Retry configuration
     */
    retry: {
        enabled: true,
        maxAttempts: 3,
        delayMs: 1000,
    },

    /**
     * Encryption algorithm
     */
    encryption: {
        algorithm: 'xsalsa20-poly1305', // NaCl secretbox
        keyDerivation: 'sha256',
        curve: 'curve25519', // NaCl box keypair
    },

    /**
     * Logging configuration
     */
    logging: {
        enabled: __DEV__, // Only log in development
        logHandshake: true,
        logEncryption: false, // Set to true for debugging encryption
    },
};

export default SessionConfig;

