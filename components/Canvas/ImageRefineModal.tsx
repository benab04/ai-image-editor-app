import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import Slider from '@react-native-community/slider';
import React, { useEffect, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    KeyboardAvoidingView,
    Modal,
    PanResponder,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from 'react-native';
import { usePromptSaving } from '../../contexts/PromptSavingContext';
import { refineImage } from '../../services/ImageRefineService';

interface ImageRefineModalProps {
    visible: boolean;
    onClose: () => void;
    onImageRefined?: (refinedImageUri: string) => void;
    currentImageUri?: string | null; // Current image from canvas (e.g., from SmartSuggestions)
}

export default function ImageRefineModal({
    visible,
    onClose,
    onImageRefined,
    currentImageUri,
}: ImageRefineModalProps) {
    const { savedPrompt, generatedImage } = usePromptSaving();
    
    // Use currentImageUri if available (from SmartSuggestions), otherwise use generatedImage from context
    const activeImage = currentImageUri || generatedImage;
    // Use a default prompt if savedPrompt is not available (for SmartSuggestions images)
    const activePrompt = savedPrompt || 'enhance image';
    const [sliderValue, setSliderValue] = useState(5);
    const [processing, setProcessing] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [showInput, setShowInput] = useState<boolean>(false);
    const [inputValue, setInputValue] = useState<string>('');
    
    // Fixed prompts (3) and user prompts (max 2)
    const [fixedPrompts, setFixedPrompts] = useState([
        { id: 'fixed-1', prompt: 'Enhance image quality', value: 5 },
        { id: 'fixed-2', prompt: 'Improve sharpness', value: 7 },
        { id: 'fixed-3', prompt: 'Refine details', value: 6 },
    ]);
    const [userPrompts, setUserPrompts] = useState<{ id: string; prompt: string; value: number }[]>([]);
    const [inputPromptValue, setInputPromptValue] = useState<number>(5);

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

            if (!activeImage) {
                setError('No image available');
                return;
            }

            // Store the associated prompt when refinement happens
            lastPromptRef.current = activePrompt;
            
            // Use the active image (from SmartSuggestions or context)
            // Pass the URI directly - refineImage will handle conversion
            console.log('🎨 Refining image with slider value:', value);
            const refinedBase64 = await refineImage(activeImage, activePrompt, value);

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
            const promptChanged = promptWhenModalLastOpenedRef.current !== activePrompt;
            
            if (promptChanged || !promptWhenModalLastOpenedRef.current) {
                // Reset to default only if prompt changed or no previous value
                setSliderValue(5);
                lastSliderValueRef.current = 5;
            } else {
                // Restore last slider value if same prompt
                setSliderValue(lastSliderValueRef.current);
            }
            
            // Update the prompt that was active when modal opened
            promptWhenModalLastOpenedRef.current = activePrompt;
        }
    }, [visible, activePrompt]);

    // Reset processing state when image changes (e.g., from SmartSuggestions)
    useEffect(() => {
        if (activeImage && processing) {
            setProcessing(false);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [activeImage]);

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

    const handleSubmitValue = async () => {
        if (!inputValue.trim()) {
            Alert.alert('Error', 'Please enter a prompt');
            return;
        }

        if (userPrompts.length >= 2) {
            Alert.alert('Limit Reached', 'You can only add up to 2 custom prompts. Delete one to add another.');
            return;
        }

        try {
            // Demo API call
            const response = await fetch('https://jsonplaceholder.typicode.com/posts', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    title: inputValue.trim(),
                    body: 'Demo API call from Image Refine Modal',
                    userId: 1,
                }),
            });

            if (response.ok) {
                const data = await response.json();
                console.log('✅ API Response:', data);
                
                // Add the new prompt to user prompts
                const newPrompt = {
                    id: `user-${Date.now()}`,
                    prompt: inputValue.trim(),
                    value: inputPromptValue,
                };
                setUserPrompts([...userPrompts, newPrompt]);
                
                Alert.alert('Success', `Prompt "${inputValue.trim()}" added successfully!`);
                setInputValue('');
                setInputPromptValue(5);
                setShowInput(false);
            } else {
                throw new Error('API call failed');
            }
        } catch (error) {
            console.error('❌ Error calling API:', error);
            Alert.alert('Error', 'Failed to submit prompt. Please try again.');
        }
    };

    const handleDeleteUserPrompt = (id: string) => {
        setUserPrompts(userPrompts.filter(p => p.id !== id));
    };

    const handleFixedPromptValueChange = (id: string, value: number) => {
        setFixedPrompts(fixedPrompts.map(p => p.id === id ? { ...p, value } : p));
    };

    const handleUserPromptValueChange = (id: string, value: number) => {
        setUserPrompts(userPrompts.map(p => p.id === id ? { ...p, value } : p));
    };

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
                <KeyboardAvoidingView
                    behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                    style={styles.keyboardAvoidingView}
                    keyboardVerticalOffset={0}
                >
                    <View
                        onStartShouldSetResponder={() => true}
                        onTouchEnd={(e) => e.stopPropagation()}
                        style={styles.modalContent}
                    >
                        <ScrollView 
                            style={styles.scrollContent}
                            showsVerticalScrollIndicator
                            keyboardShouldPersistTaps="handled"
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
                                    disabled={processing || !activeImage}
                                />
                                <View
                                    {...panResponder.panHandlers}
                                    style={[styles.thumbLabel, { left: `${(sliderValue / 10) * 100}%`, zIndex: 1000 }]}
                                >
                                    <Text style={styles.thumbLabelText}>{sliderValue}</Text>
                                </View>
                            </View>
                            <Text style={styles.sliderValue}>10</Text>
                        </View>
                    </View>

                    {/* Prompts List */}
                    <View style={styles.promptsContainer}>
                        {/* Fixed Prompts */}
                        {fixedPrompts.map((prompt) => (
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
                                            onValueChange={(value) => handleFixedPromptValueChange(prompt.id, value)}
                                            minimumTrackTintColor="#31a8ff"
                                            maximumTrackTintColor="#404040"
                                            thumbTintColor="#31a8ff"
                                        />
                                        <View
                                            style={[styles.thumbLabel, { left: `${(prompt.value / 10) * 100}%`, zIndex: 1000 }]}
                                        >
                                            <Text style={styles.thumbLabelText}>{prompt.value}</Text>
                                        </View>
                                    </View>
                                    <Text style={styles.sliderValue}>10</Text>
                                </View>
                            </View>
                        ))}
                        
                        {/* User Prompts */}
                        {userPrompts.map((prompt) => (
                            <View key={prompt.id} style={styles.sliderContainer}>
                                <View style={styles.promptHeader}>
                                    <Text style={styles.sliderLabel}>{prompt.prompt}</Text>
                                    <TouchableOpacity
                                        style={styles.deletePromptButton}
                                        onPress={() => handleDeleteUserPrompt(prompt.id)}
                                    >
                                        <MaterialIcons name="delete" size={18} color="#ff3b30" />
                                    </TouchableOpacity>
                                </View>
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
                                        />
                                        <View
                                            style={[styles.thumbLabel, { left: `${(prompt.value / 10) * 100}%`, zIndex: 1000 }]}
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
                            Adjust the slider and wait to see changes
                        </Text>
                    )}

                    {/* Input Div */}
                    {showInput && (
                        <View style={styles.inputContainer}>
                            <TextInput
                                style={styles.input}
                                placeholder="Enter a prompt (max 15 chars)"
                                placeholderTextColor="#666"
                                value={inputValue}
                                onChangeText={(text) => {
                                    if (text.length <= 15) {
                                        setInputValue(text);
                                    }
                                }}
                                maxLength={15}
                                autoFocus
                            />
                            <View style={styles.valueInputContainer}>
                                <Text style={styles.valueInputLabel}>Value (0-10):</Text>
                                <TextInput
                                    style={styles.valueInput}
                                    placeholder="5"
                                    placeholderTextColor="#666"
                                    value={inputPromptValue.toString()}
                                    onChangeText={(text) => {
                                        const num = parseInt(text, 10);
                                        if (!isNaN(num) && num >= 0 && num <= 10) {
                                            setInputPromptValue(num);
                                        } else if (text === '') {
                                            setInputPromptValue(0);
                                        }
                                    }}
                                    keyboardType="numeric"
                                />
                            </View>
                            <View style={styles.inputActions}>
                                <TouchableOpacity
                                    style={styles.submitButton}
                                    onPress={handleSubmitValue}
                                >
                                    <MaterialIcons name="send" size={20} color="#ffffff" />
                                </TouchableOpacity>
                            </View>
                        </View>
                    )}
                    </ScrollView>

                    {/* Plus Button - Bottom Right (only show if less than 2 user prompts) */}
                    {!showInput && userPrompts.length < 2 && (
                        <TouchableOpacity
                            style={styles.plusButton}
                            onPress={() => setShowInput(true)}
                        >
                            <MaterialIcons
                                name="add"
                                size={24}
                                color="#ffffff"
                            />
                        </TouchableOpacity>
                    )}
                    
                    {/* Close Input Button - Bottom Right (when input is shown) */}
                    {showInput && (
                        <TouchableOpacity
                            style={styles.closeInputButton}
                            onPress={() => {
                                setShowInput(false);
                                setInputValue('');
                                setInputPromptValue(5);
                            }}
                        >
                            <MaterialIcons
                                name="close"
                                size={18}
                                color="#ffffff"
                            />
                        </TouchableOpacity>
                    )}
                    </View>
                </KeyboardAvoidingView>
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
    keyboardAvoidingView: {
        width: '100%',
        justifyContent: 'flex-end',
    },
    modalContent: {
        width: '100%',
        backgroundColor: '#1a1a1a',
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        padding: 20,
        paddingBottom: 80,
        maxHeight: '44%',
    },
    scrollContent: {
        flex: 1,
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
        zIndex: 1,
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
        zIndex: 1000,
        elevation: 10,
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
});
