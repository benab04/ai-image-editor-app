import { useCallback, useEffect, useRef, useState } from 'react';

const WORDS_PER_SECOND = 3;

export type MessageSet = {
    replication: string[];
    doodle: string[];
    styleTransfer: string[];
    poster: string[];
    layerSegmentation: string[];
};

export const MESSAGE_SETS: MessageSet = {
    replication: [
        'Analyzing the reference image and the attribute list...',
        'Mapping your prompt to prioritize the most important attributes...',
        'Constructing the perfect instruction for the model...',
        'Generating the final image...',
    ],
    doodle: [
        'Analyzing the Strokes and details of your sketch...',
        'Understanding the context and intent of the drawing...',
        'Blending your sketch with realistic visuals...',
        'Generating the final image...',
    ],
    styleTransfer: [
        'Analyzing your prompt to understand the requirements...',
        'Aligning the specific steps based on the conversation context...',
        'Applying the changes and generating the final image...',
    ],
    poster: [
        'Extracting key parameters from your inputs...',
        'Formulating the initial system prompt...',
        'Re-prioritizing critical parameters for better focus...',
        'Finalizing the prompt for perfect execution...',
        'Generating the final output...',
    ],
    layerSegmentation: [
        'Analyzing your image structure...',
        'Identifying distinct elements and objects...',
        'Creating separate editable layers...',
        'Finalizing layer segmentation...',
    ],
};

interface UseAnimatedMessagesProps {
    messages: string[];
    onMessageComplete?: (message: string) => void;
    onAllComplete?: () => void;
    enabled: boolean;
}

export function useAnimatedMessages({
    messages,
    onMessageComplete,
    onAllComplete,
    enabled,
}: UseAnimatedMessagesProps) {
    const [currentMessageIndex, setCurrentMessageIndex] = useState(0);
    const [displayedText, setDisplayedText] = useState('');
    const [isComplete, setIsComplete] = useState(false);
    const intervalRef = useRef<NodeJS.Timeout | null>(null);

    const reset = useCallback(() => {
        setCurrentMessageIndex(0);
        setDisplayedText('');
        setIsComplete(false);
        if (intervalRef.current) {
            clearInterval(intervalRef.current);
            intervalRef.current = null;
        }
    }, []);

    useEffect(() => {
        if (!enabled) {
            reset();
            return;
        }

        if (currentMessageIndex >= messages.length) {
            setIsComplete(true);
            if (onAllComplete) {
                onAllComplete();
            }
            return;
        }

        const currentMessage = messages[currentMessageIndex];
        const words = currentMessage.split(' ');
        let wordIndex = 0;

        const interval = setInterval(() => {
            if (wordIndex < words.length) {
                const nextWords = words.slice(wordIndex, Math.min(wordIndex + WORDS_PER_SECOND, words.length));
                setDisplayedText(prev => {
                    const newText = prev ? `${prev} ${nextWords.join(' ')}` : nextWords.join(' ');
                    return newText;
                });
                wordIndex += WORDS_PER_SECOND;
            } else {
                // Current message complete
                clearInterval(interval);

                const fullMessage = displayedText || currentMessage;
                if (onMessageComplete) {
                    onMessageComplete(fullMessage);
                }

                // Move to next message after brief pause
                setTimeout(() => {
                    setCurrentMessageIndex(prev => prev + 1);
                    setDisplayedText('');
                }, 500);
            }
        }, 1000 / WORDS_PER_SECOND);

        intervalRef.current = interval as unknown as NodeJS.Timeout;

        return () => {
            clearInterval(interval);
        };
    }, [enabled, currentMessageIndex, messages, displayedText, onMessageComplete, onAllComplete, reset]);

    return {
        currentMessage: displayedText,
        isComplete,
        reset,
    };
}
