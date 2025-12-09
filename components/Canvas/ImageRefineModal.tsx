import Slider from '@react-native-community/slider';
import React, { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    Dimensions,
    KeyboardAvoidingView,
    Modal,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    TouchableWithoutFeedback,
    View
} from 'react-native';
import { usePromptSaving } from '../../contexts/PromptSavingContext';
import { processKkPrompt } from '../../services/ImageRefineService';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

interface ImageRefineModalProps {
    visible: boolean;
    onClose: () => void;
    onImageRefined?: (refinedImageUri: string, updatedSliders?: number[]) => void;
    currentImageUri?: string | null;
    initialPrompt?: string | null;
    initialSliderValue?: number | null;
    prevPrompts?: string[];
    prevSliders?: number[];
    originalImageForKk?: string | null;
    sessionId?: string;
}

export default function ImageRefineModal({
    visible,
    onClose,
    onImageRefined,
    currentImageUri,
    initialPrompt,
    initialSliderValue,
    prevPrompts = [],
    prevSliders = [],
    originalImageForKk,
    sessionId,
}: ImageRefineModalProps) {
    const { savedPrompt, generatedImage } = usePromptSaving();
    
    const activeImage = currentImageUri || generatedImage;
    const activePrompt = savedPrompt || 'enhance image';
    const [processing, setProcessing] = useState(false);
    const [error, setError] = useState<string | null>(null);
    
    // User prompts from /api/v1/kk/add endpoint only
    const [userPrompts, setUserPrompts] = useState<{ id: string; prompt: string; value: number }[]>([]);
    
    // State to lock scrollview while sliding
    const [scrollEnabled, setScrollEnabled] = useState(true);

    // Reset error when modal opens
    useEffect(() => {
        if (visible) {
            setError(null);
        }
    }, [visible]);

    // Initialize user prompt when modal opens with initialPrompt and initialSliderValue
    useEffect(() => {
        if (visible && initialPrompt && initialSliderValue !== null && initialSliderValue !== undefined) {
            setUserPrompts(prevPrompts => {
                const promptExists = prevPrompts.some(p => p.prompt === initialPrompt);
                
                if (!promptExists && prevPrompts.length < 2) {
                    const newPrompt = {
                        id: `user-${Date.now()}`,
                        prompt: initialPrompt,
                        value: Math.max(0, Math.min(10, initialSliderValue)),
                    };
                    console.log('✅ Added initial prompt to ImageRefineModal:', initialPrompt, 'with value:', initialSliderValue);
                    return [...prevPrompts, newPrompt];
                }
                return prevPrompts;
            });
        }
    }, [visible, initialPrompt, initialSliderValue]);

    // Reset processing state when image changes
    useEffect(() => {
        if (activeImage && processing) {
            setProcessing(false);
        }
    }, [activeImage]);

    const handleDeleteUserPrompt = (id: string) => {
        setUserPrompts(userPrompts.filter(p => p.id !== id));
    };

    const handleUserPromptValueChange = (id: string, value: number) => {
        const updatedPrompts = userPrompts.map(p => p.id === id ? { ...p, value } : p);
        setUserPrompts(updatedPrompts);
    };

    const handleApply = async () => {
        if (!originalImageForKk || userPrompts.length === 0) {
            setError('No image or prompts available');
            return;
        }

        try {
            setProcessing(true);
            setError(null);

            // Normalize all slider values to 0-1 range by dividing by 10
            const updatedPrevSliders = prevPrompts.map((prompt, index) => {
                const userPrompt = userPrompts.find(p => p.prompt === prompt);
                if (userPrompt) {
                    return userPrompt.value / 10; // Convert from 0-10 to 0-1
                }
                // If no userPrompt found, use prevSliders value and normalize if needed
                const sliderValue = prevSliders[index] || 0;
                return sliderValue > 1 ? sliderValue / 10 : sliderValue;
            });

            console.log('🎨 Processing prompts via /api/v1/kk/process');
            console.log('📋 prev_prompts:', prevPrompts);
            console.log('📊 prev_sliders (before update):', prevSliders);
            console.log('📊 prev_sliders (after update):', updatedPrevSliders);

            const result = await processKkPrompt(
                originalImageForKk,
                prevPrompts,
                updatedPrevSliders,
                sessionId
            );

            const refinedUri = result.image_base64.startsWith('data:')
                ? result.image_base64
                : `data:image/png;base64,${result.image_base64}`;

            if (onImageRefined) {
                onImageRefined(refinedUri, updatedPrevSliders);
            }
        } catch (err: any) {
            console.error('Error processing prompts:', err);
            setError(err.message || 'Failed to process prompts');
        } finally {
            setProcessing(false);
        }
    };

    return (
        <Modal
            visible={visible}
            animationType="slide"
            transparent={true}
            onRequestClose={onClose}
        >
            {/* FIX 1: Use View + Pressable instead of TouchableOpacity for overlay */}
            <View style={styles.modalOverlay}>
                {/* Backdrop Click Handler */}
                <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

                <KeyboardAvoidingView
                    behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                    style={styles.keyboardAvoidingView}
                    keyboardVerticalOffset={0}
                    pointerEvents="box-none"
                >
                    {/* FIX 2: Use TouchableWithoutFeedback to block clicks from hitting backdrop */}
                    <TouchableWithoutFeedback>
                        <View style={styles.modalContent}>
                            <ScrollView 
                                style={styles.scrollContent}
                                contentContainerStyle={styles.scrollContentContainer}
                                showsVerticalScrollIndicator={true}
                                keyboardShouldPersistTaps="handled"
                                scrollEnabled={scrollEnabled}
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

                                {/* Prompts List - Only show user prompts from /api/v1/kk/add */}
                                <View style={styles.promptsContainer}>
                                    {userPrompts.map((prompt) => (
                                        <View key={prompt.id} style={styles.sliderContainer}>
                                            <Text style={styles.sliderLabel}>{prompt.prompt}</Text>
                                            <View style={styles.sliderRow}>
                                                <Text style={styles.sliderValue}>0</Text>
                                                <View style={styles.sliderWrapper}>
                                                    <Slider
                                                        style={styles.slider}
                                                        minimumValue={0}
                                                        maximumValue={10}
                                                        step={1}
                                                        value={prompt.value}
                                                        onValueChange={(value) => handleUserPromptValueChange(prompt.id, value)}
                                                        minimumTrackTintColor="#31a8ff"
                                                        maximumTrackTintColor="#404040"
                                                        thumbTintColor="#31a8ff"
                                                        disabled={processing}
                                                        onSlidingStart={() => setScrollEnabled(false)}
                                                        onSlidingComplete={() => setScrollEnabled(true)}
                                                    />
                                                    <View
                                                        style={[styles.thumbLabel, { left: `${(prompt.value / 10) * 100}%` }]}
                                                        pointerEvents="none"
                                                    >
                                                        <Text style={styles.thumbLabelText}>{prompt.value}</Text>
                                                    </View>
                                                </View>
                                                <Text style={styles.sliderValue}>10</Text>
                                            </View>
                                        </View>
                                    ))}
                                </View>

                                {/* Error Message or Info Text */}
                                {error ? (
                                    <View style={styles.errorContainer}>
                                        <Text style={styles.errorText}>{error}</Text>
                                    </View>
                                ) : (
                                    <Text style={styles.infoText}>
                                        Adjust the sliders and tap Apply to see changes
                                    </Text>
                                )}

                                {/* Apply Button */}
                                <TouchableOpacity
                                    style={[
                                        styles.applyButton,
                                        (processing || userPrompts.length === 0) && styles.applyButtonDisabled
                                    ]}
                                    onPress={handleApply}
                                    disabled={processing || userPrompts.length === 0}
                                >
                                    {processing ? (
                                        <ActivityIndicator size="small" color="#ffffff" />
                                    ) : (
                                        <Text style={styles.applyButtonText}>Apply</Text>
                                    )}
                                </TouchableOpacity>
                            </ScrollView>
                        </View>
                    </TouchableWithoutFeedback>
                </KeyboardAvoidingView>
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    modalOverlay: {
        flex: 1,
        justifyContent: 'flex-end',
        alignItems: 'center',
    },
    keyboardAvoidingView: {
        width: '100%',
        justifyContent: 'flex-end',
    },
    modalContent: {
        width: '100%',
        backgroundColor: '#1a1a1a',
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        maxHeight: SCREEN_HEIGHT * 0.5,
        overflow: 'hidden',
    },
    scrollContent: {
        width: '100%',
    },
    scrollContentContainer: {
        flexGrow: 1,
        padding: 20,
        paddingBottom: 80,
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
        height: 60,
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
        top: -5,
        marginLeft: -15,
        backgroundColor: '#31a8ff',
        paddingHorizontal: 10,
        paddingVertical: 8,
        borderRadius: 15,
        minWidth: 30,
        minHeight: 30,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 2,
        borderColor: '#1a1a1a',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.3,
        shadowRadius: 3,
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
    promptsContainer: {
        marginTop: 16,
        marginBottom: 16,
    },
    promptHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 8,
    },
    deletePromptButton: {
        padding: 8,
        borderRadius: 8,
        backgroundColor: '#3a2a2a',
    },
    inputContainer: {
        marginTop: 16,
        marginBottom: 16,
        padding: 12,
        borderRadius: 8,
        backgroundColor: '#2a2a2a',
    },
    input: {
        width: '100%',
        minHeight: 40,
        paddingHorizontal: 12,
        paddingVertical: 10,
        borderRadius: 8,
        backgroundColor: '#1a1a1a',
        color: '#ffffff',
        fontSize: 14,
        marginBottom: 12,
    },
    valueInputContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 12,
    },
    valueInputLabel: {
        color: '#ffffff',
        fontSize: 14,
        marginRight: 8,
    },
    valueInput: {
        width: 60,
        height: 40,
        paddingHorizontal: 12,
        borderRadius: 8,
        backgroundColor: '#1a1a1a',
        color: '#ffffff',
        fontSize: 14,
        textAlign: 'center',
    },
    inputActions: {
        flexDirection: 'row',
        justifyContent: 'flex-end',
    },
    submitButton: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: '#31a8ff',
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 10,
    },
    plusButton: {
        position: 'absolute',
        bottom: 16,
        right: 16,
        width: 56,
        height: 56,
        borderRadius: 28,
        backgroundColor: '#31a8ff',
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.25,
        shadowRadius: 4,
        elevation: 10,
        zIndex: 1000,
    },
    closeInputButton: {
        position: 'absolute',
        bottom: 16,
        right: 16,
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: '#ff3b30',
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.25,
        shadowRadius: 4,
        elevation: 10,
        zIndex: 1000,
    },
    applyButton: {
        backgroundColor: '#31a8ff',
        paddingVertical: 16,
        paddingHorizontal: 32,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 20,
        marginBottom: 10,
        minHeight: 50,
    },
    applyButtonDisabled: {
        backgroundColor: '#404040',
        opacity: 0.5,
    },
    applyButtonText: {
        color: '#ffffff',
        fontSize: 16,
        fontWeight: '700',
    },
});