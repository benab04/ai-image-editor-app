import Slider from '@react-native-community/slider';
import React, { useEffect, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Modal,
    PanResponder,
    StyleSheet,
    Text,
    TouchableOpacity,
    View
} from 'react-native';
import { usePromptSaving } from '../../contexts/PromptSavingContext';
import { refineImage } from '../../services/ImageRefineService';

interface ImageRefineModalProps {
    visible: boolean;
    onClose: () => void;
    onImageRefined?: (refinedImageUri: string) => void;
}

export default function ImageRefineModal({
    visible,
    onClose,
    onImageRefined,
}: ImageRefineModalProps) {
    const { savedPrompt, generatedImage } = usePromptSaving();
    const [sliderValue, setSliderValue] = useState(5);
    const [processing, setProcessing] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const timerRef = useRef<number | null>(null);
    const sliderWrapperRef = useRef<View>(null);
    const sliderWrapperWidth = useRef(0);
    const lastDragXRef = useRef(0);
    const accumulatedDragRef = useRef(0);
    
    // Store last slider value and associated prompt
    const lastSliderValueRef = useRef<number>(5);
    const lastPromptRef = useRef<string | null>(null);
    
    // Track the prompt that was active when modal was last opened (for slider reset logic)
    const promptWhenModalLastOpenedRef = useRef<string | null>(null);

    // Handle slider change with debounce
    const handleSliderChange = (value: number) => {
        const discreteValue = Math.round(value);
        setSliderValue(discreteValue);
        
        // Store the slider value immediately
        lastSliderValueRef.current = discreteValue;

        // Clear existing timer
        if (timerRef.current) {
            clearTimeout(timerRef.current);
        }

        // Set new timer for 1 second
        timerRef.current = setTimeout(() => {
            handleRefineImage(discreteValue);
        }, 1000) as unknown as number;
    };

    const handleRefineImage = async (value: number) => {
        try {
            setProcessing(true);
            setError(null);

            if (!savedPrompt || !generatedImage) {
                setError('No prompt or image available');
                return;
            }

            // Store the associated prompt when refinement happens
            lastPromptRef.current = savedPrompt;
            
            // Use the input image (X) that was passed to styleTransferByText
            // generatedImage contains the input image X, not the output Y
            // Pass the URI directly - refineImage will handle conversion
            if (!generatedImage) {
                setError('No input image available for refinement');
                return;
            }

            console.log('🎨 Refining original input image with slider value:', value);
            const refinedBase64 = await refineImage(generatedImage, savedPrompt, value);

            // Convert to data URI if not already
            const refinedUri = refinedBase64.startsWith('data:')
                ? refinedBase64
                : `data:image/png;base64,${refinedBase64}`;

            // Notify parent component to update canvas
            if (onImageRefined) {
                onImageRefined(refinedUri);
            }
        } catch (err: any) {
            console.error('Error refining image:', err);
            setError(err.message || 'Failed to refine image');
        } finally {
            setProcessing(false);
        }
    };

    // Cleanup timer on unmount
    useEffect(() => {
        return () => {
            if (timerRef.current) {
                clearTimeout(timerRef.current);
            }
        };
    }, []);

    // Track prompt changes
    useEffect(() => {
        const promptChanged = lastPromptRef.current !== savedPrompt;
        
        if (promptChanged && savedPrompt) {
            lastPromptRef.current = savedPrompt;
        } else if (!lastPromptRef.current && savedPrompt) {
            lastPromptRef.current = savedPrompt;
        }
    }, [savedPrompt]);

    // Reset or restore slider value when modal opens
    useEffect(() => {
        if (visible) {
            setError(null);
            
            // Check if prompt has changed since modal was last opened
            const promptChanged = promptWhenModalLastOpenedRef.current !== savedPrompt;
            
            if (promptChanged || !promptWhenModalLastOpenedRef.current) {
                // Reset to default only if prompt changed or no previous value
                setSliderValue(5);
                lastSliderValueRef.current = 5;
            } else {
                // Restore last slider value if same prompt
                setSliderValue(lastSliderValueRef.current);
            }
            
            // Update the prompt that was active when modal opened
            promptWhenModalLastOpenedRef.current = savedPrompt;
        }
    }, [visible, savedPrompt]);

    // PanResponder for dragging the badge to change slider value
    const panResponder = useRef(
        PanResponder.create({
            onStartShouldSetPanResponder: () => !processing,
            onMoveShouldSetPanResponder: (_, gestureState) => {
                // Only activate if user drags (moves more than 2 pixels)
                return !processing && (Math.abs(gestureState.dx) > 2 || Math.abs(gestureState.dy) > 2);
            },
            onPanResponderGrant: () => {
                // Reset tracking when drag starts
                lastDragXRef.current = 0;
                accumulatedDragRef.current = 0;
            },
            onPanResponderMove: (_, gestureState) => {
                if (sliderWrapperWidth.current > 0) {
                    // Track horizontal movement
                    const deltaX = gestureState.dx - lastDragXRef.current;
                    lastDragXRef.current = gestureState.dx;

                    // Accumulate movement
                    accumulatedDragRef.current += deltaX;

                    // Calculate how much we need to move in slider units (10% of slider width = 1 unit)
                    const unitWidth = sliderWrapperWidth.current / 10;
                    const unitsToMove = Math.floor(Math.abs(accumulatedDragRef.current) / unitWidth);

                    if (unitsToMove >= 1) {
                        // Determine direction
                        const direction = accumulatedDragRef.current > 0 ? 1 : -1;
                        const newValue = Math.max(0, Math.min(10, sliderValue + (direction * unitsToMove)));

                        if (newValue !== sliderValue) {
                            handleSliderChange(newValue);
                        }

                        // Reset accumulated drag by the amount we've used
                        accumulatedDragRef.current -= (direction * unitsToMove * unitWidth);
                    }
                }
            },
        })
    ).current;

    return (
        <Modal
            visible={visible}
            animationType="slide"
            transparent={true}
            onRequestClose={onClose}
        >
            <TouchableOpacity
                style={styles.modalOverlay}
                activeOpacity={1}
                onPress={onClose}
            >
                <View
                    onStartShouldSetResponder={() => true}
                    onTouchEnd={(e) => e.stopPropagation()}
                    style={styles.modalContent}
                >
                    {/* Header */}
                    <View style={styles.header}>
                        <View style={styles.titleContainer}>
                            <Text style={styles.title}>Strength Control</Text>
                            {processing && (
                                <ActivityIndicator 
                                    size="small" 
                                    color="#31a8ff" 
                                    style={styles.headerLoader}
                                />
                            )}
                        </View>
                        <TouchableOpacity onPress={onClose} style={styles.closeButton}>
                            <Text style={styles.closeButtonText}>✕</Text>
                        </TouchableOpacity>
                    </View>

                    {/* Slider */}
                    <View style={styles.sliderContainer}>
                        <Text style={styles.sliderLabel}>Refinement Level</Text>
                        <View style={styles.sliderRow}>
                            <Text style={styles.sliderValue}>0</Text>
                            <View
                                ref={sliderWrapperRef}
                                style={styles.sliderWrapper}
                                onLayout={(event) => {
                                    sliderWrapperWidth.current = event.nativeEvent.layout.width;
                                }}
                            >
                                <Slider
                                    style={styles.slider}
                                    minimumValue={0}
                                    maximumValue={10}
                                    step={1}
                                    value={sliderValue}
                                    onValueChange={handleSliderChange}
                                    minimumTrackTintColor="#31a8ff"
                                    maximumTrackTintColor="#404040"
                                    thumbTintColor="#31a8ff"
                                    disabled={processing}
                                />
                                <View
                                    {...panResponder.panHandlers}
                                    style={[styles.thumbLabel, { left: `${(sliderValue / 10) * 100}%` }]}
                                >
                                    <Text style={styles.thumbLabelText}>{sliderValue}</Text>
                                </View>
                            </View>
                            <Text style={styles.sliderValue}>10</Text>
                        </View>
                    </View>

                    {/* Error Message or Info Text */}
                    {error ? (
                        <View style={styles.errorContainer}>
                            <Text style={styles.errorText}>{error}</Text>
                        </View>
                    ) : (
                        <Text style={styles.infoText}>
                            Adjust the slider and wait to see changes on canvas
                        </Text>
                    )}
                </View>
            </TouchableOpacity>
        </Modal>
    );
}

