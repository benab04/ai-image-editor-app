import React, { useEffect, useRef, useState } from 'react';
import { Animated, Modal, StyleSheet, Text, View } from 'react-native';

interface SegmentationLoadingProps {
    visible: boolean;
}

const MESSAGES = [
    'Refining object edges…',
    'Generating a clean selection…',
    'Creating a draggable layer…',
];

const DISPLAY_DURATION = 1800; // 1.8 seconds to show each message
const FADE_OUT_DURATION = 250; // 0.25 seconds to fade out

export default function SegmentationLoading({ visible }: SegmentationLoadingProps) {
    const [currentMessageIndex, setCurrentMessageIndex] = useState(0);
    const [fadeAnim] = useState(new Animated.Value(1));
    const timerRef = useRef<NodeJS.Timeout | null>(null);

    useEffect(() => {
        if (!visible) {
            setCurrentMessageIndex(0);
            fadeAnim.setValue(1);
            if (timerRef.current) {
                clearTimeout(timerRef.current);
                timerRef.current = null;
            }
            return;
        }

        // Start with first message
        setCurrentMessageIndex(0);
        fadeAnim.setValue(1);

        // Function to cycle through messages
        const showNextMessage = (index: number) => {
            // If we're on the last message, keep it visible (don't cycle)
            if (index >= MESSAGES.length - 1) {
                fadeAnim.setValue(1);
                return;
            }

            // Wait for display duration, then fade out
            timerRef.current = setTimeout(() => {
                // Fade out current message
                Animated.timing(fadeAnim, {
                    toValue: 0,
                    duration: FADE_OUT_DURATION,
                    useNativeDriver: true,
                }).start(() => {
                    // Move to next message
                    const nextIndex = index + 1;
                    setCurrentMessageIndex(nextIndex);
                    
                    // Fade in next message
                    fadeAnim.setValue(0);
                    Animated.timing(fadeAnim, {
                        toValue: 1,
                        duration: FADE_OUT_DURATION,
                        useNativeDriver: true,
                    }).start(() => {
                        // Continue to next message
                        showNextMessage(nextIndex);
                    });
                });
            }, DISPLAY_DURATION);
        };

        // Start the sequence
        showNextMessage(0);

        return () => {
            if (timerRef.current) {
                clearTimeout(timerRef.current);
                timerRef.current = null;
            }
        };
    }, [visible, fadeAnim]);

    if (!visible) return null;

    return (
        <Modal
            visible={visible}
            transparent={true}
            animationType="fade"
            statusBarTranslucent
        >
            <View style={styles.container}>
                <View style={styles.content}>
                    <Animated.Text style={[styles.message, { opacity: fadeAnim }]}>
                        {MESSAGES[currentMessageIndex]}
                    </Animated.Text>
                </View>
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.7)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    content: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 40,
    },
    message: {
        fontSize: 16,
        fontWeight: '500',
        color: '#ffffff',
        textAlign: 'center',
    },
});

