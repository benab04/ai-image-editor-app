import React, { useMemo } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import { SharpenService } from '../../services/SharpenService';

// Only import Skia on native platforms (it doesn't work on web)
let Canvas: any, RuntimeShader: any, SkiaImage: any, useImage: any;
if (Platform.OS !== 'web') {
    try {
        const skia = require('@shopify/react-native-skia');
        Canvas = skia.Canvas;
        RuntimeShader = skia.RuntimeShader;
        SkiaImage = skia.Image;
        useImage = skia.useImage;
    } catch (e) {
        console.warn('Skia not available:', e);
    }
}

interface SharpenedImageProps {
    imageUri: string;
    width: number;
    height: number;
    amount: number;
}

export default function SharpenedImage({ imageUri, width, height, amount }: SharpenedImageProps) {
    // On web, return a placeholder since Skia doesn't work
    if (Platform.OS === 'web') {
        return (
            <View style={[styles.container, { width, height, justifyContent: 'center', alignItems: 'center' }]}>
                <Text style={{ color: '#fff', fontSize: 12 }}>Sharpen not available on web</Text>
            </View>
        );
    }

    // Check if Skia is available
    if (!useImage || !Canvas || !RuntimeShader || !SkiaImage) {
        return null;
    }

    const image = useImage(imageUri);

    const sharpenShader = useMemo(() => {
        console.log('🎨 Creating shader for amount:', amount);
        return SharpenService.getSharpenShader(width, height, amount);
    }, [width, height, amount]);

    if (!image) {
        console.log('⚠️ Sharpen: Image not loaded');
        return null;
    }

    if (!sharpenShader || !sharpenShader.effect) {
        console.log('⚠️ Sharpen: Shader not ready');
        return null;
    }

    console.log('✨ Rendering sharpen with amount:', amount, 'uniforms:', sharpenShader.uniforms);

    return (
        <View style={[styles.container, { width, height }]}>
            <Canvas style={{ width, height }}>
                <SkiaImage
                    image={image}
                    x={0}
                    y={0}
                    width={width}
                    height={height}
                    fit="contain"
                >
                    <RuntimeShader
                        source={sharpenShader.effect}
                        uniforms={sharpenShader.uniforms}
                    />
                </SkiaImage>
            </Canvas>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        position: 'absolute',
        top: 0,
        left: 0,
    },
});
