import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import Slider from '@react-native-community/slider';
import { Canvas, Image, RuntimeShader, useImage } from '@shopify/react-native-skia';
import React, { useRef, useState } from 'react';
import {
    Dimensions,
    Modal,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import ViewShot from 'react-native-view-shot';
import { SharpenService } from '../../services/SharpenService';

const { width: screenWidth } = Dimensions.get('window');

interface SharpenModalProps {
    visible: boolean;
    onClose: () => void;
    imageUri: string;
    onApply: (imageUri: string) => void;
}

export default function SharpenModal({
    visible,
    onClose,
    imageUri,
    onApply,
}: SharpenModalProps) {
    const [amount, setAmount] = useState(1.0);
    const [isApplying, setIsApplying] = useState(false);
    const image = useImage(imageUri);
    const viewShotRef = useRef<any>(null);

    const handleApply = async () => {
        if (!viewShotRef.current) {
            console.warn('⚠️ ViewShot ref not available');
            return;
        }

        setIsApplying(true);

        try {
            // Capture the view as an image using ViewShot
            const capturedUri = await viewShotRef.current.capture?.();

            if (capturedUri) {
                // Convert to base64 if needed
                const dataUri = capturedUri.startsWith('data:')
                    ? capturedUri
                    : `data:image/png;base64,${capturedUri}`;

                onApply(dataUri);
                onClose();
            }
        } catch (error) {
            console.error('❌ Error capturing sharpen:', error);
        } finally {
            setIsApplying(false);
        }
    };

    const imageWidth = screenWidth - 32;
    const imageHeight = 400;

    const sharpenShader = SharpenService.getSharpenShader(
        imageWidth,
        imageHeight,
        amount
    );

    return (
        <Modal
            visible={visible}
            transparent
            animationType="slide"
            onRequestClose={onClose}
        >
            <View style={styles.modalContainer}>
                {/* Header */}
                <View style={styles.header}>
                    <TouchableOpacity
                        onPress={onClose}
                        disabled={isApplying}
                        style={styles.closeButton}
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                        activeOpacity={0.6}
                    >
                        <MaterialIcons name="close" size={28} color="#ffffff" />
                    </TouchableOpacity>
                    <Text style={styles.title}>Sharpen</Text>
                    <TouchableOpacity
                        onPress={handleApply}
                        disabled={isApplying}
                        style={styles.applyButton}
                        activeOpacity={0.6}
                    >
                        <Text style={[styles.applyText, isApplying && styles.disabledText]}>
                            {isApplying ? 'Applying...' : 'Apply'}
                        </Text>
                    </TouchableOpacity>
                </View>

                {/* Preview */}
                <View style={styles.previewContainer}>
                    {image && sharpenShader ? (
                        <ViewShot
                            ref={viewShotRef}
                            options={{ format: 'png', quality: 1.0 }}
                            style={{ width: imageWidth, height: imageHeight }}
                        >
                            <Canvas style={styles.canvas}>
                                <Image
                                    image={image}
                                    x={0}
                                    y={0}
                                    width={imageWidth}
                                    height={imageHeight}
                                    fit="contain"
                                >
                                    <RuntimeShader
                                        source={sharpenShader.effect}
                                        uniforms={sharpenShader.uniforms}
                                    />
                                </Image>
                            </Canvas>
                        </ViewShot>
                    ) : (
                        <View style={styles.loadingContainer}>
                            <Text style={styles.loadingText}>Loading...</Text>
                        </View>
                    )}
                </View>

                {/* Slider */}
                <View style={styles.sliderContainer}>
                    <Text style={styles.label}>Amount: {amount.toFixed(1)}</Text>
                    <Slider
                        style={styles.slider}
                        minimumValue={0}
                        maximumValue={3}
                        value={amount}
                        onValueChange={setAmount}
                        minimumTrackTintColor="#31a8ff"
                        maximumTrackTintColor="#555"
                        thumbTintColor="#31a8ff"
                        disabled={isApplying}
                    />
                    <View style={styles.labelsRow}>
                        <Text style={styles.sliderLabel}>0</Text>
                        <Text style={styles.sliderLabel}>3</Text>
                    </View>
                </View>
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    modalContainer: {
        flex: 1,
        backgroundColor: '#000000',
        paddingTop: 50,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingVertical: 12,
    },
    closeButton: {
        padding: 8,
        width: 60,
        alignItems: 'flex-start',
    },
    title: {
        color: '#ffffff',
        fontSize: 18,
        fontWeight: '600',
    },
    applyButton: {
        padding: 4,
        width: 60,
        alignItems: 'flex-end',
    },
    applyText: {
        color: '#31a8ff',
        fontSize: 16,
        fontWeight: '600',
    },
    disabledText: {
        color: '#555555',
    },
    previewContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 16,
    },
    canvas: {
        width: screenWidth - 32,
        height: 400,
    },
    loadingContainer: {
        width: screenWidth - 32,
        height: 400,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: '#1a1a1a',
    },
    loadingText: {
        color: '#ffffff',
        fontSize: 16,
    },
    sliderContainer: {
        paddingHorizontal: 24,
        paddingVertical: 24,
        backgroundColor: '#1a1a1a',
    },
    label: {
        color: '#ffffff',
        fontSize: 16,
        marginBottom: 12,
        textAlign: 'center',
    },
    slider: {
        width: '100%',
        height: 40,
    },
    labelsRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginTop: 4,
    },
    sliderLabel: {
        color: '#999',
        fontSize: 12,
    },
});
