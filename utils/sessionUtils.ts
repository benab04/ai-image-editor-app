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

/**
 * Canvas-specific session ID management
 * This session ID is generated when entering canvas-editor and cleared when leaving
 */
const CANVAS_SESSION_ID_KEY = 'canvas_session_id';

/**
 * Generate a new 15-character canvas session ID
 */
export function generateCanvasSessionId(): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
  let sessionId = '';
  for (let i = 0; i < 15; i++) {
    sessionId += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return sessionId;
}

/**
 * Get or create a canvas session ID
 * This is separate from the general session ID and is cleared when leaving canvas
 */
export async function getOrCreateCanvasSessionId(): Promise<string> {
  try {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.localStorage) {
        let sessionId = window.localStorage.getItem(CANVAS_SESSION_ID_KEY);
        if (!sessionId || sessionId.length !== 15) {
          sessionId = generateCanvasSessionId();
          window.localStorage.setItem(CANVAS_SESSION_ID_KEY, sessionId);
        }
        return sessionId;
      } else {
        return generateCanvasSessionId();
      }
    } else {
      let sessionId = await AsyncStorage.getItem(CANVAS_SESSION_ID_KEY);
      if (!sessionId || sessionId.length !== 15) {
        sessionId = generateCanvasSessionId();
        await AsyncStorage.setItem(CANVAS_SESSION_ID_KEY, sessionId);
      }
      return sessionId;
    }
  } catch (error) {
    console.error('Error getting/creating canvas session ID:', error);
    return generateCanvasSessionId();
  }
}

/**
 * Clear the canvas session ID (called when leaving canvas-editor)
 */
export async function clearCanvasSessionId(): Promise<void> {
  try {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(CANVAS_SESSION_ID_KEY);
      }
    } else {
      await AsyncStorage.removeItem(CANVAS_SESSION_ID_KEY);
    }
  } catch (error) {
    console.error('Error clearing canvas session ID:', error);
  }
}

/**
 * Get the current canvas session ID without creating a new one
 */
export async function getCanvasSessionId(): Promise<string | null> {
  try {
    if (Platform.OS === 'web') {
      if (typeof window !== 'undefined' && window.localStorage) {
        return window.localStorage.getItem(CANVAS_SESSION_ID_KEY);
      }
      return null;
    } else {
      return await AsyncStorage.getItem(CANVAS_SESSION_ID_KEY);
    }
  } catch (error) {
    console.error('Error getting canvas session ID:', error);
    return null;
  }
}

