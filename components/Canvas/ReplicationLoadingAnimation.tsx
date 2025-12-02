import React, { useEffect, useRef, useState } from 'react';
import { Animated, Dimensions, StyleSheet, Text, View } from 'react-native';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const MESSAGES = [
    'Analyzing the reference image and the attribute list',
    'Mapping your prompt to prioritize the most important attributes',
    'Constructing the perfect instruction for the model',
    'Generating the final image',
];

const WORDS_PER_SECOND = 3;

interface ReplicationLoadingAnimationProps {
    visible: boolean;
    onComplete?: () => void;
}

export default function ReplicationLoadingAnimation({ visible, onComplete }: ReplicationLoadingAnimationProps) {
    const [currentMessageIndex, setCurrentMessageIndex] = useState(0);
    const [displayedText, setDisplayedText] = useState('');
    const [isComplete, setIsComplete] = useState(false);
    const dotOpacity = useRef(new Animated.Value(1)).current;

    useEffect(() => {
        if (!visible) {
            // Reset state when not visible
            setCurrentMessageIndex(0);
            setDisplayedText('');
            setIsComplete(false);
            return;
        }

        const currentMessage = MESSAGES[currentMessageIndex];
        const words = currentMessage.split(' ');
        let wordIndex = 0;

        const interval = setInterval(() => {
            if (wordIndex < words.length) {
                // Add 3 words per second
                const nextWords = words.slice(wordIndex, Math.min(wordIndex + WORDS_PER_SECOND, words.length));
                setDisplayedText(prev => {
                    const newText = prev ? `${prev} ${nextWords.join(' ')}` : nextWords.join(' ');
                    return newText;
                });
                wordIndex += WORDS_PER_SECOND;
            } else {
                // Current message complete, move to next
                clearInterval(interval);

                if (currentMessageIndex < MESSAGES.length - 1) {
                    // Move to next message after a brief pause
                    setTimeout(() => {
                        setCurrentMessageIndex(prev => prev + 1);
                        setDisplayedText('');
                    }, 500);
                } else {
                    // All messages complete, start blinking dots
                    setIsComplete(true);
                    if (onComplete) {
                        onComplete();
                    }
                }
            }
        }, 1000 / WORDS_PER_SECOND); // Show WORDS_PER_SECOND words every second

        return () => clearInterval(interval);
    }, [visible, currentMessageIndex, onComplete]);

    // Blinking dots animation when complete
    useEffect(() => {
        if (isComplete) {
            const blink = Animated.loop(
                Animated.sequence([
                    Animated.timing(dotOpacity, {
                        toValue: 0.2,
                        duration: 500,
                        useNativeDriver: true,
                    }),
                    Animated.timing(dotOpacity, {
                        toValue: 1,
                        duration: 500,
                        useNativeDriver: true,
                    }),
                ])
            );
            blink.start();
            return () => blink.stop();
        }
    }, [isComplete, dotOpacity]);

    if (!visible) return null;

    return (
        <View style={styles.container}>
            <View style={styles.contentBox}>
                <Text style={styles.titleText}>Processing</Text>
                <View style={styles.messageContainer}>
                    <Text style={styles.messageText}>
                        {displayedText}
                        {isComplete && (
                            <Animated.Text style={[styles.dots, { opacity: dotOpacity }]}>...</Animated.Text>
                        )}
                        {!isComplete && <Text style={styles.dots}>...</Text>}
                    </Text>
                </View>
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
        backgroundColor: 'rgba(0, 0, 0, 0.85)',
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 1000,
    },
    contentBox: {
        width: SCREEN_WIDTH * 0.85,
        backgroundColor: 'rgba(30, 30, 32, 0.95)',
        borderRadius: 16,
        padding: 24,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.1)',
    },
    titleText: {
        fontSize: 24,
        fontWeight: '700',
        color: '#fff',
        textAlign: 'center',
        marginBottom: 20,
        letterSpacing: 0.5,
    },
    messageContainer: {
        minHeight: 100,
    },
    messageText: {
        fontSize: 16,
        color: 'rgba(255, 255, 255, 0.9)',
        lineHeight: 24,
        textAlign: 'center',
    },
    dots: {
        fontSize: 16,
        color: 'rgba(255, 255, 255, 0.9)',
    },
});
