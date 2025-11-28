// import Ionicons from '@expo/vector-icons/Ionicons';
// import { StatusBar } from 'expo-status-bar';
// import React, { useEffect, useState } from 'react';
// import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, useColorScheme, View } from 'react-native';
// import { SafeAreaView } from "react-native-safe-area-context";
// import { useSession } from '../../contexts/SessionContext';
// // import { sessionKeyToHex } from '../../utils/encryption';
// import { encryptPayload } from '../../utils/encryption';
// export default function EncryptScreen() {
//     const colorScheme = useColorScheme();
//     const { sessionKey, sessionId, isHandshakeComplete, isLoading, error, isDummyMode, refreshSession } = useSession();

//     const [testEncryt, setTestEncryt] = useState<any>(null);

//     useEffect(() => {
//         const test = async () => {
//             if (!sessionKey) return;
//             const testEncryt = await encryptPayload({ test: 'tefgfdsgdfst' }, sessionKey as Uint8Array);
//             // console.log(testEncryt, "testEncryt");
//             setTestEncryt(testEncryt);
//         }
//         test();
//     }, [sessionKey]);

//     return (
//         <SafeAreaView style={styles.container} edges={['top']}>
//             <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} />
//             <View style={styles.content}>
//                 <Text style={styles.title}>Encrypt</Text>

//                 {isLoading && (
//                     <View style={styles.statusContainer}>
//                         <ActivityIndicator size="large" color="#1a73e8" />
//                         <Text style={styles.statusText}>Establishing secure session...</Text>
//                     </View>
//                 )}

//                 {error && (
//                     <View style={styles.statusContainer}>
//                         <Ionicons name="warning" size={48} color="#ff4444" />
//                         <Text style={styles.errorText}>Session Error</Text>
//                         <Text style={styles.errorDetails}>{error}</Text>
//                         <TouchableOpacity style={styles.retryButton} onPress={refreshSession}>
//                             <Text style={styles.retryButtonText}>Retry</Text>
//                         </TouchableOpacity>
//                     </View>
//                 )}

//                 {isHandshakeComplete && sessionKey && (
//                     <View style={styles.statusContainer}>
//                         <Ionicons name="shield-checkmark" size={48} color="#4caf50" />
//                         <Text style={styles.successText}>Secure Session Established</Text>

//                         {isDummyMode && (
//                             <View style={styles.dummyBadge}>
//                                 <Ionicons name="flask" size={14} color="#ff9800" />
//                                 <Text style={styles.dummyText}>Demo Mode</Text>
//                             </View>
//                         )}

//                         <Text style={styles.keyInfo}>
//                             Session Key: {sessionKey}...
//                         </Text>

//                         <Text style={styles.keyInfo}>{JSON.stringify(testEncryt)}</Text>
//                         {sessionId && (
//                             <Text style={styles.sessionIdInfo}>
//                                 Session ID: {sessionId}
//                             </Text>
//                         )}



//                         {isDummyMode && (
//                             <Text style={styles.dummyNote}>
//                                 Using locally generated keys for demonstration.
//                                 {'\n'}Set USE_DUMMY=false when backend is ready.
//                             </Text>
//                         )}

//                         <TouchableOpacity style={styles.refreshButton} onPress={refreshSession}>
//                             <Ionicons name="refresh" size={20} color="#1a73e8" />
//                             <Text style={styles.refreshButtonText}>Refresh Session</Text>
//                         </TouchableOpacity>
//                     </View>
//                 )}
//             </View>
//         </SafeAreaView>
//     );
// }

// const styles = StyleSheet.create({
//     container: {
//         flex: 1,
//         backgroundColor: '#000000',
//     },
//     content: {
//         flex: 1,
//         justifyContent: 'center',
//         alignItems: 'center',
//         paddingHorizontal: 20,
//     },
//     title: {
//         fontSize: 32,
//         fontWeight: 'bold',
//         color: '#ffffff',
//         marginBottom: 30,
//     },
//     statusContainer: {
//         alignItems: 'center',
//         justifyContent: 'center',
//         padding: 20,
//     },
//     statusText: {
//         fontSize: 16,
//         color: '#999999',
//         marginTop: 15,
//     },
//     errorText: {
//         fontSize: 20,
//         fontWeight: '600',
//         color: '#ff4444',
//         marginTop: 15,
//     },
//     errorDetails: {
//         fontSize: 14,
//         color: '#999999',
//         marginTop: 10,
//         textAlign: 'center',
//     },
//     successText: {
//         fontSize: 20,
//         fontWeight: '600',
//         color: '#4caf50',
//         marginTop: 15,
//     },
//     keyInfo: {
//         fontSize: 12,
//         color: '#666666',
//         marginTop: 10,
//         fontFamily: 'monospace',
//     },
//     sessionIdInfo: {
//         fontSize: 11,
//         color: '#555555',
//         marginTop: 6,
//         fontFamily: 'monospace',
//     },
//     retryButton: {
//         backgroundColor: '#ff4444',
//         paddingHorizontal: 30,
//         paddingVertical: 12,
//         borderRadius: 8,
//         marginTop: 20,
//     },
//     retryButtonText: {
//         color: '#ffffff',
//         fontSize: 16,
//         fontWeight: '600',
//     },
//     refreshButton: {
//         flexDirection: 'row',
//         alignItems: 'center',
//         backgroundColor: '#1a2a3a',
//         paddingHorizontal: 20,
//         paddingVertical: 10,
//         borderRadius: 8,
//         marginTop: 20,
//     },
//     refreshButtonText: {
//         color: '#1a73e8',
//         fontSize: 14,
//         fontWeight: '600',
//         marginLeft: 8,
//     },
//     dummyBadge: {
//         flexDirection: 'row',
//         alignItems: 'center',
//         backgroundColor: '#3d2e00',
//         paddingHorizontal: 12,
//         paddingVertical: 6,
//         borderRadius: 16,
//         marginTop: 10,
//         gap: 6,
//     },
//     dummyText: {
//         color: '#ff9800',
//         fontSize: 12,
//         fontWeight: '600',
//     },
//     dummyNote: {
//         fontSize: 11,
//         color: '#666666',
//         marginTop: 12,
//         textAlign: 'center',
//         lineHeight: 16,
//     },
// });

