# Encryption & Session Management Guide

## Overview

This app implements end-to-end encryption using X25519 ECDH (Elliptic Curve Diffie-Hellman) key exchange and AES-256-GCM for data encryption.

## Dependencies

Uses Expo-compatible pure JavaScript crypto libraries:
- `tweetnacl` - X25519 key exchange & XSalsa20-Poly1305 authenticated encryption
- `tweetnacl-util` - Base64/UTF8 encoding utilities  
- `expo-crypto` - SHA-256 hashing (built into Expo SDK)

These work in Expo Go without requiring a development build.

## Architecture

### 1. Session Provider (`contexts/SessionContext.tsx`)

The `SessionProvider` wraps the entire app and establishes a secure session on app launch.

**Flow:**
1. App launches → `SessionProvider` mounts
2. Client generates ECDH key pair (Curve25519)
3. Client sends public key to server via `POST /api/v1/auth/handshake`
4. Server responds with its public key
5. Client computes shared secret using server's public key
6. Shared secret is hashed (SHA-256) to derive the 32-byte session key
7. Session key is available throughout the app via `useSession()` hook

**Usage:**
```typescript
import { useSession } from '../contexts/SessionContext';

function MyComponent() {
  const { sessionKey, isHandshakeComplete, isLoading, error, refreshSession } = useSession();

  if (isLoading) {
    return <Text>Establishing secure connection...</Text>;
  }

  if (error) {
    return (
      <View>
        <Text>Error: {error}</Text>
        <Button onPress={refreshSession} title="Retry" />
      </View>
    );
  }

  if (isHandshakeComplete && sessionKey) {
    // Session is ready, use sessionKey for encryption
    return <Text>Secure session established!</Text>;
  }
}
```

### 2. Encryption Utilities (`utils/encryption.ts`)

Helper functions for encrypting and decrypting data using the session key.

#### `encryptData(data, sessionKey)`

Encrypts data using AES-256-GCM.

```typescript
import { encryptData } from '../utils/encryption';
import { useSession } from '../contexts/SessionContext';

const { sessionKey } = useSession();

const sensitiveData = "Secret message";
const encrypted = encryptData(sensitiveData, sessionKey);
// Returns: { encrypted: string, iv: string, authTag: string }
```

#### `decryptData(encryptedData, sessionKey)`

Decrypts data encrypted with `encryptData`.

```typescript
import { decryptData } from '../utils/encryption';

const decrypted = decryptData(encrypted, sessionKey);
// Returns the original string
```

#### `prepareEncryptedPayload(data, sessionKey)`

Convenience function for preparing data to send to the server.

```typescript
import { prepareEncryptedPayload } from '../utils/encryption';
import { useSession } from '../contexts/SessionContext';
import axios from 'axios';

const { sessionKey } = useSession();

const payload = prepareEncryptedPayload({ userId: 123, action: 'save' }, sessionKey);

await axios.post('/api/endpoint', payload);
```

#### `parseEncryptedResponse(payload, sessionKey)`

Decrypts and parses responses from the server.

```typescript
import { parseEncryptedResponse } from '../utils/encryption';

const response = await axios.get('/api/data');
const data = parseEncryptedResponse(response.data, sessionKey);
```

## Configuration

### Backend URL

Set the backend URL using environment variables:

1. Create a `.env` file in the project root:
```env
EXPO_PUBLIC_BACKEND_URL=http://localhost:3000
```

2. For production:
```env
EXPO_PUBLIC_BACKEND_URL=https://api.yourapp.com
```

### Backend Requirements

Your backend must implement the following endpoint:

#### `POST /api/v1/auth/handshake`

**Request:**
```json
{
  "client_public_key": "base64-encoded-client-public-key"
}
```

**Response:**
```json
{
  "server_public_key": "base64-encoded-server-public-key"
}
```

