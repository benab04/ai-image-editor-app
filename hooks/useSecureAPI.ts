import { useEffect, useMemo } from 'react';
import { useSession } from '../contexts/SessionContext';
import { secureAPI } from '../services/SecureAPIService';
import { EncryptionConfig } from '../services/StyleTransferByTextandImageService';

/**
 * Custom hook that combines session management with secure API service
 * Automatically sets the session key when available
 * 
 * @returns The secure API service instance configured with current session key
 * 
 * @example
 * ```typescript
 * function MyComponent() {
 *   const api = useSecureAPI();
 *   const { isHandshakeComplete } = useSession();
 * 
 *   const fetchData = async () => {
 *     if (!isHandshakeComplete) return;
 *     
 *     const data = await api.get('/api/user/profile');
 *     console.log(data);
 *   };
 * 
 *   return <Button onPress={fetchData} title="Fetch" />;
 * }
 * ```
 */
export function useSecureAPI() {
    const { sessionKey, isHandshakeComplete } = useSession();

    // Update the secure API service with the session key when it becomes available
    useEffect(() => {
        if (sessionKey && isHandshakeComplete) {
            secureAPI.setSessionKey(sessionKey);
        } else {
            secureAPI.clearSessionKey();
        }
    }, [sessionKey, isHandshakeComplete]);

    return secureAPI;
}

/**
 * Hook that provides both session state and configured secure API
 * Convenient for components that need both
 * 
 * @example
 * ```typescript
 * function MyComponent() {
 *   const { api, isReady, isLoading, error } = useSecureSession();
 * 
 *   if (isLoading) return <Text>Loading...</Text>;
 *   if (error) return <Text>Error: {error}</Text>;
 *   if (!isReady) return <Text>Session not ready</Text>;
 * 
 *   const handleSubmit = async () => {
 *     const result = await api.post('/api/data', { value: 123 });
 *   };
 * 
 *   return <Button onPress={handleSubmit} title="Submit" />;
 * }
 * ```
 */
export function useSecureSession() {
  const session = useSession();
  const api = useSecureAPI();

  return {
    api,
    isReady: session.isHandshakeComplete && api.isReady(),
    isLoading: session.isLoading,
    error: session.error,
    sessionKey: session.sessionKey,
    sessionId: session.sessionId,
    isDummyMode: session.isDummyMode,
    refreshSession: session.refreshSession,
  };
}

/**
 * Hook that provides encryption configuration for services like StyleTransferByTextandImageService
 * Returns an EncryptionConfig object that can be passed directly to service methods
 * 
 * @example
 * ```typescript
 * function MyComponent() {
 *   const encryptionConfig = useEncryptionConfig();
 * 
 *   const handleStyleTransfer = async () => {
 *     const result = await StyleTransferByTextandImageService.styleTransferByText(
 *       imageUri,
 *       prompt,
 *       encryptionConfig  // Pass encryption config
 *     );
 *   };
 * }
 * ```
 */
export function useEncryptionConfig(): EncryptionConfig {
  const { sessionKey, sessionId, isHandshakeComplete } = useSession();

  // Memoize the config to avoid unnecessary re-renders
  const encryptionConfig = useMemo((): EncryptionConfig => {
    if (!isHandshakeComplete || !sessionKey || !sessionId) {
      return { sessionKey: null, sessionId: null };
    }
    return { sessionKey, sessionId };
  }, [sessionKey, sessionId, isHandshakeComplete]);

  return encryptionConfig;
}

