import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useState } from 'react';
import {
    ActivityIndicator,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { useSecureSession } from '../../hooks/useSecureAPI';

/**
 * Example component demonstrating secure API usage
 * Shows how to send encrypted requests and receive encrypted responses
 */
export default function SecureMessageExample() {
    const { api, isReady, isLoading, error } = useSecureSession();
    const [message, setMessage] = useState('');
    const [response, setResponse] = useState('');
    const [sending, setSending] = useState(false);
    const [apiError, setApiError] = useState('');

    const sendSecureMessage = async () => {
        if (!isReady || !message.trim()) return;

        setSending(true);
        setApiError('');
        setResponse('');

        try {
            // Example: Send encrypted message to server
            const result = await api.post('/api/messages', {
                message: message,
                timestamp: Date.now(),
            });

            setResponse(JSON.stringify(result, null, 2));
            setMessage('');
        } catch (err: any) {
            setApiError(err.message || 'Failed to send message');
        } finally {
            setSending(false);
        }
    };

    const fetchSecureData = async () => {
        if (!isReady) return;

        setSending(true);
        setApiError('');
        setResponse('');

        try {
            // Example: Get encrypted data from server
            const result = await api.get('/api/data', { userId: 123 });
            setResponse(JSON.stringify(result, null, 2));
        } catch (err: any) {
            setApiError(err.message || 'Failed to fetch data');
        } finally {
            setSending(false);
        }
    };

    if (isLoading) {
        return (
            <View style={styles.container}>
                <ActivityIndicator size="large" color="#1a73e8" />
                <Text style={styles.statusText}>Initializing secure session...</Text>
            </View>
        );
    }

    if (error) {
        return (
            <View style={styles.container}>
                <Ionicons name="alert-circle" size={48} color="#ff4444" />
                <Text style={styles.errorText}>Session Error</Text>
                <Text style={styles.errorDetails}>{error}</Text>
            </View>
        );
    }

    if (!isReady) {
        return (
            <View style={styles.container}>
                <Text style={styles.statusText}>Session not ready</Text>
            </View>
        );
    }

    return (
        <ScrollView style={styles.container} contentContainerStyle={styles.content}>
            <View style={styles.header}>
                <Ionicons name="lock-closed" size={32} color="#4caf50" />
                <Text style={styles.title}>Secure Messaging</Text>
                <Text style={styles.subtitle}>End-to-End Encrypted</Text>
            </View>

            <View style={styles.inputSection}>
                <Text style={styles.label}>Enter Message:</Text>
                <TextInput
                    style={styles.input}
                    value={message}
                    onChangeText={setMessage}
                    placeholder="Type your secure message..."
                    placeholderTextColor="#666"
                    multiline
                    numberOfLines={3}
                />

                <View style={styles.buttonRow}>
                    <TouchableOpacity
                        style={[styles.button, styles.primaryButton, (!isReady || !message.trim() || sending) && styles.buttonDisabled]}
                        onPress={sendSecureMessage}
                        disabled={!isReady || !message.trim() || sending}
                    >
                        {sending ? (
                            <ActivityIndicator size="small" color="#fff" />
                        ) : (
                            <>
                                <Ionicons name="send" size={20} color="#fff" />
                                <Text style={styles.buttonText}>Send Encrypted</Text>
                            </>
                        )}
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={[styles.button, styles.secondaryButton, (!isReady || sending) && styles.buttonDisabled]}
                        onPress={fetchSecureData}
                        disabled={!isReady || sending}
                    >
                        {sending ? (
                            <ActivityIndicator size="small" color="#1a73e8" />
                        ) : (
                            <>
                                <Ionicons name="download" size={20} color="#1a73e8" />
                                <Text style={styles.secondaryButtonText}>Fetch Data</Text>
                            </>
                        )}
                    </TouchableOpacity>
                </View>
            </View>

            {apiError && (
                <View style={styles.errorContainer}>
                    <Ionicons name="warning" size={24} color="#ff4444" />
                    <Text style={styles.apiErrorText}>{apiError}</Text>
                </View>
            )}

            {response && (
                <View style={styles.responseSection}>
                    <View style={styles.responseHeader}>
                        <Ionicons name="checkmark-circle" size={24} color="#4caf50" />
                        <Text style={styles.responseTitle}>Response (Decrypted):</Text>
                    </View>
                    <ScrollView style={styles.responseScroll} horizontal>
                        <Text style={styles.responseText}>{response}</Text>
                    </ScrollView>
                </View>
            )}

            <View style={styles.infoSection}>
                <Text style={styles.infoTitle}>How it works:</Text>
                <Text style={styles.infoText}>
                    1. Your message is encrypted with XSalsa20-Poly1305{'\n'}
                    2. Sent securely to the server{'\n'}
                    3. Server responds with encrypted data{'\n'}
                    4. Response is decrypted automatically{'\n'}
                    5. All using your session key from Curve25519 handshake
                </Text>
            </View>
        </ScrollView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#000',
    },
    content: {
        padding: 20,
    },
    header: {
        alignItems: 'center',
        marginBottom: 30,
    },
    title: {
        fontSize: 24,
        fontWeight: 'bold',
        color: '#fff',
        marginTop: 10,
    },
    subtitle: {
        fontSize: 14,
        color: '#4caf50',
        marginTop: 5,
    },
    statusText: {
        color: '#999',
        fontSize: 16,
        marginTop: 10,
    },
    errorText: {
        color: '#ff4444',
        fontSize: 18,
        fontWeight: '600',
        marginTop: 10,
    },
    errorDetails: {
        color: '#999',
        fontSize: 14,
        marginTop: 5,
        textAlign: 'center',
    },
    inputSection: {
        marginBottom: 20,
    },
    label: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '600',
        marginBottom: 10,
    },
    input: {
        backgroundColor: '#1a1a1a',
        borderWidth: 1,
        borderColor: '#333',
        borderRadius: 8,
        padding: 15,
        color: '#fff',
        fontSize: 16,
        minHeight: 80,
        textAlignVertical: 'top',
        ...(Platform.OS === 'web' && {
            outlineStyle: 'none' as any,
            outlineWidth: 0,
        }),
    },
    buttonRow: {
        flexDirection: 'row',
        gap: 10,
        marginTop: 15,
    },
    button: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 12,
        borderRadius: 8,
        gap: 8,
    },
    primaryButton: {
        backgroundColor: '#1a73e8',
    },
    secondaryButton: {
        backgroundColor: '#1a1a1a',
        borderWidth: 1,
        borderColor: '#1a73e8',
    },
    buttonDisabled: {
        opacity: 0.5,
    },
    buttonText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '600',
    },
    secondaryButtonText: {
        color: '#1a73e8',
        fontSize: 16,
        fontWeight: '600',
    },
    errorContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#2a1a1a',
        borderWidth: 1,
        borderColor: '#ff4444',
        borderRadius: 8,
        padding: 15,
        marginBottom: 20,
        gap: 10,
    },
    apiErrorText: {
        color: '#ff4444',
        fontSize: 14,
        flex: 1,
    },
    responseSection: {
        backgroundColor: '#1a1a1a',
        borderWidth: 1,
        borderColor: '#4caf50',
        borderRadius: 8,
        padding: 15,
        marginBottom: 20,
    },
    responseHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 10,
        gap: 8,
    },
    responseTitle: {
        color: '#4caf50',
        fontSize: 16,
        fontWeight: '600',
    },
    responseScroll: {
        maxHeight: 200,
    },
    responseText: {
        color: '#fff',
        fontSize: 12,
        fontFamily: 'monospace',
    },
    infoSection: {
        backgroundColor: '#1a1a2a',
        borderRadius: 8,
        padding: 15,
    },
    infoTitle: {
        color: '#1a73e8',
        fontSize: 16,
        fontWeight: '600',
        marginBottom: 10,
    },
    infoText: {
        color: '#999',
        fontSize: 14,
        lineHeight: 22,
    },
});