const styles = StyleSheet.create({
    modalOverlay: {
        flex: 1,
        backgroundColor: 'transparent',
        justifyContent: 'flex-end',
        alignItems: 'center',
    },
    modalContent: {
        width: '100%',
        backgroundColor: '#1a1a1a',
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        padding: 20,
        paddingBottom: 40,
        maxHeight: '30%',
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 20,
    },
    titleContainer: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    title: {
        fontSize: 24,
        fontWeight: '700',
        color: '#ffffff',
    },
    headerLoader: {
        marginLeft: 12,
    },
    closeButton: {
        width: 32,
        height: 32,
        borderRadius: 16,
        justifyContent: 'center',
        alignItems: 'center',
    },
    closeButtonText: {
        fontSize: 20,
        color: '#ffffff',
        fontWeight: '600',
    },
    sliderContainer: {
        marginBottom: 20,
    },
    sliderLabel: {
        color: '#ffffff',
        fontSize: 16,
        fontWeight: '600',
        marginBottom: 12,
    },
    sliderRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 8,
    },
    sliderWrapper: {
        flex: 1,
        position: 'relative',
        marginHorizontal: 12,
    },
    slider: {
        width: '100%',
        height: 40,
    },
    sliderValue: {
        color: '#999999',
        fontSize: 14,
        fontWeight: '600',
        width: 24,
        textAlign: 'center',
    },
    thumbLabel: {
        position: 'absolute',
        top: 45,
        marginLeft: -15,
        backgroundColor: '#31a8ff',
        paddingHorizontal: 10,
        paddingVertical: 8,
        borderRadius: 15,
        minWidth: 30,
        minHeight: 30,
        alignItems: 'center',
        justifyContent: 'center',
    },
    thumbLabelText: {
        color: '#ffffff',
        fontSize: 12,
        fontWeight: '700',
    },
    currentValue: {
        color: '#31a8ff',
        fontSize: 14,
        fontWeight: '600',
        textAlign: 'center',
    },
    errorContainer: {
        backgroundColor: '#ff3b30',
        paddingVertical: 4,
        paddingHorizontal: 0,
        borderRadius: 8,
        marginBottom: 12,
        marginTop: 18,
        alignSelf: 'center',
        width: '100%',
    },
    errorText: {
        color: '#ffffff',
        fontSize: 14,
        textAlign: 'center',
    },
    infoText: {
        paddingTop: 18,
        color: '#666666',
        fontSize: 12,
        textAlign: 'center',
        fontStyle: 'italic',
    },
});
