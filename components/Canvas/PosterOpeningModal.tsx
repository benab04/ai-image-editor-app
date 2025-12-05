import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React, { useEffect, useMemo, useState } from 'react';
import { Image, Keyboard, Modal, PanResponder, Platform, StyleSheet, Text, TextInput, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useCanvas } from '../../contexts/CanvasContext';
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
    onAddReferenceImage: (uri: string) => void;
    referenceImage: string | null;
    canvasUri: string;
    loading?: boolean;
}) {
    const [prompt, setPrompt] = useState('');
    const [inputFocused, setInputFocused] = useState(false);
    const [showComparisonSlider, setShowComparisonSlider] = useState(false);
    const [sliderPosition, setSliderPosition] = useState(0.5);
    const { dimensions } = useCanvas();
    const { width: screenWidth, height: screenHeight } = useWindowDimensions();
    const [imageSize, setImageSize] = useState<{ width: number; height: number } | null>(null);
    const [canvasDimensions, setCanvasDimensions] = useState({ width: 0, height: 0 });

    // Calculate canvas display dimensions based on selected size
    useEffect(() => {
        if (dimensions && canvasUri) {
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
    }, [dimensions, canvasUri, screenWidth, screenHeight]);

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

    // When user presses send, use referenceImage if present, else canvasUri
    const handleSend = () => {
        if (!prompt.trim()) return;
        const mainImage = referenceImage || canvasUri;
        onSend(prompt.trim(), mainImage);
        setPrompt('');
        Keyboard.dismiss();
    };


    return (
        <Modal visible={visible} animationType="slide" transparent={true} onRequestClose={onClose}>
            <SafeAreaView style={styles.modalContainer} edges={['top']}>
                <View style={styles.topBar}>
                    <View style={[styles.topBarActions, { flexDirection: 'row' }]}>
                        <TouchableOpacity style={styles.iconButton} disabled>
                            <MaterialIcons name="undo" size={22} color="#444" />
                        </TouchableOpacity>
                        <TouchableOpacity style={styles.iconButton} disabled>
                            <MaterialIcons name="redo" size={22} color="#444" />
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
                        <TouchableOpacity style={styles.iconButton}>
                            <MaterialIcons name="share" size={22} color="#fff" />
                        </TouchableOpacity>
                    </View>
                    <TouchableOpacity onPress={onClose} style={[styles.iconButton, { marginLeft: 'auto' }]}>
                        <MaterialIcons name="arrow-back" size={22} color="#fff" />
                    </TouchableOpacity>
                </View>

                {/* White Canvas Area (use canvasUri with correct dimensions) */}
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
                        // Normal mode - show white canvas
                        <Image
                            source={{ uri: canvasUri }}
                            style={[styles.canvas, getCanvasStyle(), { backgroundColor: '#fff' }]}
                            resizeMode="contain"
                        />
                    )}
                </View>

                {/* Bottom Bar Input (only plus, mic, and input) */}
                <View style={styles.inputBar}>
                    <TouchableOpacity style={styles.plusButton} onPress={() => {
                        onAddReferenceImage && onAddReferenceImage('');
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
                    <TouchableOpacity style={styles.micButton}>
                        <MaterialIcons name="mic" size={22} color="#fff" />
                    </TouchableOpacity>
                </View>
            </SafeAreaView>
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
});
