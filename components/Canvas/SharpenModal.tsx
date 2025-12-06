import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import Slider from '@react-native-community/slider';
import React, { useEffect, useRef, useState } from 'react';
import {
    Dimensions,
    Image,
    Modal,
    Platform,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import ViewShot from 'react-native-view-shot';

// Only import Skia on native platforms
let Canvas: any, SkiaImage: any, RuntimeShader: any, useImage: any;
if (Platform.OS !== 'web') {
    try {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const skia = require('@shopify/react-native-skia');
        Canvas = skia.Canvas;
        SkiaImage = skia.Image;
        RuntimeShader = skia.RuntimeShader;
        useImage = skia.useImage;
    } catch {
        // Skia not available
    }
}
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
    const [sharpenedImageUri, setSharpenedImageUri] = useState<string | null>(null);
    
    // Always call hooks (React requirement), but only use on native
    // Use a no-op function if hooks don't exist
    const safeUseImage = useImage || (() => null);
    const skiaImage = Platform.OS !== 'web' ? safeUseImage(imageUri) : null;
    const viewShotRef = useRef<any>(null);

    // Apply sharpen on web using Canvas API
    const applySharpenWeb = async (imageUri: string, amount: number): Promise<string> => {
        if (Platform.OS !== 'web' || typeof window === 'undefined') {
            return imageUri;
        }

        return new Promise((resolve, reject) => {
            const img = new (window as any).Image();
            img.crossOrigin = 'anonymous';
            
            img.onload = () => {
                try {
                    const canvas = (document as any).createElement('canvas');
                    canvas.width = img.width;
                    canvas.height = img.height;
                    const ctx = canvas.getContext('2d');
                    
                    if (!ctx) {
                        reject(new Error('Could not get canvas context'));
                        return;
                    }
                    
                    ctx.drawImage(img, 0, 0);
                    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                    const data = imageData.data;
                    
                    // Unsharp mask algorithm
                    const stride = 2; // Blur radius
                    const width = canvas.width;
                    const height = canvas.height;
                    
                    // Create a copy for blur calculation
                    const blurred = new Uint8ClampedArray(data);
                    
                    // Apply simple box blur
                    for (let y = stride; y < height - stride; y++) {
                        for (let x = stride; x < width - stride; x++) {
                            let r = 0, g = 0, b = 0, count = 0;
                            
                            for (let dy = -stride; dy <= stride; dy++) {
                                for (let dx = -stride; dx <= stride; dx++) {
                                    const idx = ((y + dy) * width + (x + dx)) * 4;
                                    r += data[idx];
                                    g += data[idx + 1];
                                    b += data[idx + 2];
                                    count++;
                                }
                            }
                            
                            const idx = (y * width + x) * 4;
                            blurred[idx] = Math.round(r / count);
                            blurred[idx + 1] = Math.round(g / count);
                            blurred[idx + 2] = Math.round(b / count);
                        }
                    }
                    
                    // Apply unsharp mask: original + (original - blurred) * amount
                    for (let i = 0; i < data.length; i += 4) {
                        const r = data[i];
                        const g = data[i + 1];
                        const b = data[i + 2];
                        
                        const blurR = blurred[i];
                        const blurG = blurred[i + 1];
                        const blurB = blurred[i + 2];
                        
                        const newR = Math.max(0, Math.min(255, r + (r - blurR) * amount));
                        const newG = Math.max(0, Math.min(255, g + (g - blurG) * amount));
                        const newB = Math.max(0, Math.min(255, b + (b - blurB) * amount));
                        
                        data[i] = newR;
                        data[i + 1] = newG;
                        data[i + 2] = newB;
                    }
                    
                    ctx.putImageData(imageData, 0, 0);
                    const dataUri = canvas.toDataURL('image/png');
                    resolve(dataUri);
                } catch (error) {
                    reject(error);
                }
            };
            
            img.onerror = () => reject(new Error('Failed to load image'));
            img.src = imageUri;
        });
    };

    // Update sharpened image when amount changes (web only)
    useEffect(() => {
        if (Platform.OS === 'web' && visible && imageUri) {
            let cancelled = false;
            
            const processSharpen = async () => {
                try {
                    const uri = await applySharpenWeb(imageUri, amount);
                    if (!cancelled) {
                        setSharpenedImageUri(uri);
                    }
                } catch (error) {
                    if (!cancelled) {
                        console.error('❌ Error applying sharpen on web:', error);
                        setSharpenedImageUri(imageUri);
                    }
                }
            };
            
            processSharpen();
            
            return () => {
                cancelled = true;
            };
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [amount, imageUri, visible]);

    const handleApply = async () => {
        setIsApplying(true);

        try {
            if (Platform.OS === 'web') {
                // On web, use the pre-computed sharpened image
                if (sharpenedImageUri) {
                    console.log('✨ Sharpen applied (web), sending sharpened image to canvas');
                    onApply(sharpenedImageUri);
                } else {
                    // Fallback: apply sharpen now
                    const sharpened = await applySharpenWeb(imageUri, amount);
                    onApply(sharpened);
                }
            } else {
                // On native, use ViewShot
                if (!viewShotRef.current) {
                    console.warn('⚠️ ViewShot ref not available');
                    return;
                }

                // Capture the view as an image using ViewShot
                const capturedUri = await viewShotRef.current.capture?.();

                if (capturedUri) {
                    // Convert to base64 if needed
                    const dataUri = capturedUri.startsWith('data:')
                        ? capturedUri
                        : `data:image/png;base64,${capturedUri}`;

                    console.log('✨ Sharpen applied (native), sending sharpened image to canvas');
                    onApply(dataUri);
                }
            }
            onClose();
        } catch (error) {
            console.error('❌ Error capturing sharpen:', error);
        } finally {
            setIsApplying(false);
        }
    };

    const imageWidth = screenWidth - 32;
    const imageHeight = 400;

    const sharpenShader = Platform.OS !== 'web' 
        ? SharpenService.getSharpenShader(imageWidth, imageHeight, amount)
        : null;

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
                    {Platform.OS === 'web' ? (
                        // Web: Use React Native Image with sharpened URI
                        <Image
                            source={{ uri: sharpenedImageUri || imageUri }}
                            style={{ width: imageWidth, height: imageHeight, resizeMode: 'contain' }}
                        />
                    ) : (
                        // Native: Use Skia
                        skiaImage && sharpenShader && Canvas && SkiaImage && RuntimeShader ? (
                            <ViewShot
                                ref={viewShotRef}
                                options={{ format: 'png', quality: 1.0 }}
                                style={{ width: imageWidth, height: imageHeight }}
                            >
                                <Canvas style={styles.canvas}>
                                    <SkiaImage
                                        image={skiaImage}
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
                                    </SkiaImage>
                                </Canvas>
                            </ViewShot>
                        ) : (
                            <View style={styles.loadingContainer}>
                                <Text style={styles.loadingText}>Loading...</Text>
                            </View>
                        )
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
