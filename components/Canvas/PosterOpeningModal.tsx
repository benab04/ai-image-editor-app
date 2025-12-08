import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Image, Keyboard, Modal, PanResponder, Platform, StyleSheet, Text, TextInput, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useCanvas } from '../../contexts/CanvasContext';
import { useEditor } from '../../contexts/EditorContext';
import { useImage } from '../../contexts/ImageContext';
import { GenerateResponse, PosterService } from '../../services/PosterService';
import whiteimg from '../assets/images/white_image.jpeg';
import AdobeStockModal from '../HomePage/AdobeStockModal';
import PosterLoading from '../Loading Screens/PosterLoading';
import IdeationModal from './IdeationModal';
import PosterMCQModal from './PosterMCQModal';
import ShareModal from './ShareModal';

// Props: visible, onClose, onSend, onAddReferenceImage, referenceImage, canvasUri
export default function PosterOpeningModal({
    visible,
    onClose,
    onSend,
    onAddReferenceImage,
    referenceImage,
    canvasUri,
    loading
}: {
    visible: boolean;
    onClose: () => void;
    onSend: (prompt: string, mainImage: string) => void;
    onAddReferenceImage: (uri: string | null) => void;
    referenceImage: string | null;
    canvasUri: string;
    loading?: boolean;
}) {
    const [prompt, setPrompt] = useState('');
    const [inputFocused, setInputFocused] = useState(false);
    const [showComparisonSlider, setShowComparisonSlider] = useState(false);
    const [sliderPosition, setSliderPosition] = useState(0.5);
    const [posterLoading, setPosterLoading] = useState(false);
    const [showPosterMCQModal, setShowPosterMCQModal] = useState(false);
    const [posterMCQData, setPosterMCQData] = useState<(GenerateResponse & { generated_image_base64?: string; text_question?: any }) | null>(null);
    const [generatedImageUri, setGeneratedImageUri] = useState<string | null>(null);
    const [previousImageUri, setPreviousImageUri] = useState<string | null>(null); // Track the image before generation
    const [showAdobeStockModal, setShowAdobeStockModal] = useState(false);
    const [hasSentPrompt, setHasSentPrompt] = useState(false); // Track if user has sent the prompt
    const [showIdeationModal, setShowIdeationModal] = useState(false);
    const [initialPrompt, setInitialPrompt] = useState<string>('');
    const [initialAIResponse, setInitialAIResponse] = useState<string>('');
    const [showShareModal, setShowShareModal] = useState(false);
    // New state for question-by-question flow
    const [allQuestions, setAllQuestions] = useState<any[]>([]);
    const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
    const [sessionId, setSessionId] = useState<string | null>(null);
    const [collectedAnswers, setCollectedAnswers] = useState<Array<{ id: string; answer: string }>>([]);
    const [showPosterLoading, setShowPosterLoading] = useState(false);
    const { setEditorMode } = useEditor();
    const { setSharedImage } = useImage();
    const router = useRouter();
    const { dimensions } = useCanvas();
    const { width: screenWidth, height: screenHeight } = useWindowDimensions();
    const [imageSize, setImageSize] = useState<{ width: number; height: number } | null>(null);
    const [canvasDimensions, setCanvasDimensions] = useState({ width: 0, height: 0 });

    // Screen size breakpoints (matching CanvasEditor)
    const isVerySmallScreen = screenWidth < 360;
    const isSmallScreen = screenWidth >= 360 && screenWidth < 400;
    const isMediumScreen = screenWidth >= 400 && screenWidth < 768;
    const isLargeScreen = screenWidth >= 768 && screenWidth < 1024;
    const isVeryLargeScreen = screenWidth >= 1024;

    // Responsive icon sizes and padding (matching CanvasEditor)
    const iconSize = isVerySmallScreen ? 19 : isSmallScreen ? 20 : isMediumScreen ? 21 : isLargeScreen ? 22 : 23;
    const iconButtonPadding = isVerySmallScreen ? 3 : isSmallScreen ? 4 : isMediumScreen ? 5 : isLargeScreen ? 6 : 7;
    const iconButtonMinSize = isVerySmallScreen ? 30 : isSmallScreen ? 32 : isMediumScreen ? 36 : 40;
    const topBarPaddingH = isVerySmallScreen ? 6 : isSmallScreen ? 8 : isMediumScreen ? 12 : isLargeScreen ? 16 : 20;
    const topBarPaddingV = isVerySmallScreen ? 6 : isSmallScreen ? 8 : isMediumScreen ? 10 : isLargeScreen ? 12 : 14;
    const topBarMarginH = isVerySmallScreen ? 2 : isSmallScreen ? 4 : isMediumScreen ? 8 : isLargeScreen ? 12 : 16;
    const topBarActionsGap = isVerySmallScreen ? 2 : isSmallScreen ? 3 : isMediumScreen ? 4 : isLargeScreen ? 5 : 6;

    // Reset all states when modal closes
    useEffect(() => {
        if (!visible) {
            // Clear all states when modal is closed
            setPrompt('');
            setHasSentPrompt(false);
            setPosterLoading(false);
            setShowPosterMCQModal(false);
            setPosterMCQData(null);
            setGeneratedImageUri(null);
            setPreviousImageUri(null);
            setShowComparisonSlider(false);
            setSliderPosition(0.5);
            setShowIdeationModal(false);
            setInitialPrompt('');
            setInitialAIResponse('');
            setAllQuestions([]);
            setCurrentQuestionIndex(0);
            setSessionId(null);
            setCollectedAnswers([]);
            setShowPosterLoading(false);
        }
    }, [visible]);

    // Calculate canvas display dimensions based on selected size
    useEffect(() => {
        if (dimensions) {
            const [widthStr, heightStr] = dimensions.split('x').map(s => s.trim());
            const width = parseInt(widthStr);
            const height = parseInt(heightStr);
            if (!isNaN(width) && !isNaN(height)) {
                setImageSize({ width, height });
                
                // Calculate display dimensions
                const maxWidth = screenWidth * 0.8;
                const maxHeight = screenHeight * 0.6;
                const aspectRatio = width / height;

                let displayWidth = maxWidth;
                let displayHeight = displayWidth / aspectRatio;

                if (displayHeight > maxHeight) {
                    displayHeight = maxHeight;
                    displayWidth = displayHeight * aspectRatio;
                }

                setCanvasDimensions({ width: displayWidth, height: displayHeight });
            }
        }
    }, [dimensions, screenWidth, screenHeight]);

    // Pan responder for slider
    const panResponder = useMemo(
        () =>
            PanResponder.create({
                onStartShouldSetPanResponder: () => true,
                onMoveShouldSetPanResponder: () => true,
                onPanResponderGrant: () => { },
                onPanResponderMove: (evt) => {
                    const { pageX } = evt.nativeEvent;
                    const canvasLeft = (screenWidth - canvasDimensions.width) / 2;
                    const relativeX = pageX - canvasLeft;
                    const newPosition = Math.max(0, Math.min(1, relativeX / canvasDimensions.width));
                    setSliderPosition(newPosition);
                },
                onPanResponderRelease: () => { },
            }),
        [canvasDimensions.width, screenWidth]
    );

    const toggleComparisonSlider = () => {
        setShowComparisonSlider(!showComparisonSlider);
        if (!showComparisonSlider) {
            setSliderPosition(0.5);
        }
    };

    // Can show slider if we have both previous and current images (before and after)
    // When output is received, we compare previousImageUri (before) with generatedImageUri (after)
    const canShowSlider = previousImageUri !== null && generatedImageUri !== null;

    // Calculate display dimensions maintaining aspect ratio
    const getCanvasStyle = () => {
        if (!imageSize) {
            return { width: '80%', aspectRatio: 3 / 4 };
        }

        const maxWidth = screenWidth * 0.8;
        const maxHeight = screenHeight * 0.6;
        const aspectRatio = imageSize.width / imageSize.height;

        let width = maxWidth;
        let height = width / aspectRatio;

        if (height > maxHeight) {
            height = maxHeight;
            width = height * aspectRatio;
        }

        return {
            width,
            height,
            maxWidth: '80%',
        };
    };

    // When user presses send, call PosterService API
    const handleSend = async () => {
        if (!prompt.trim()) return;
        
        // If we're in question-answering mode, handle answer submission
        if (hasSentPrompt && currentQuestionIndex < allQuestions.length) {
            const currentQuestion = allQuestions[currentQuestionIndex];
            const answer = prompt.trim();
            
            // Add answer to collected answers
            const newAnswer = { id: currentQuestion.id, answer };
            setCollectedAnswers(prev => [...prev, newAnswer]);
            
            // Clear prompt
            setPrompt('');
            
            // Check if this is the last question
            if (currentQuestionIndex === allQuestions.length - 1) {
                // Submit all answers
                await submitAllAnswers([...collectedAnswers, newAnswer]);
            } else {
                // Move to next question
                setCurrentQuestionIndex(prev => prev + 1);
            }
            return;
        }
        
        // Initial prompt submission
        if (!referenceImage) {
            Alert.alert('Error', 'Please add an image using the plus button first');
            return;
        }
        
        // Mark that prompt has been sent - hide close button
        setHasSentPrompt(true);
        
        setPosterLoading(true);
        Keyboard.dismiss();

        // Store user's prompt and open IdeationModal immediately
        const userPrompt = prompt.trim();
        setInitialPrompt(userPrompt);
        setInitialAIResponse(''); // Will be updated when API response arrives
        setShowIdeationModal(true);
        setPrompt(''); // Clear prompt in input field

        try {
            console.log('📸 Poster: Uploading image and getting questions...');
            // Determine which image to use as main and reference
            // If generatedImageUri exists (output is shown), it becomes the reference (canvas)
            // The new referenceImage (from plus button) becomes the main image
            const mainImage = referenceImage; // Main image (from plus button) - required
            const referenceImageForAPI = generatedImageUri || canvasUri || null; // Reference image (output or canvas) - optional
            
            // Main image is referenceImage (from plus button), reference_image is generatedImageUri or canvasUri
            const result = await PosterService.uploadImageAndGetQuestions(
                mainImage, // Main image (from plus button) - required
                userPrompt,
                referenceImageForAPI // Reference image (output or canvas) - optional
            );

            if (result.success && result.data) {
                console.log('✅ Got response:', result.data);
                
                // Stop loading immediately when response is received
                setPosterLoading(false);
                
                // Save session ID
                setSessionId(result.data.session_id);
                
                // Check if image_base64 is present in response
                if (result.data.image_base64) {
                    // Set previous image for comparison slider (before = canvas/reference, after = generated)
                    if (!previousImageUri) {
                        setPreviousImageUri(canvasUri || referenceImage || null);
                    }
                    // Convert base64 to data URI
                    let imageBase64 = result.data.image_base64;
                    if (!imageBase64.startsWith('data:')) {
                        imageBase64 = `data:image/png;base64,${imageBase64}`;
                    }
                    setGeneratedImageUri(imageBase64);
                }
                
                // Get questions from response (API may return 'questions' or 'follow_up_questions')
                const questionsFromResponse = (result.data as any).questions || result.data.follow_up_questions || [];
                
                // Transform questions - include options for examples
                const transformedQuestions = questionsFromResponse.map((q: any) => {
                    // Truncate "Choose from [Best option]" from question text
                    let questionText = q.question || '';
                    questionText = questionText.replace(/\s*Choose from \[Best option\]\s*/gi, '').trim();
                    
                    // Extract options if available
                    let options: any[] = [];
                    if (Array.isArray(q.options) && q.options.length > 0) {
                        const firstOption = q.options[0];
                        if (firstOption && typeof firstOption === 'object' && firstOption.value !== undefined) {
                            options = q.options.map((opt: any) => ({
                                key: String(opt.key || '').trim(),
                                value: String(opt.value || '').trim(),
                                effect: String(opt.effect || '').trim()
                            }));
                        } else if (typeof firstOption === 'string') {
                            options = q.options.map((opt: string, idx: number) => ({
                                key: String.fromCharCode(65 + idx),
                                value: String(opt).trim(),
                                effect: ''
                            }));
                        }
                    }
                    
                    return {
                        id: q.id || `q${questionsFromResponse.indexOf(q) + 1}`,
                        question: questionText,
                        category: q.category || '',
                        priority: q.priority || '',
                        options: options
                    };
                });

                // Set all questions and start with first one
                // Reset question state for fresh start
                setAllQuestions(transformedQuestions);
                setCurrentQuestionIndex(0);
                setCollectedAnswers([]);
                
                // Keep IdeationModal open to show questions there
                // Questions will be shown in IdeationModal
            } else {
                const errorMsg = result.errorMessage || 'Failed to get poster questions';
                Alert.alert('Error', errorMsg);
            }
        } catch (error: any) {
            console.error('❌ Error in handleSend:', error);
            Alert.alert('Error', error.message || 'Failed to process request');
        } finally {
            setPosterLoading(false);
        }
    };

    // Submit all collected answers
    const submitAllAnswers = async (answers: { id: string; answer: string }[]) => {
        if (!sessionId) {
            Alert.alert('Error', 'Session ID not found');
            return;
        }
        
        setShowPosterLoading(true);
        setShowPosterMCQModal(false);
        
        try {
            console.log('📤 Submitting all answers:', answers);
            const result = await PosterService.submitAnswers(sessionId, answers);
            
            // Stop loading immediately when response is received
            setShowPosterLoading(false);
            
            if (result.success) {
                // Check if image_base64 is present (always show it if available, regardless of follow-up questions)
                if (result.generated_image_base64) {
                    // Set previous image for comparison slider (before = canvas/reference, after = generated)
                    if (!previousImageUri) {
                        setPreviousImageUri(canvasUri || referenceImage || null);
                    }
                    setGeneratedImageUri(result.generated_image_base64);
                    // Close IdeationModal when output is shown
                    setShowIdeationModal(false);
                }
                
                // Check if there are more follow-up questions
                if (result.hasFollowUpQuestions && result.followUpQuestions && result.followUpQuestions.length > 0) {
                    // More questions - continue the flow in IdeationModal
                    const transformedQuestions = result.followUpQuestions.map((q: any) => {
                        // Truncate "Choose from [Best option]" from question text
                        let questionText = q.question || '';
                        questionText = questionText.replace(/\s*Choose from \[Best option\]\s*/gi, '').trim();
                        
                        // Extract options if available
                        let options: any[] = [];
                        if (Array.isArray(q.options) && q.options.length > 0) {
                            const firstOption = q.options[0];
                            if (firstOption && typeof firstOption === 'object' && firstOption.value !== undefined) {
                                options = q.options.map((opt: any) => ({
                                    key: String(opt.key || '').trim(),
                                    value: String(opt.value || '').trim(),
                                    effect: String(opt.effect || '').trim()
                                }));
                            } else if (typeof firstOption === 'string') {
                                options = q.options.map((opt: string, idx: number) => ({
                                    key: String.fromCharCode(65 + idx),
                                    value: String(opt).trim(),
                                    effect: ''
                                }));
                            }
                        }
                        
                        return {
                            id: q.id || `q${result.followUpQuestions.indexOf(q) + 1}`,
                            question: questionText,
                            category: q.category || '',
                            priority: q.priority || '',
                            options: options
                        };
                    });
                    
                    setAllQuestions(transformedQuestions);
                    setCurrentQuestionIndex(0);
                    setCollectedAnswers([]);
                    // Keep IdeationModal open to show new questions
                } else {
                    // No more questions - navigate to canvas with the generated image
                    if (result.generated_image_base64) {
                        // Close IdeationModal first
                        setShowIdeationModal(false);
                        
                        setSharedImage(result.generated_image_base64);
                        setEditorMode('ai');
                        
                        // Close poster modal and navigate to canvas immediately (no delay)
                        onClose();
                        router.push('/canvas-editor');
                    } else {
                        Alert.alert('Error', 'No image received');
                    }
                }
            } else {
                const errorMsg = result.errorMessage || 'Failed to generate poster';
                Alert.alert('Error', errorMsg);
            }
        } catch (error: any) {
            console.error('❌ Error submitting answers:', error);
            Alert.alert('Error', error.message || 'Failed to submit answers');
        } finally {
            setShowPosterLoading(false);
        }
    };


    return (
        <Modal visible={visible} animationType="slide" transparent={true} onRequestClose={onClose}>
            <SafeAreaView style={styles.modalContainer} edges={['top']}>
                {/* Top Bar - Matching CanvasEditor style */}
                <View
                    style={[
                        styles.topBarWrapper,
                        {
                            paddingHorizontal: topBarMarginH,
                            paddingTop: isVerySmallScreen ? 4 : isSmallScreen ? 6 : isMediumScreen ? 8 : 10,
                            paddingBottom: isVerySmallScreen ? 4 : isSmallScreen ? 6 : isMediumScreen ? 8 : 10,
                        }
                    ]}
                >
                    <View
                        style={[
                            styles.topBar,
                            {
                                paddingHorizontal: topBarPaddingH,
                                paddingVertical: topBarPaddingV,
                                minHeight: isVerySmallScreen ? 40 : isSmallScreen ? 44 : isMediumScreen ? 48 : isLargeScreen ? 52 : 56,
                                flexDirection: 'row',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                            }
                        ]}
                    >
                        {/* Back button on the left */}
                        <TouchableOpacity
                            style={[
                                styles.iconButton,
                                {
                                    padding: iconButtonPadding,
                                    minWidth: iconButtonMinSize,
                                    minHeight: iconButtonMinSize,
                                    flexShrink: 0,
                                }
                            ]}
                            onPress={() => {
                                // Clear all states when back button is pressed
                                setPrompt('');
                                setHasSentPrompt(false);
                                setPosterLoading(false);
                                setShowPosterMCQModal(false);
                                setPosterMCQData(null);
                                setGeneratedImageUri(null);
                                setShowComparisonSlider(false);
                                setSliderPosition(0.5);
                                // Clear reference image
                                if (onAddReferenceImage) {
                                    onAddReferenceImage(null);
                                }
                                onClose();
                            }}
                        >
                            <MaterialIcons name="arrow-back" size={iconSize} color="#ffffff" />
                        </TouchableOpacity>

                        {/* Action buttons: Redo, Undo, Compare, Share on the right */}
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: topBarActionsGap }}>
                            <TouchableOpacity
                                style={[
                                    styles.iconButton,
                                    {
                                        padding: iconButtonPadding,
                                        minWidth: iconButtonMinSize,
                                        minHeight: iconButtonMinSize,
                                    },
                                    styles.iconButtonDisabled
                                ]}
                                disabled
                            >
                                <MaterialIcons name="redo" size={iconSize} color="#666" />
                            </TouchableOpacity>

                            <TouchableOpacity
                                style={[
                                    styles.iconButton,
                                    {
                                        padding: iconButtonPadding,
                                        minWidth: iconButtonMinSize,
                                        minHeight: iconButtonMinSize,
                                    },
                                    styles.iconButtonDisabled
                                ]}
                                disabled
                            >
                                <MaterialIcons name="undo" size={iconSize} color="#666" />
                            </TouchableOpacity>

                            <TouchableOpacity
                                style={[
                                    styles.iconButton,
                                    {
                                        padding: iconButtonPadding,
                                        minWidth: iconButtonMinSize,
                                        minHeight: iconButtonMinSize,
                                    },
                                    showComparisonSlider && styles.iconButtonActive,
                                    !canShowSlider && styles.iconButtonDisabled
                                ]}
                                onPress={toggleComparisonSlider}
                                disabled={!canShowSlider || loading || posterLoading}
                            >
                                <MaterialIcons
                                    name="compare"
                                    size={iconSize}
                                    color={showComparisonSlider ? '#31a8ff' : (canShowSlider && !loading && !posterLoading ? '#ffffff' : '#666')}
                                />
                            </TouchableOpacity>

                            <TouchableOpacity
                                style={[
                                    styles.iconButton,
                                    {
                                        padding: iconButtonPadding,
                                        minWidth: iconButtonMinSize,
                                        minHeight: iconButtonMinSize,
                                    },
                                    !(generatedImageUri || canvasUri || referenceImage) && styles.iconButtonDisabled
                                ]}
                                onPress={() => {
                                    // Use generated image if available, otherwise use canvas or reference image
                                    const imageToShare = generatedImageUri || canvasUri || referenceImage;
                                    if (imageToShare) {
                                        setShowShareModal(true);
                                    }
                                }}
                                disabled={!(generatedImageUri || canvasUri || referenceImage) || loading || posterLoading}
                            >
                                <MaterialIcons
                                    name="share"
                                    size={iconSize}
                                    color={(generatedImageUri || canvasUri || referenceImage) && !loading && !posterLoading ? '#ffffff' : '#666'}
                                />
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>

                {/* Canvas Area - Show reference image when added, otherwise show white canvas */}
                <View style={styles.canvasArea}>
                    {showComparisonSlider && canShowSlider && previousImageUri && (generatedImageUri || canvasUri) && canvasDimensions.width > 0 ? (
                        // Comparison slider mode - Before (left) vs After (right)
                        <View style={{ position: 'relative', alignItems: 'center', justifyContent: 'center' }}>
                            <View style={[
                                styles.comparisonContainer,
                                {
                                    width: canvasDimensions.width,
                                    height: canvasDimensions.height,
                                }
                            ]}>
                                {/* After Image (right side - full) - Current/Final state */}
                                <View style={[styles.imageWrapper, {
                                    width: canvasDimensions.width,
                                    height: canvasDimensions.height,
                                }]}>
                                    <Image
                                        source={{ uri: generatedImageUri || canvasUri }}
                                        style={[styles.comparisonImage, {
                                            width: canvasDimensions.width,
                                            height: canvasDimensions.height,
                                        }]}
                                        resizeMode="contain"
                                    />
                                </View>

                                {/* Before Image (left side, clipped by slider) - Previous state */}
                                <View style={[
                                    styles.imageWrapper,
                                    {
                                        width: canvasDimensions.width,
                                        height: canvasDimensions.height,
                                        position: 'absolute',
                                        left: 0,
                                        top: 0,
                                    }
                                ]}>
                                    <View style={{
                                        overflow: 'hidden',
                                        width: canvasDimensions.width * sliderPosition,
                                        height: '100%',
                                    }}>
                                        <Image
                                            source={{ uri: previousImageUri }}
                                            style={[styles.comparisonImage, {
                                                width: canvasDimensions.width,
                                                height: canvasDimensions.height,
                                            }]}
                                            resizeMode="contain"
                                        />
                                    </View>
                                </View>

                                {/* Slider Handle */}
                                <View
                                    style={[
                                        styles.sliderHandle,
                                        {
                                            left: (canvasDimensions.width * sliderPosition) - 22,
                                            height: canvasDimensions.height,
                                        }
                                    ]}
                                    {...panResponder.panHandlers}
                                >
                                    <View style={styles.sliderLine} />
                                    <View style={styles.sliderCircle}>
                                        <MaterialIcons name="compare" size={24} color="#ffffff" />
                                    </View>
                                </View>

                                {/* Labels */}
                                <View style={styles.labelContainer}>
                                    {sliderPosition > 0.3 && (
                                        <View style={[styles.label, { top: 10, left: 10 }]}>
                                            <Text style={styles.labelText}>Before</Text>
                                        </View>
                                    )}
                                    {sliderPosition < 0.7 && (
                                        <View style={[styles.label, { top: 10, right: 10 }]}>
                                            <Text style={styles.labelText}>After</Text>
                                        </View>
                                    )}
                                </View>
                            </View>
                        </View>
                    ) : (
                        // Normal mode - show generated image if available, otherwise white canvas
                        <Image
                            source={generatedImageUri ? { uri: generatedImageUri } : (canvasUri ? { uri: canvasUri } : whiteimg)}
                            style={[styles.canvas, getCanvasStyle(), { backgroundColor: '#fff' }]}
                            resizeMode="contain"
                        />
                    )}
                </View>

                {/* Reference Image Display in Center */}
                {referenceImage && (
                    <View style={styles.referenceImageContainer}>
                        <View style={styles.referenceImageWrapper}>
                            <Image
                                source={{ uri: referenceImage }}
                                style={styles.referenceImageThumbnail}
                                resizeMode="cover"
                            />
                            {/* Only show close button if prompt hasn't been sent */}
                            {!hasSentPrompt && (
                                <TouchableOpacity
                                    style={styles.referenceImageCloseButton}
                                    onPress={() => {
                                        if (onAddReferenceImage) {
                                            onAddReferenceImage(null);
                                        }
                                    }}
                                >
                                    <MaterialIcons name="close" size={16} color="#fff" />
                                </TouchableOpacity>
                            )}
                        </View>
                    </View>
                )}


                {/* Bottom Bar Input (only plus, mic, and input) */}
                <TouchableOpacity 
                    style={styles.inputBar}
                    activeOpacity={hasSentPrompt ? 0.7 : 1}
                    onPress={() => {
                        // Open IdeationModal when input bar is clicked (only if prompt was already sent)
                        if (hasSentPrompt && !showIdeationModal) {
                            setShowIdeationModal(true);
                        }
                    }}
                    disabled={!hasSentPrompt}
                >
                    <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                        <TouchableOpacity 
                            style={styles.plusButton} 
                            onPress={async () => {
                                // If questions are still being answered, open IdeationModal instead
                                if (hasSentPrompt && currentQuestionIndex < allQuestions.length) {
                                    setShowIdeationModal(true);
                                    return;
                                }
                                
                                // If output is shown, reset everything for a new prompt
                                if (generatedImageUri) {
                                    // Reset all states for fresh start
                                    setPrompt('');
                                    setHasSentPrompt(false);
                                    setPosterLoading(false);
                                    setShowPosterMCQModal(false);
                                    setPosterMCQData(null);
                                    setPreviousImageUri(null);
                                    setShowComparisonSlider(false);
                                    setSliderPosition(0.5);
                                    setShowIdeationModal(false);
                                    setInitialPrompt('');
                                    setInitialAIResponse('');
                                    setAllQuestions([]);
                                    setCurrentQuestionIndex(0);
                                    setSessionId(null);
                                    setCollectedAnswers([]);
                                    setShowPosterLoading(false);
                                    // Keep generatedImageUri as it becomes the new canvas/reference image
                                }
                                
                                try {
                                    const result = await ImagePicker.launchImageLibraryAsync({
                                        mediaTypes: ImagePicker.MediaTypeOptions.Images,
                                        allowsEditing: false,
                                        quality: 1,
                                    });

                                    if (!result.canceled && result.assets[0]) {
                                        const uri = result.assets[0].uri;
                                        onAddReferenceImage && onAddReferenceImage(uri);
                                    }
                                } catch (error) {
                                    console.error('Error picking image:', error);
                                    Alert.alert('Error', 'Failed to pick image from gallery');
                                }
                            }}
                        >
                            <MaterialIcons name="add" size={22} color="#fff" />
                        </TouchableOpacity>
                        <TextInput
                            style={styles.input}
                            placeholder={hasSentPrompt && currentQuestionIndex < allQuestions.length 
                                ? allQuestions[currentQuestionIndex]?.question || "Type your answer..."
                                : "Type or say what you want to do?"}
                            placeholderTextColor="#aaa"
                            value={prompt}
                            onChangeText={(text) => {
                                // Limit to 50 characters for question answers
                                if (hasSentPrompt && currentQuestionIndex < allQuestions.length) {
                                    const limitedText = text.length > 50 ? text.substring(0, 50) : text;
                                    setPrompt(limitedText);
                                } else {
                                    setPrompt(text);
                                }
                            }}
                            maxLength={hasSentPrompt && currentQuestionIndex < allQuestions.length ? 50 : undefined}
                            onFocus={() => {
                                setInputFocused(true);
                                // Open IdeationModal when input is focused (only if all questions answered)
                                if (hasSentPrompt && currentQuestionIndex >= allQuestions.length && !showIdeationModal) {
                                    setShowIdeationModal(true);
                                }
                            }}
                            onBlur={() => setInputFocused(false)}
                            editable={!loading && (hasSentPrompt ? currentQuestionIndex < allQuestions.length : true)}
                            onSubmitEditing={handleSend}
                            returnKeyType="send"
                            pointerEvents={hasSentPrompt && currentQuestionIndex >= allQuestions.length ? 'none' : 'auto'}
                        />
                        <TouchableOpacity 
                            style={[styles.micButton, (!prompt.trim() || posterLoading || loading || (!referenceImage && !hasSentPrompt)) && styles.micButtonDisabled]} 
                            onPress={() => {
                                if (hasSentPrompt && currentQuestionIndex >= allQuestions.length) {
                                    // If all questions answered, open IdeationModal instead
                                    setShowIdeationModal(true);
                                    return;
                                }
                                handleSend();
                            }}
                            disabled={(!referenceImage && !hasSentPrompt) || !prompt.trim() || posterLoading || loading}
                        >
                            {posterLoading ? (
                                <ActivityIndicator size="small" color="#fff" />
                            ) : (
                                <MaterialIcons name="send" size={22} color={prompt.trim() && !posterLoading && !loading && (referenceImage || hasSentPrompt) ? '#fff' : '#666'} />
                            )}
                        </TouchableOpacity>
                    </View>
                </TouchableOpacity>

                {/* Poster Loading Screen - Overlay on top of modal */}
                <PosterLoading visible={showPosterLoading} />
            </SafeAreaView>

            {/* Poster MCQ Modal - Keep for backward compatibility but won't be used in new flow */}
            {posterMCQData && showPosterMCQModal && (
                <PosterMCQModal
                    visible={showPosterMCQModal}
                    onClose={() => {
                        setShowPosterMCQModal(false);
                        setPosterMCQData(null);
                    }}
                    questions={posterMCQData.questions}
                    onSubmit={async (answers: Record<string, string>) => {
                        setPosterLoading(true);
                        try {
                            // Convert Record format to array format
                            const answerArray = Object.entries(answers).map(([id, answer]) => ({ id, answer }));
                            const result = await PosterService.submitAnswers(
                                posterMCQData.session_id,
                                answerArray
                            );

                            if (result.success) {
                                // Check if there are follow-up questions
                                if (result.hasFollowUpQuestions && result.followUpQuestions) {
                                    console.log('🔄 Received follow-up questions, showing MCQ modal again...');
                                    
                                    setPosterMCQData({
                                        session_id: result.sessionId || posterMCQData.session_id,
                                        questions: result.followUpQuestions,
                                        message: 'Follow-up questions',
                                        hint: 'Please answer these additional questions to refine your poster',
                                    });
                                    setPosterLoading(false);
                                    return;
                                }

                                // Check if there's a text overlay question
                                if (result.stage === 'text_question' && result.text_question) {
                                    console.log('📝 Text overlay stage reached');
                                    console.log('📝 Text question:', result.text_question);
                                    
                                    // Get image_base64 (could be image_base64 or generated_image_base64)
                                    const imageBase64 = result.image_base64 || result.generated_image_base64;
                                    
                                    if (imageBase64) {
                                        // Convert base64 to data URI
                                        let cleanBase64 = imageBase64.trim().replace(/\s/g, '');
                                        
                                        // Remove data URI prefix if present
                                        if (cleanBase64.startsWith('data:')) {
                                            const commaIndex = cleanBase64.indexOf(',');
                                            if (commaIndex !== -1) {
                                                cleanBase64 = cleanBase64.substring(commaIndex + 1);
                                            }
                                        }
                                        
                                        // Determine image type from base64 signature
                                        let imageType = 'image/jpeg'; // Default to JPEG since /9j/ indicates JPEG
                                        if (cleanBase64.startsWith('/9j/') || cleanBase64.startsWith('i/9j/')) {
                                            imageType = 'image/jpeg';
                                        } else if (cleanBase64.startsWith('iVBORw0KGgo') || cleanBase64.startsWith('iVBOR')) {
                                            imageType = 'image/png';
                                        } else if (cleanBase64.startsWith('UklGR')) {
                                            imageType = 'image/webp';
                                        }
                                        
                                        const textOverlayImageUri = `data:${imageType};base64,${cleanBase64}`;
                                        console.log('🖼️ Text overlay image URI created:', textOverlayImageUri.substring(0, 50) + '...');
                                        console.log('🖼️ Image URI length:', textOverlayImageUri.length);
                                        setGeneratedImageUri(textOverlayImageUri);
                                        
                                        // Update posterMCQData with the image and text question
                                        const updatedMCQData = {
                                            ...posterMCQData,
                                            questions: [], // Empty questions array indicates text overlay stage
                                            message: result.message || 'Image generated',
                                            hint: '',
                                            generated_image_base64: textOverlayImageUri, // Pass as generated_image_base64 for the modal
                                            text_question: result.text_question, // Store text question
                                        };
                                        console.log('📝 Updated MCQ data:', {
                                            hasImage: !!updatedMCQData.generated_image_base64,
                                            hasTextQuestion: !!updatedMCQData.text_question,
                                            questionsLength: updatedMCQData.questions.length,
                                        });
                                        setPosterMCQData(updatedMCQData);
                                    } else {
                                        console.warn('⚠️ No image_base64 in text_question response');
                                        // No image, but still show text question
                                        setPosterMCQData({
                                            ...posterMCQData,
                                            questions: [],
                                            message: result.message || 'Image generated',
                                            hint: '',
                                            text_question: result.text_question,
                                        });
                                    }
                                    
                                    // Show text question in modal
                                    // The PosterMCQModal will handle text overlay stage
                                    setPosterLoading(false);
                                    return;
                                }

                                // Final image generated (skip text overlay if this is the final image)
                                if (result.generated_image_base64 && result.stage !== 'text_question') {
                                    console.log('✅ Poster generated successfully! Final image received.');
                                    
                                    // Convert base64 to data URI for display
                                    let cleanBase64 = result.generated_image_base64.trim().replace(/\s/g, '');
                                    
                                    // Remove data URI prefix if present
                                    if (cleanBase64.startsWith('data:')) {
                                        const commaIndex = cleanBase64.indexOf(',');
                                        if (commaIndex !== -1) {
                                            cleanBase64 = cleanBase64.substring(commaIndex + 1);
                                        }
                                    }
                                    
                                    // Determine image type from base64 signature
                                    let imageType = 'image/jpeg'; // Default to JPEG
                                    if (cleanBase64.startsWith('/9j/') || cleanBase64.startsWith('i/9j/')) {
                                        imageType = 'image/jpeg';
                                    } else if (cleanBase64.startsWith('iVBORw0KGgo') || cleanBase64.startsWith('iVBOR')) {
                                        imageType = 'image/png';
                                    } else if (cleanBase64.startsWith('UklGR')) {
                                        imageType = 'image/webp';
                                    }
                                    
                                    // Create data URI
                                    const finalImageUri = `data:${imageType};base64,${cleanBase64}`;
                                    console.log('🖼️ Final image URI format:', finalImageUri.substring(0, 50) + '...');
                                    
                                    // Store the current state as "previous" before setting the new generated image
                                    // This allows comparison between before (canvasUri/referenceImage) and after (generated image)
                                    if (!previousImageUri) {
                                        setPreviousImageUri(canvasUri || referenceImage || null);
                                    }
                                    
                                    // Store the generated image URI
                                    setGeneratedImageUri(finalImageUri);
                                    
                                    // Close MCQ modal
                                    setShowPosterMCQModal(false);
                                    setPosterMCQData(null);
                                    
                                    // Set the image in canvas context and navigate to canvas editor
                                    setSharedImage(finalImageUri);
                                    setEditorMode('ai');
                                    
                                    // Close poster modal and navigate to canvas
                                    onClose();
                                    
                                    // Small delay to ensure contexts are set before navigation
                                    setTimeout(() => {
                                        router.push('/canvas-editor');
                                    }, 100);
                                    
                                    // Clear the prompt
                                    setPrompt('');
                                    
                                    setPosterLoading(false);
                                    return;
                                }
                            } else {
                                const errorMsg = result.errorMessage || 'Failed to generate poster';
                                Alert.alert('Error', errorMsg);
                            }
                        } catch (error: any) {
                            console.error('❌ Error submitting MCQ answers:', error);
                            Alert.alert('Error', error.message || 'Failed to submit answers');
                        } finally {
                            setPosterLoading(false);
                        }
                    }}
                    loading={posterLoading}
                    generatedImageBase64={posterMCQData?.generated_image_base64 || null}
                    isTextOverlayStage={!!(posterMCQData?.questions?.length === 0 && posterMCQData?.text_question)}
                    textQuestion={posterMCQData?.text_question || null}
                    onTextDecision={async (answer: string) => {
                        if (!posterMCQData) return;
                        
                        setPosterLoading(true);
                        try {
                            // Submit text decision using handleTextDecision
                            const textResult = await PosterService.handleTextDecision(
                                answer,
                                posterMCQData.session_id
                            );
                            
                            if (textResult.success) {
                                // Check if there are more questions
                                if (textResult.needs_more_info && textResult.questions && textResult.questions.length > 0) {
                                    // Transform questions
                                    const transformedQuestions = textResult.questions.map((q: any) => {
                                        const question = { ...q };
                                        if (Array.isArray(question.options) && question.options.length > 0) {
                                            const firstOption = question.options[0];
                                            if (firstOption && typeof firstOption === 'object' && firstOption.key !== undefined) {
                                                question.options = question.options.map((opt: any) => ({
                                                    key: String(opt.key || '').trim(),
                                                    value: String(opt.value || '').trim(),
                                                    effect: String(opt.effect || '').trim()
                                                }));
                                            } else if (typeof firstOption === 'string') {
                                                question.options = question.options.map((opt: string, idx: number) => ({
                                                    key: String.fromCharCode(65 + idx),
                                                    value: String(opt).trim(),
                                                    effect: ''
                                                }));
                                            }
                                        }
                                        return question;
                                    });
                                    
                                    setPosterMCQData({
                                        ...posterMCQData,
                                        questions: transformedQuestions,
                                        text_question: undefined,
                                        generated_image_base64: undefined,
                                    });
                                    setPosterLoading(false);
                                    return;
                                }
                                
                                // Final image - use the already generated image
                                setShowPosterMCQModal(false);
                                setPosterMCQData(null);
                                
                                // Set the image in all contexts
                                if (generatedImageUri) {
                                    setSharedImage(generatedImageUri);
                                    setEditorMode('ai');
                                    
                                    // Close poster modal and navigate to canvas
                                    onClose();
                                    
                                    // Small delay to ensure contexts are set before navigation
                                    setTimeout(() => {
                                        router.push('/canvas-editor');
                                    }, 100);
                                }
                            } else {
                                const errorMsg = textResult.errorMessage || 'Failed to apply text overlay';
                                Alert.alert('Error', errorMsg);
                            }
                        } catch (error: any) {
                            console.error('❌ Error submitting text decision:', error);
                            Alert.alert('Error', error.message || 'Failed to submit text decision');
                        } finally {
                            setPosterLoading(false);
                        }
                    }}
                    />
            )}

            {/* Ideation Modal */}
            <IdeationModal
                visible={showIdeationModal}
                onClose={() => setShowIdeationModal(false)}
                onBack={() => setShowIdeationModal(false)}
                initialPrompt={initialPrompt}
                initialAIResponse={initialAIResponse}
                questions={allQuestions}
                showLoading={showPosterLoading}
                onAnswerSubmit={async (answers) => {
                    // Submit all answers and show loading
                    setShowPosterLoading(true);
                    await submitAllAnswers(answers);
                }}
            />

            {/* Share Modal */}
            <ShareModal
                visible={showShareModal}
                onClose={() => setShowShareModal(false)}
                imageUri={generatedImageUri || canvasUri || referenceImage}
            />

            {/* Adobe Stock Modal */}
            <AdobeStockModal
                visible={showAdobeStockModal}
                onClose={() => setShowAdobeStockModal(false)}
                onImageSelect={(imageUrl) => {
                    onAddReferenceImage && onAddReferenceImage(imageUrl);
                    setShowAdobeStockModal(false);
                }}
            />
        </Modal>
    );
}

