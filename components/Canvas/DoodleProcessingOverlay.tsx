import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, StyleSheet, Text, View } from 'react-native';

const MESSAGES = [
  "Analyzing the Strokes and details of your sketch...",
  "Understanding the context and intent of the drawing...",
  "Blending your sketch with realistic visuals...",
  "Generating the final image...",
];

const WORDS_PER_SECOND = 3; // 3 words per second
const DELAY_PER_WORD = 1000 / WORDS_PER_SECOND; // ~333ms per word

interface DoodleProcessingOverlayProps {
  visible: boolean;
}

export default function DoodleProcessingOverlay({ visible }: DoodleProcessingOverlayProps) {
  const [displayedText, setDisplayedText] = useState('');
  const [fadeAnim] = useState(new Animated.Value(0));
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);
  const messageIndexRef = useRef(0);
  const wordIndexRef = useRef(0);

  useEffect(() => {
    if (!visible) {
      // Reset when hidden
      setDisplayedText('');
      messageIndexRef.current = 0;
      wordIndexRef.current = 0;
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
      fadeAnim.setValue(0);
      return;
    }

    // Reset to first message when visible
    messageIndexRef.current = 0;
    wordIndexRef.current = 0;
    setDisplayedText('');
    
    // Fade in animation
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 300,
      useNativeDriver: true,
    }).start();

    const displayNextWord = () => {
      if (messageIndexRef.current >= MESSAGES.length) {
        // Loop back to first message
        messageIndexRef.current = 0;
        wordIndexRef.current = 0;
      }

      const currentMessage = MESSAGES[messageIndexRef.current];
      const words = currentMessage.split(' ');
      
      if (wordIndexRef.current < words.length) {
        // Display words up to current word index
        const textToShow = words.slice(0, wordIndexRef.current + 1).join(' ');
        setDisplayedText(textToShow);
        wordIndexRef.current++;
        
        // Schedule next word
        timeoutRef.current = setTimeout(displayNextWord, DELAY_PER_WORD);
      } else {
        // Move to next message after a brief pause
        messageIndexRef.current++;
        wordIndexRef.current = 0;
        if (messageIndexRef.current < MESSAGES.length) {
          timeoutRef.current = setTimeout(displayNextWord, 500); // Brief pause between messages
        } else {
          // Loop back to first message
          messageIndexRef.current = 0;
          timeoutRef.current = setTimeout(displayNextWord, 500);
        }
      }
    };

    // Start displaying words after a short delay
    timeoutRef.current = setTimeout(displayNextWord, 100);

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
    };
  }, [visible, fadeAnim]);

  if (!visible) return null;

  return (
    <View style={styles.overlay} pointerEvents="auto">
      <Animated.View style={[styles.container, { opacity: fadeAnim }]}>
        <Text style={styles.processingTitle}>Processing</Text>
        <ActivityIndicator size="large" color="#31a8ff" style={styles.spinner} />
        <Text style={styles.messageText}>{displayedText}</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10000,
  },
  container: {
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    borderRadius: 20,
    padding: 30,
    paddingHorizontal: 40,
    alignItems: 'center',
    maxWidth: '85%',
    minWidth: 280,
  },
  processingTitle: {
    color: '#ffffff',
    fontSize: 24,
    fontWeight: '700',
    marginBottom: 20,
    textAlign: 'center',
  },
  spinner: {
    marginBottom: 24,
  },
  messageText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '500',
    textAlign: 'center',
    lineHeight: 24,
    minHeight: 48, // Prevent layout shift
  },
});

