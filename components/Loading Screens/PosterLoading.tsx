import React, { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';

interface PosterLoadingProps {
    visible: boolean;
}

const MESSAGES = [
    'Extracting key parameters from your inputs...',
    'Formulating the initial system prompt...',
    'Re-prioritizing critical parameters for better focus...',
    'Finalizing the prompt for perfect execution...',
    'Generating the final output...',
];

const DISPLAY_DURATION = 3000; // 3 seconds to show each message
const FADE_OUT_DURATION = 1000; // 1 second transition time between messages

export default function PosterLoading({ visible }: PosterLoadingProps) {
    const [currentMessageIndex, setCurrentMessageIndex] = useState(0);
    const [fadeAnim] = useState(new Animated.Value(0));
    const [dot1Scale] = useState(new Animated.Value(1));
    const [dot2Scale] = useState(new Animated.Value(1));
    const [dot3Scale] = useState(new Animated.Value(1));
    const timeoutIdsRef = useRef<NodeJS.Timeout[]>([]);
    const animationRef = useRef<Animated.CompositeAnimation | null>(null);
    const isActiveRef = useRef(true);

    useEffect(() => {
        if (!visible) {
            // Stop immediately when response is fetched
            isActiveRef.current = false;
            setCurrentMessageIndex(0);
            fadeAnim.setValue(0);
            // Clear all timeouts
            timeoutIdsRef.current.forEach(id => clearTimeout(id));
            timeoutIdsRef.current = [];
            // Stop any ongoing animations
            if (animationRef.current) {
                animationRef.current.stop();
                animationRef.current = null;
            }
            return;
        }

        // Reset when becoming visible
        isActiveRef.current = true;
        // Reset timeout array
        timeoutIdsRef.current = [];

        // Animate dots in sequence
        const animateDots = () => {
            Animated.loop(
                Animated.sequence([
                    // Dot 1 grows
                    Animated.parallel([
                        Animated.timing(dot1Scale, { toValue: 1.2, duration: 500, useNativeDriver: true }),
                        Animated.timing(dot2Scale, { toValue: 1, duration: 500, useNativeDriver: true }),
                        Animated.timing(dot3Scale, { toValue: 1, duration: 500, useNativeDriver: true }),
                    ]),
                    // Dot 2 grows
                    Animated.parallel([
                        Animated.timing(dot1Scale, { toValue: 1, duration: 500, useNativeDriver: true }),
                        Animated.timing(dot2Scale, { toValue: 1.2, duration: 500, useNativeDriver: true }),
                        Animated.timing(dot3Scale, { toValue: 1, duration: 500, useNativeDriver: true }),
                    ]),
                    // Dot 3 grows
                    Animated.parallel([
                        Animated.timing(dot1Scale, { toValue: 1, duration: 500, useNativeDriver: true }),
                        Animated.timing(dot2Scale, { toValue: 1, duration: 500, useNativeDriver: true }),
                        Animated.timing(dot3Scale, { toValue: 1.2, duration: 500, useNativeDriver: true }),
                    ]),
                ]),
            ).start();
        };

        animateDots();

        // Start with first message
        setCurrentMessageIndex(0);

        // Fade in the first message (1 second transition)
        const initialFadeIn = Animated.timing(fadeAnim, {
            toValue: 1,
            duration: FADE_OUT_DURATION,
            useNativeDriver: true,
        });
        animationRef.current = initialFadeIn;
        initialFadeIn.start();

        // Function to show next message
        const showNextMessage = (index: number) => {
            // Check if component is still active (response might have been fetched)
            if (!isActiveRef.current) {
                return;
            }

            // Check if we're at the last message - stop here, don't restart
            if (index >= MESSAGES.length - 1) {
                // Last message - keep showing it indefinitely until response arrives
                return;
            }

            // Wait for display duration (3 seconds), then fade out
            const timeoutId = setTimeout(() => {
                // Check again if still active
                if (!isActiveRef.current) {
                    return;
                }

                // Fade out current message (1 second transition)
                const fadeOut = Animated.timing(fadeAnim, {
                    toValue: 0,
                    duration: FADE_OUT_DURATION, // 1 second
                    useNativeDriver: true,
                });
                animationRef.current = fadeOut;
                
                fadeOut.start(() => {
                    // Check if still active after fade out
                    if (!isActiveRef.current) {
                        return;
                    }

                    // After fade out completes (1 second), show next message
                    const nextIndex = index + 1;
                    setCurrentMessageIndex(nextIndex);

                    // Fade in next message (1 second transition)
                    const fadeIn = Animated.timing(fadeAnim, {
                        toValue: 1,
                        duration: FADE_OUT_DURATION, // 1 second
                        useNativeDriver: true,
                    });
                    animationRef.current = fadeIn;
                    
                    fadeIn.start(() => {
                        // Check if still active before continuing
                        if (!isActiveRef.current) {
                            return;
                        }
                        // Continue to next message (will show for 3 seconds)
                        showNextMessage(nextIndex);
                    });
                });
            }, DISPLAY_DURATION); // 3 seconds

            timeoutIdsRef.current.push(timeoutId);
        };

        // Start the sequence
        showNextMessage(0);

        // Cleanup function
        return () => {
            timeoutIdsRef.current.forEach(id => clearTimeout(id));
            timeoutIdsRef.current = [];
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [visible]);

    if (!visible) return null;

    return (
        <View style={styles.overlay}>
            <View style={styles.container}>
                <Animated.View style={[styles.messageContainer, { opacity: fadeAnim }]}>
                    <View style={styles.spinner}>
                        <Animated.View style={[styles.dot, { transform: [{ scale: dot1Scale }] }]} />
                        <Animated.View style={[styles.dot, { transform: [{ scale: dot2Scale }] }]} />
                        <Animated.View style={[styles.dot, { transform: [{ scale: dot3Scale }] }]} />
                    </View>
                    <Text style={styles.message}>{MESSAGES[currentMessageIndex]}</Text>
                </Animated.View>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    overlay: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.8)',
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 9999,
    },
    container: {
        padding: 30,
        borderRadius: 16,
        backgroundColor: 'rgba(255, 255, 255, 0.1)',
        maxWidth: '80%',
        minHeight: 150,
        justifyContent: 'center',
    },
    messageContainer: {
        alignItems: 'center',
    },
    spinner: {
        flexDirection: 'row',
        marginBottom: 20,
    },
    dot: {
        width: 12,
        height: 12,
        borderRadius: 6,
        backgroundColor: '#58a6ff',
        marginHorizontal: 5,
    },
    message: {
        color: '#ffffff',
        fontSize: 16,
        textAlign: 'center',
        lineHeight: 24,
        fontWeight: '500',
    },
});