const styles = StyleSheet.create({
    modalContainer: {
        flex: 1,
        backgroundColor: '#111',
        justifyContent: 'flex-start',
    },
    topBarWrapper: {
        width: '100%',
        alignSelf: 'stretch',
    },
    topBar: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        backgroundColor: '#1a1a1a',
        borderBottomWidth: 1,
        borderBottomColor: '#333',
        borderRadius: 50,
        zIndex: 1000,
        position: 'relative',
        overflow: 'hidden',
        width: '100%',
    },
    iconButton: {
        borderRadius: 8,
        justifyContent: 'center',
        alignItems: 'center',
    },
    topBarActions: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    canvasArea: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#111',
    },
    canvas: {
        width: '80%',
        aspectRatio: 3 / 4,
        backgroundColor: '#fff',
        borderRadius: 16,
        marginVertical: 24,
    },
    inputBar: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#232323',
        borderRadius: 24,
        margin: 16,
        marginTop: 11, // Moved up by 5px (was 16, now 11)
        paddingHorizontal: 12,
        paddingVertical: 8,
    },
    plusButton: {
        padding: 8,
        marginRight: 4,
        backgroundColor: '#222',
        borderRadius: 16,
    },
    input: {
        flex: 1,
        color: '#fff',
        fontSize: 16,
        paddingHorizontal: 12,
        paddingVertical: 8,
        ...(Platform.OS === 'web' && {
        outlineStyle: 'none' as any,
        outlineWidth: 0,
        }),
    },
    micButton: {
        padding: 8,
        marginLeft: 4,
        backgroundColor: '#222',
        borderRadius: 16,
    },
    micButtonDisabled: {
        opacity: 0.5,
    },
    iconButtonActive: {
        backgroundColor: 'rgba(49, 168, 255, 0.2)',
        borderRadius: 8,
    },
    iconButtonDisabled: {
        opacity: 0.3,
    },
    comparisonContainer: {
        position: 'relative',
        borderRadius: 16,
        overflow: 'hidden',
    },
    imageWrapper: {
        position: 'relative',
    },
    comparisonImage: {
        borderRadius: 16,
    },
    sliderHandle: {
        position: 'absolute',
        width: 44,
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 10,
        top: 0,
    },
    sliderLine: {
        position: 'absolute',
        top: 0,
        bottom: 0,
        width: 3,
        backgroundColor: '#31a8ff',
    },
    sliderCircle: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: '#31a8ff',
        justifyContent: 'center',
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.3,
        shadowRadius: 4,
        elevation: 5,
    },
    labelContainer: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        pointerEvents: 'none',
    },
    label: {
        position: 'absolute',
        backgroundColor: 'rgba(0, 0, 0, 0.7)',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 4,
    },
    labelText: {
        color: '#fff',
        fontSize: 12,
        fontWeight: '600',
    },
    referenceImageContainer: {
        position: 'absolute',
        bottom: 100, // Above the input bar (input bar height + margin)
        left: 0,
        right: 0,
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 10,
    },
    referenceImageWrapper: {
        position: 'relative',
        width: 80,
        height: 80,
        borderRadius: 8,
        overflow: 'hidden',
        backgroundColor: '#2a2a2a',
        borderWidth: 2,
        borderColor: '#31a8ff',
    },
    referenceImageThumbnail: {
        width: '100%',
        height: '100%',
    },
    referenceImageCloseButton: {
        position: 'absolute',
        top: 4,
        right: 4,
        width: 24,
        height: 24,
        borderRadius: 12,
        backgroundColor: 'rgba(0, 0, 0, 0.7)',
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 11,
    },
    ideationButton: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#31a8ff',
        borderRadius: 20,
        paddingHorizontal: 12,
        paddingVertical: 8,
        marginHorizontal: 16,
        marginBottom: 8,
        gap: 6,
    },
    ideationButtonText: {
        color: '#fff',
        fontSize: 14,
        fontWeight: '500',
    },
    questionDisplayContainer: {
        position: 'absolute',
        bottom: 100, // Above the input bar
        left: 0,
        right: 0,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 20,
        zIndex: 10,
    },
    questionText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '500',
        textAlign: 'center',
        marginBottom: 8,
    },
    questionProgress: {
        color: '#aaa',
        fontSize: 12,
        textAlign: 'center',
    },
});
