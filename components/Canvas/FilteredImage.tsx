import React, { useMemo } from 'react';
import { Image, ImageStyle, StyleSheet, View } from 'react-native';
import { ColorAdjustments } from '../../services/ColorProcessingService';

interface FilteredImageProps {
    uri: string;
    width: number;
    height: number;
    adjustments: ColorAdjustments;
    style?: ImageStyle;
    resizeMode?: 'contain' | 'cover' | 'stretch';
}

/**
 * FilteredImage Component
 * Renders an image with visual color adjustments applied using overlay layers
 * This provides real-time preview of color adjustments
 */
export default function FilteredImage({
    uri,
    width,
    height,
    adjustments,
    style,
    resizeMode = 'contain',
}: FilteredImageProps) {

    // Calculate overlay styles based on adjustments
    const overlays = useMemo(() => {
        const layers: any[] = [];

        // Brightness overlay (white/black)
        if (adjustments.brightness !== 0) {
            layers.push({
                backgroundColor: adjustments.brightness > 0 ? '#ffffff' : '#000000',
                opacity: Math.abs(adjustments.brightness) / 100 * 0.3,
            });
        }

        // Exposure overlay (similar to brightness but more intense)
        if (adjustments.exposure !== 0) {
            layers.push({
                backgroundColor: adjustments.exposure > 0 ? '#ffffff' : '#000000',
                opacity: Math.abs(adjustments.exposure) / 100 * 0.4,
            });
        }

        // Contrast overlay (increases opacity at extremes)
        if (adjustments.contrast !== 0) {
            const isIncrease = adjustments.contrast > 0;
            layers.push({
                backgroundColor: isIncrease ? '#808080' : '#ffffff',
                opacity: Math.abs(adjustments.contrast) / 100 * 0.15,
                mixBlendMode: isIncrease ? 'overlay' : 'soft-light',
            });
        }

        // Temperature overlay (warm = red/orange, cool = blue)
        if (adjustments.temperature !== 0) {
            layers.push({
                backgroundColor: adjustments.temperature > 0 ? '#FF8C00' : '#0080FF',
                opacity: Math.abs(adjustments.temperature) / 100 * 0.25,
            });
        }

        // Saturation overlay (colored overlay for desaturation, nothing for increase)
        if (adjustments.saturation < 0) {
            layers.push({
                backgroundColor: '#808080',
                opacity: Math.abs(adjustments.saturation) / 100 * 0.5,
            });
        }

        // Vibrance overlay (subtle color boost)
        if (adjustments.vibrance !== 0) {
            layers.push({
                backgroundColor: adjustments.vibrance > 0 ? '#FF1493' : '#808080',
                opacity: Math.abs(adjustments.vibrance) / 100 * 0.15,
            });
        }

        // Highlights overlay (bright areas)
        if (adjustments.highlights !== 0) {
            layers.push({
                backgroundColor: '#ffffff',
                opacity: adjustments.highlights / 100 * 0.25,
            });
        }

        // Shadows overlay (dark areas)
        if (adjustments.shadows !== 0) {
            layers.push({
                backgroundColor: adjustments.shadows > 0 ? '#ffffff' : '#000000',
                opacity: Math.abs(adjustments.shadows) / 100 * 0.3,
            });
        }

        // Hue shift simulation (rotate through color spectrum)
        if (adjustments.hue !== 0) {
            const hueColor = getHueColor(adjustments.hue);
            layers.push({
                backgroundColor: hueColor,
                opacity: Math.abs(adjustments.hue) / 180 * 0.2,
            });
        }

        return layers;
    }, [adjustments]);

    return (
        <View style={{ width, height, ...style }}>
            {/* Base image */}
            <Image
                source={{ uri }}
                style={{
                    width,
                    height,
                    borderRadius: (style as any)?.borderRadius || 8,
                }}
                resizeMode={resizeMode}
            />

            {/* Color adjustment overlays */}
            {overlays.map((overlayStyle, index) => (
                <View
                    key={index}
                    style={[
                        styles.overlay,
                        {
                            width,
                            height,
                            borderRadius: (style as any)?.borderRadius || 8,
                        },
                        overlayStyle,
                    ]}
                    pointerEvents="none"
                />
            ))}
        </View>
    );
}

/**
 * Get color for hue rotation simulation
 */
function getHueColor(hue: number): string {
    // Map hue value (-180 to 180) to color spectrum
    const normalizedHue = ((hue + 180) % 360 + 360) % 360;

    if (normalizedHue < 60) return '#FF0000'; // Red
    if (normalizedHue < 120) return '#FFFF00'; // Yellow
    if (normalizedHue < 180) return '#00FF00'; // Green
    if (normalizedHue < 240) return '#00FFFF'; // Cyan
    if (normalizedHue < 300) return '#0000FF'; // Blue
    return '#FF00FF'; // Magenta
}

const styles = StyleSheet.create({
    overlay: {
        position: 'absolute',
        top: 0,
        left: 0,
    },
});
