# Session Provider & Encryption - Quick Reference

## 🔐 Overview

Your app now has end-to-end encryption using X25519 ECDH for key exchange and AES-256-GCM for data encryption. A secure session is established automatically on app launch.

## 📦 Dependencies

Uses pure JavaScript crypto libraries (Expo Go compatible):
- `tweetnacl` - X25519 key exchange & XSalsa20-Poly1305 encryption
- `tweetnacl-util` - Base64/UTF8 encoding utilities
- `expo-crypto` - SHA-256 hashing (built into Expo)

## 📁 Files Created

### Core Components
- **`contexts/SessionContext.tsx`** - Session provider with ECDH handshake
- **`utils/encryption.ts`** - Encryption/decryption utilities
- **`services/SecureAPIService.ts`** - API service with automatic encryption
- **`hooks/useSecureAPI.ts`** - React hooks for easy integration

### Examples & Documentation
- **`components/examples/SecureMessageExample.tsx`** - Complete usage example
- **`docs/ENCRYPTION_GUIDE.md`** - Detailed documentation
- **`app/(tabs)/encrypt.tsx`** - Live session status display

## 🚀 Quick Start

### 1. Configure Backend URL

Create a `.env` file:
```env
EXPO_PUBLIC_BACKEND_URL=http://your-backend-url:3000
```

### 2. Use in Components

#### Option A: Simple Hook (Recommended)
```typescript
import { useSecureSession } from '../hooks/useSecureAPI';

function MyComponent() {
  const { api, isReady, isLoading, error } = useSecureSession();

  const sendData = async () => {
    if (!isReady) return;
    
    const result = await api.post('/api/endpoint', { 
      data: 'your data' 
    });
    console.log(result);
  };

  if (isLoading) return <Text>Loading...</Text>;
  if (error) return <Text>Error: {error}</Text>;
  
  return <Button onPress={sendData} title="Send" />;
}
```

#### Option B: Direct Context Access
```typescript
import { useSession } from '../contexts/SessionContext';
import { encryptData, decryptData } from '../utils/encryption';

function MyComponent() {
  const { sessionKey, isHandshakeComplete } = useSession();

  const encrypt = () => {
    if (!sessionKey) return;
    const encrypted = encryptData('secret message', sessionKey);
    console.log(encrypted);
  };
}
```

## 📡 API Methods

The `SecureAPIService` provides encrypted HTTP methods:

```typescript
// POST request
await api.post('/endpoint', { key: 'value' });

// GET request
await api.get('/endpoint', { param: 'value' });

// PUT request
await api.put('/endpoint', { key: 'value' });

// DELETE request
await api.delete('/endpoint');

// File upload with encrypted metadata
await api.uploadFile('/upload', file, { metadata: 'value' });
```

All requests and responses are automatically encrypted/decrypted!

## 🔧 Backend Requirements

Your backend must implement:

### `POST /api/v1/auth/handshake`

**Request:**
```json
{
  "client_public_key": "base64-string"
}
```

**Response:**
```json
{
  "server_public_key": "base64-string"
}
```

See `docs/ENCRYPTION_GUIDE.md` for backend implementation example.

## 🎯 Key Features

✅ **Automatic session establishment** on app launch  
✅ **Perfect forward secrecy** - new keys per session  
✅ **Authenticated encryption** - AES-256-GCM  
✅ **Easy to use** - hooks handle everything  
✅ **Type-safe** - Full TypeScript support  
✅ **Error handling** - Built-in retry mechanism  

## 📊 Check Session Status

Navigate to the **Encrypt tab** in your app to see:
- Current session status
- Session key (first 16 bytes)
- Connection errors
- Manual refresh option

## 🔍 Testing

1. Start your backend server with `/api/v1/auth/handshake` endpoint
2. Set `EXPO_PUBLIC_BACKEND_URL` in `.env`
3. Launch the app
4. Go to Encrypt tab - should show "Secure Session Established"
5. Use the example component or create your own

## 📚 Examples

### Example 1: Simple API Call
```typescript
import { useSecureSession } from '../hooks/useSecureAPI';

function SaveButton() {
  const { api, isReady } = useSecureSession();
  
  const save = async () => {
    const result = await api.post('/api/save', { 
      content: 'Hello, encrypted world!' 
    });
  };
  
  return <Button onPress={save} disabled={!isReady} />;
}
```

### Example 2: Manual Encryption
```typescript
import { useSession } from '../contexts/SessionContext';
import { encryptData } from '../utils/encryption';

function ManualEncryption() {
  const { sessionKey } = useSession();
  
  const encrypt = () => {
    const encrypted = encryptData('secret', sessionKey!);
    // encrypted = { encrypted, iv, authTag }
  };
}
```

### Example 3: Complete Component
See `components/examples/SecureMessageExample.tsx` for a full working example with UI!

## 🐛 Troubleshooting

**"Failed to establish secure session"**
- Check backend URL in `.env`
- Verify backend is running
- Ensure `/api/v1/auth/handshake` endpoint is implemented

**"Session key not set"**
- Wait for handshake to complete
- Check `isHandshakeComplete` before making requests

**Backend connection refused**
- For Android emulator: use `10.0.2.2` instead of `localhost`
- For iOS simulator: use `localhost` or your machine's IP

## 📖 Full Documentation

For detailed information, see:
- **`docs/ENCRYPTION_GUIDE.md`** - Complete guide with security details
- **`components/examples/SecureMessageExample.tsx`** - Working example

## 🎨 Architecture

```
App Launch
    ↓
SessionProvider (wraps entire app)
    ↓
Performs ECDH handshake with server
    ↓
Derives 32-byte session key
    ↓
Makes key available via useSession() hook
    ↓
SecureAPIService automatically encrypts all requests
    ↓
Your components just call api.post(), api.get(), etc.
```

---

**Need help?** Check the full guide: `docs/ENCRYPTION_GUIDE.md`

