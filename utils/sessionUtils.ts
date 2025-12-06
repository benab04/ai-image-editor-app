import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const SESSION_ID_KEY = 'app_session_id';

/**
 * Generate a random 15-character alphanumeric session ID
 */
function generateSessionId(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let sessionId = '';
  for (let i = 0; i < 15; i++) {
    sessionId += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return sessionId;
}

/**
 * Get or create a session ID that persists until browser/app restart
 * Uses localStorage on web and AsyncStorage on native
 */
export async function getOrCreateSessionId(): Promise<string> {
  try {
    if (Platform.OS === 'web') {
      // On web, use localStorage
      if (typeof window !== 'undefined' && window.localStorage) {
        let sessionId = window.localStorage.getItem(SESSION_ID_KEY);
        if (!sessionId || sessionId.length !== 15) {
          sessionId = generateSessionId();
          window.localStorage.setItem(SESSION_ID_KEY, sessionId);
        }
        return sessionId;
      } else {
        // Fallback if localStorage is not available
        return generateSessionId();
      }
    } else {
      // On native, use AsyncStorage
      let sessionId = await AsyncStorage.getItem(SESSION_ID_KEY);
      if (!sessionId || sessionId.length !== 15) {
        sessionId = generateSessionId();
        await AsyncStorage.setItem(SESSION_ID_KEY, sessionId);
      }
      return sessionId;
    }
  } catch (error) {
    console.error('Error getting/creating session ID:', error);
    // Fallback: generate a new session ID if storage fails
    return generateSessionId();
  }
}

/**
 * Clear the session ID (useful for logout or reset)
 */
export async function clearSessionId(): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(SESSION_ID_KEY);
      }
    } else {
      await AsyncStorage.removeItem(SESSION_ID_KEY);
    }
  } catch (error) {
    console.error('Error clearing session ID:', error);
  }
}

/**
 * Get the current session ID without creating a new one
 */
export async function getSessionId(): Promise<string | null> {
  try {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage.getItem(SESSION_ID_KEY);
      }
      return null;
    } else {
      return await AsyncStorage.getItem(SESSION_ID_KEY);
    }
  } catch (error) {
    console.error('Error getting session ID:', error);
    return null;
  }
}

