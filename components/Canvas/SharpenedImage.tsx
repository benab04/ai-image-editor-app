import { Canvas, RuntimeShader, Image as SkiaImage, useImage } from '@shopify/react-native-skia';
import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import { SharpenService } from '../../services/SharpenService';

interface SharpenedImageProps {
    imageUri: string;
    width: number;
    height: number;
    amount: number;
}

export default function SharpenedImage({ imageUri, width, height, amount }: SharpenedImageProps) {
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
