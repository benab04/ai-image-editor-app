import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Image, Keyboard, Modal, PanResponder, Platform, StyleSheet, Text, TextInput, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useCanvas } from '../../contexts/CanvasContext';
import { useEditor } from '../../contexts/EditorContext';
import { useImage } from '../../contexts/ImageContext';
import { PosterService, GenerateResponse } from '../../services/PosterService';
import AdobeStockModal from '../HomePage/AdobeStockModal';
import IdeationModal from './IdeationModal';
import PosterMCQModal from './PosterMCQModal';
import ShareModal from './ShareModal';
import whiteimg from '../assets/images/white_image.jpeg';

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
    const [showAdobeStockModal, setShowAdobeStockModal] = useState(false);
    const [hasSentPrompt, setHasSentPrompt] = useState(false); // Track if user has sent the prompt
    const [showIdeationModal, setShowIdeationModal] = useState(false);
    const [initialPrompt, setInitialPrompt] = useState<string>('');
    const [initialAIResponse, setInitialAIResponse] = useState<string>('');
    const [showShareModal, setShowShareModal] = useState(false);
    const { setEditorMode } = useEditor();
    const { setSharedImage } = useImage();
    const router = useRouter();
    const { dimensions } = useCanvas();
    const { width: screenWidth, height: screenHeight } = useWindowDimensions();
    const [imageSize, setImageSize] = useState<{ width: number; height: number } | null>(null);
    const [canvasDimensions, setCanvasDimensions] = useState({ width: 0, height: 0 });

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
            setShowComparisonSlider(false);
            setSliderPosition(0.5);
            setShowIdeationModal(false);
            setInitialPrompt('');
            setInitialAIResponse('');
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

    const canShowSlider = referenceImage !== null;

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
        
        // Mark that prompt has been sent - hide close button
        setHasSentPrompt(true);
        
        const mainImage = referenceImage || canvasUri;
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
            const result = await PosterService.uploadImageAndGetQuestions(
                mainImage,
                userPrompt,
                referenceImage || null
            );

            if (result.success && result.data) {
                console.log('✅ Got MCQ questions:', result.data.questions.length);
                
                // Update AI response in IdeationModal
                setInitialAIResponse(result.data.message || 'I received your request. Let me help you with that!');
                
                // Transform questions to ensure options are in the correct format
                const transformedQuestions = result.data.questions.map((q: any, qIdx: number) => {
                    const question = { ...q };

                    if (Array.isArray(question.options) && question.options.length > 0) {
                        const firstOption = question.options[0];

                        if (firstOption && typeof firstOption === 'object' && firstOption.key !== undefined && firstOption.value !== undefined) {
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
                        } else {
                            question.options = question.options.map((opt: any, idx: number) => ({
                                key: String(opt.key || String.fromCharCode(65 + idx)).trim(),
                                value: String(opt.value || opt.text || opt.label || '').trim(),
                                effect: String(opt.effect || opt.description || '').trim()
                            }));
                        }
                    }

                    return question;
                });

                setPosterMCQData({
                    ...result.data,
                    questions: transformedQuestions
                });
                // Don't show MCQ modal immediately - show IdeationModal instead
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


    return (
        <Modal visible={visible} animationType="slide" transparent={true} onRequestClose={onClose}>
            <SafeAreaView style={styles.modalContainer} edges={['top']}>
                <View style={styles.topBar}>
                    <TouchableOpacity onPress={() => {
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
                    }} style={styles.iconButton}>
                        <MaterialIcons name="arrow-back" size={22} color="#fff" />
                    </TouchableOpacity>
                    <View style={[styles.topBarActions, { flexDirection: 'row', marginLeft: 'auto' }]}>
                        <TouchableOpacity style={styles.iconButton} disabled>
                            <MaterialIcons name="redo" size={22} color="#444" />
                        </TouchableOpacity>
                        <TouchableOpacity style={styles.iconButton} disabled>
                            <MaterialIcons name="undo" size={22} color="#444" />
                        </TouchableOpacity>
                        {/* Comparison slider button */}
                        <TouchableOpacity
                            style={[
                                styles.iconButton,
                                showComparisonSlider && styles.iconButtonActive,
                                !canShowSlider && styles.iconButtonDisabled
                            ]}
                            onPress={toggleComparisonSlider}
                            disabled={!canShowSlider}
                        >
                            <MaterialIcons
                                name="compare"
                                size={22}
                                color={showComparisonSlider ? '#31a8ff' : (canShowSlider ? '#fff' : '#444')}
                            />
                        </TouchableOpacity>
                        <TouchableOpacity 
                            style={styles.iconButton}
                            onPress={() => {
                                // Use generated image if available, otherwise use canvas or reference image
                                const imageToShare = generatedImageUri || canvasUri || referenceImage;
                                if (imageToShare) {
                                    setShowShareModal(true);
                                } else {
                                    Alert.alert('No Image', 'No image available to share.');
                                }
                            }}
                        >
                            <MaterialIcons name="share" size={22} color="#fff" />
                        </TouchableOpacity>
                    </View>
                </View>

                {/* Canvas Area - Show reference image when added, otherwise show white canvas */}
                <View style={styles.canvasArea}>
                    {showComparisonSlider && canShowSlider && referenceImage && canvasDimensions.width > 0 ? (
                        // Comparison slider mode
                        <View style={{ position: 'relative', alignItems: 'center', justifyContent: 'center' }}>
                            <View style={[
                                styles.comparisonContainer,
                                {
                                    width: canvasDimensions.width,
                                    height: canvasDimensions.height,
                                }
                            ]}>
                                {/* Reference Image (right side - full) */}
                                <View style={[styles.imageWrapper, {
                                    width: canvasDimensions.width,
                                    height: canvasDimensions.height,
                                }]}>
                                    <Image
                                        source={{ uri: referenceImage }}
                                        style={[styles.comparisonImage, {
                                            width: canvasDimensions.width,
                                            height: canvasDimensions.height,
                                        }]}
                                        resizeMode="contain"
                                    />
                                </View>

                                {/* White Canvas (left side, clipped by slider) */}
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
                                            source={{ uri: canvasUri }}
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
                                            <Text style={styles.labelText}>ORIGINAL</Text>
                                        </View>
                                    )}
                                    {sliderPosition < 0.7 && (
                                        <View style={[styles.label, { top: 10, right: 10 }]}>
                                            <Text style={styles.labelText}>REFERENCE</Text>
                                        </View>
                                    )}
                                </View>
                            </View>
                        </View>
                    ) : (
                        // Normal mode - show white canvas (never show generated image here, it's old)
                        <Image
                            source={canvasUri ? { uri: canvasUri } : whiteimg}
                            style={[styles.canvas, getCanvasStyle(), { backgroundColor: '#fff' }]}
                            resizeMode="contain"
                        />
                    )}
                </View>

                {/* Reference Image Display Above Keyboard */}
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

                {/* Small div to reopen IdeationModal (shown after prompt is sent) */}
                {hasSentPrompt && !showIdeationModal && (
                    <TouchableOpacity 
                        style={styles.ideationButton}
                        onPress={() => setShowIdeationModal(true)}
                    >
                        <MaterialIcons name="lightbulb" size={16} color="#fff" />
                        <Text style={styles.ideationButtonText}>Continue Conversation</Text>
                    </TouchableOpacity>
                )}

                {/* Bottom Bar Input (only plus, mic, and input) */}
                <View style={styles.inputBar}>
                    <TouchableOpacity style={styles.plusButton} onPress={async () => {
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
                    }}>
                        <MaterialIcons name="add" size={22} color="#fff" />
                    </TouchableOpacity>
                    <TextInput
                        style={styles.input}
                        placeholder="Type or say what you want to do?"
                        placeholderTextColor="#aaa"
                        value={prompt}
                        onChangeText={setPrompt}
                        onFocus={() => setInputFocused(true)}
                        onBlur={() => setInputFocused(false)}
                        editable={!loading}
                        onSubmitEditing={handleSend}
                        returnKeyType="send"
                    />
                    <TouchableOpacity 
                        style={[styles.micButton, (!prompt.trim() || posterLoading || loading) && styles.micButtonDisabled]} 
                        onPress={handleSend}
                        disabled={!prompt.trim() || posterLoading || loading}
                    >
                        {posterLoading ? (
                            <ActivityIndicator size="small" color="#fff" />
                        ) : (
                            <MaterialIcons name="send" size={22} color={prompt.trim() && !posterLoading && !loading ? '#fff' : '#666'} />
                        )}
                    </TouchableOpacity>
                </View>
            </SafeAreaView>

            {/* Poster MCQ Modal */}
            {posterMCQData && (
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
                            const result = await PosterService.submitAnswers(
                                posterMCQData.session_id,
                                answers,
                                posterMCQData.questions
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
    topBar: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 12,
        paddingTop: Platform.OS === 'ios' ? 8 : 4,
        paddingBottom: 8,
        backgroundColor: '#181818',
        borderBottomWidth: 1,
        borderBottomColor: '#222',
    },
    iconButton: {
        padding: 8,
        marginHorizontal: 2,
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
        left: 16,
        alignItems: 'flex-start',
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
});
