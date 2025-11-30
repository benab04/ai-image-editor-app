// services/EncryptionService.ts
import { chacha20poly1305 } from '@noble/ciphers/chacha.js';
import { base64 } from '@scure/base';
import * as Random from 'expo-crypto';
import 'fast-text-encoding'; // Polyfill for TextEncoder/Decoder

/**
 * Helper to ensure we have a proper Uint8Array
 */
function toUint8Array(data: any): Uint8Array {
    if (data instanceof Uint8Array) {
        return data;
    }
    if (Array.isArray(data)) {
        return new Uint8Array(data);
    }
    if (data && typeof data === 'object') {
        const length = data.length || Object.keys(data).filter(k => !isNaN(Number(k))).length;
        const arr = new Uint8Array(length);
        for (let i = 0; i < length; i++) {
            arr[i] = data[i];
        }
        return arr;
    }
    throw new Error(`Cannot convert to Uint8Array: ${typeof data}`);
}

/**
 * Encrypt payload using ChaCha20-Poly1305
 * Matches the backend's decrypt_request function
 */
export async function encryptPayload(data: any, sessionKey: Uint8Array) {
    // Validate session key
    if (!sessionKey || (Array.isArray(sessionKey) ? sessionKey.length : sessionKey?.length) !== 32) {
        throw new Error(`Invalid session key: length=${sessionKey?.length ?? 'undefined'}`);
    }

    // 1. Serialize Data
    const plaintext = typeof data === 'string' ? data : JSON.stringify(data);
    const encoder = new TextEncoder();
    const plaintextBytes = encoder.encode(plaintext);

    // 2. Generate Nonce (12 bytes)
    const nonce = new Uint8Array(await Random.getRandomBytesAsync(12));

    // 3. Ensure key is proper Uint8Array
    const keyBytes = toUint8Array(sessionKey);

    // 4. Encrypt (Output contains Ciphertext + Auth Tag)
    const chacha = chacha20poly1305(keyBytes, nonce);
    const ciphertextWithTag = chacha.encrypt(plaintextBytes);

    // 5. Return Base64 encoded
    return {
        encrypted_data: base64.encode(ciphertextWithTag),
        nonce: base64.encode(nonce),
    };
}

/**
 * Decrypt response using ChaCha20-Poly1305
 * Matches the backend's encrypt_response function
 */
export function decryptPayload(
    encryptedResponse: { encrypted_data: string; nonce: string },
    sessionKey: Uint8Array
): any {
    // Validate session key
    if (!sessionKey || (Array.isArray(sessionKey) ? sessionKey.length : sessionKey?.length) !== 32) {
        throw new Error(`Invalid session key: length=${sessionKey?.length ?? 'undefined'}`);
    }

    try {
        // 1. Decode base64 encoded data
        const ciphertextWithTag = base64.decode(encryptedResponse.encrypted_data);
        const nonce = base64.decode(encryptedResponse.nonce);

        // 2. Ensure key is proper Uint8Array
        const keyBytes = toUint8Array(sessionKey);

        // 3. Decrypt using ChaCha20-Poly1305
        const chacha = chacha20poly1305(keyBytes, nonce);
        const decryptedBytes = chacha.decrypt(ciphertextWithTag);

        // 4. Convert to string
        const decoder = new TextDecoder();
        const decryptedString = decoder.decode(decryptedBytes);

        // 5. Parse as JSON (backend sends JSON)
        try {
            return JSON.parse(decryptedString);
        } catch {
            // If not valid JSON, return as string
            return decryptedString;
        }
    } catch (error: any) {
        console.error('Decryption failed:', error.message);
        throw new Error(`Failed to decrypt response: ${error.message}`);
    }
}

/**
 * Check if a response is encrypted (has the encryption fields)
 */
export function isEncryptedResponse(response: any): boolean {
    return response &&
        typeof response === 'object' &&
        'encrypted_data' in response &&
        'nonce' in response;
}

/**
 * Utility to convert session key to hex string for display
 */
export function sessionKeyToHex(sessionKey: Uint8Array): string {
    return Array.from(toUint8Array(sessionKey))
        .map(b => b.toString(16).padStart(2, '0'))
        .join('');
}