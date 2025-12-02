import React from 'react';
import { ActivityIndicator, Dimensions, StyleSheet, Text, View } from 'react-native';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

interface ProcessingOverlayProps {
    visible: boolean;
}

export default function ProcessingOverlay({ visible }: ProcessingOverlayProps) {
    if (!visible) return null;

    return (
        <View style={styles.container}>
            <View style={styles.contentBox}>
                <ActivityIndicator size="large" color="#31a8ff" />
                <Text style={styles.text}>Processing</Text>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.75)',
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 500,
    },
    contentBox: {
        backgroundColor: 'rgba(30, 30, 32, 0.95)',
        borderRadius: 16,
        padding: 32,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.1)',
        minWidth: 200,
    },
    text: {
        fontSize: 20,
        fontWeight: '600',
        color: '#fff',
        marginTop: 16,
        letterSpacing: 0.5,
    },
});