**Backend Implementation Example (Node.js with tweetnacl):**
```javascript
const nacl = require('tweetnacl');
const { encodeBase64, decodeBase64 } = require('tweetnacl-util');
const crypto = require('crypto');

app.post('/api/v1/auth/handshake', (req, res) => {
  const { client_public_key } = req.body;
  
  // Generate server key pair (Curve25519)
  const serverKeyPair = nacl.box.keyPair();
  
  // Decode client public key from base64
  const clientPublicKey = decodeBase64(client_public_key);
  
  // Compute shared secret using scalar multiplication
  const sharedSecret = nacl.scalarMult(serverKeyPair.secretKey, clientPublicKey);
  
  // Derive session key using SHA-256 (same as client)
  const sharedSecretHex = Buffer.from(sharedSecret).toString('hex');
  const sessionKey = crypto.createHash('sha256').update(sharedSecretHex).digest();
  
  // Store sessionKey for this client (e.g., in Redis with session ID)
  // ...
  
  // Send server public key back to client
  res.json({
    server_public_key: encodeBase64(serverKeyPair.publicKey)
  });
});
```

**Encrypting/Decrypting on the backend:**
```javascript
const nacl = require('tweetnacl');
const { encodeBase64, decodeBase64, decodeUTF8, encodeUTF8 } = require('tweetnacl-util');

// Encrypt response
function encryptResponse(data, sessionKey) {
  const nonce = nacl.randomBytes(nacl.secretbox.nonceLength);
  const message = decodeUTF8(JSON.stringify(data));
  const encrypted = nacl.secretbox(message, nonce, sessionKey);
  
  return {
    encrypted_data: encodeBase64(encrypted),
    nonce: encodeBase64(nonce)
  };
}

// Decrypt request
function decryptRequest(payload, sessionKey) {
  const encrypted = decodeBase64(payload.encrypted_data);
  const nonce = decodeBase64(payload.nonce);
  const decrypted = nacl.secretbox.open(encrypted, nonce, sessionKey);
  
  if (!decrypted) throw new Error('Decryption failed');
  return JSON.parse(encodeUTF8(decrypted));
}
```

## Security Features

1. **Perfect Forward Secrecy**: Each app session generates new ephemeral keys
2. **Authenticated Encryption**: XSalsa20-Poly1305 provides both confidentiality and authenticity
3. **Expo Go Compatible**: Uses pure JavaScript implementations (no native modules required)
4. **Strong Cryptography**: 
   - Curve25519 for key exchange (256-bit security)
   - SHA-256 for key derivation
   - XSalsa20-Poly1305 for encryption (NaCl secretbox)
5. **Battle-tested Library**: TweetNaCl is a well-audited, minimal implementation of NaCl

## Example: Complete Usage

```typescript
import React, { useState } from 'react';
import { View, Text, TextInput, Button } from 'react-native';
import { useSession } from '../contexts/SessionContext';
import { prepareEncryptedPayload, parseEncryptedResponse } from '../utils/encryption';
import axios from 'axios';

export default function SecureMessageScreen() {
  const { sessionKey, isHandshakeComplete } = useSession();
  const [message, setMessage] = useState('');
  const [response, setResponse] = useState('');

  const sendSecureMessage = async () => {
    if (!sessionKey) return;

    try {
      // Encrypt and send
      const payload = prepareEncryptedPayload({ message }, sessionKey);
      const res = await axios.post('/api/messages', payload);
      
      // Decrypt response
      const data = parseEncryptedResponse(res.data, sessionKey);
      setResponse(data.reply);
    } catch (error) {
      console.error('Failed to send message:', error);
    }
  };

  if (!isHandshakeComplete) {
    return <Text>Establishing secure connection...</Text>;
  }

  return (
    <View>
      <TextInput
        value={message}
        onChangeText={setMessage}
        placeholder="Enter message"
      />
      <Button title="Send Encrypted" onPress={sendSecureMessage} />
      {response && <Text>Response: {response}</Text>}
    </View>
  );
}
```

## Testing

To test the encryption locally:

1. Set up a test backend server with the `/api/v1/auth/handshake` endpoint
2. Update `.env` with your local server URL
3. Launch the app
4. Check the Encrypt tab to see the session status
5. Use the encryption utilities in your components

## Troubleshooting

### "Failed to establish secure session"

- Check if backend URL is correct in `.env`
- Ensure backend server is running
- Verify backend implements `/api/v1/auth/handshake` correctly
- Check network connectivity

### Session expires or fails

Use the `refreshSession()` function from `useSession()` to re-establish the connection:

```typescript
const { refreshSession } = useSession();

// Retry handshake
await refreshSession();
```

## Notes

- Session keys are stored in memory only (not persisted)
- New session established on each app launch
- Session key is 32 bytes (256 bits)
- All encryption uses authenticated encryption (GCM mode)

