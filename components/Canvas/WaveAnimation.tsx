import React, { useEffect, useRef } from 'react';
import { Animated, Dimensions, StyleSheet, View } from 'react-native';

interface WaveAnimationProps {
    x: number;
    y: number;
    color: string;
    visible: boolean;
    canvasWidth?: number;
    canvasHeight?: number;
}

export default function WaveAnimation({ x, y, color, visible, canvasWidth, canvasHeight }: WaveAnimationProps) {
    const wave1Scale = useRef(new Animated.Value(0)).current;
    const wave2Scale = useRef(new Animated.Value(0)).current;
    const wave3Scale = useRef(new Animated.Value(0)).current;
    const wave1Opacity = useRef(new Animated.Value(0.7)).current;
    const wave2Opacity = useRef(new Animated.Value(0.7)).current;
    const wave3Opacity = useRef(new Animated.Value(0.7)).current;

    useEffect(() => {
        if (visible) {
            // Reset animations
            wave1Scale.setValue(0);
            wave2Scale.setValue(0);
            wave3Scale.setValue(0);
            wave1Opacity.setValue(0.7);
            wave2Opacity.setValue(0.7);
            wave3Opacity.setValue(0.7);

            // Create staggered wave animations
            const wave1Anim = Animated.parallel([
                Animated.timing(wave1Scale, {
                    toValue: 1,
                    duration: 1500,
                    useNativeDriver: true,
                }),
                Animated.timing(wave1Opacity, {
                    toValue: 0,
                    duration: 1500,
                    useNativeDriver: true,
                }),
            ]);

            const wave2Anim = Animated.parallel([
                Animated.timing(wave2Scale, {
                    toValue: 1,
                    duration: 1500,
                    useNativeDriver: true,
                }),
                Animated.timing(wave2Opacity, {
                    toValue: 0,
                    duration: 1500,
                    useNativeDriver: true,
                }),
            ]);

            const wave3Anim = Animated.parallel([
                Animated.timing(wave3Scale, {
                    toValue: 1,
                    duration: 1500,
                    useNativeDriver: true,
                }),
                Animated.timing(wave3Opacity, {
                    toValue: 0,
                    duration: 1500,
                    useNativeDriver: true,
                }),
            ]);

            // Start waves with stagger delay
            const sequence = Animated.loop(
                Animated.stagger(500, [wave1Anim, wave2Anim, wave3Anim])
            );

            sequence.start();

            return () => {
                sequence.stop();
            };
        }
    }, [visible, wave1Scale, wave2Scale, wave3Scale, wave1Opacity, wave2Opacity, wave3Opacity]);

    if (!visible) return null;

    // Calculate wave size as half of min(canvasWidth, canvasHeight)
    const screenWidth = canvasWidth || Dimensions.get('window').width;
    const screenHeight = canvasHeight || Dimensions.get('window').height;
    const waveSize = Math.min(screenWidth, screenHeight) / 2;

    console.log('🌊 Wave rendering:', { x, y, color, waveSize, visible });

    return (
        <View
            style={[
                styles.container,
                {
                    left: x - waveSize / 2,
                    top: y - waveSize / 2,
                },
            ]}
            pointerEvents="none"
        >
            {/* Wave 1 */}
            <Animated.View
                style={[
                    styles.wave,
                    {
                        width: waveSize,
                        height: waveSize,
                        borderRadius: waveSize / 2,
                        borderColor: color,
                        transform: [{ scale: wave1Scale }],
                        opacity: wave1Opacity,
                    },
                ]}
            />

            {/* Wave 2 */}
            <Animated.View
                style={[
                    styles.wave,
                    {
                        width: waveSize,
                        height: waveSize,
                        borderRadius: waveSize / 2,
                        borderColor: color,
                        transform: [{ scale: wave2Scale }],
                        opacity: wave2Opacity,
                    },
                ]}
            />

            {/* Wave 3 */}
            <Animated.View
                style={[
                    styles.wave,
                    {
                        width: waveSize,
                        height: waveSize,
                        borderRadius: waveSize / 2,
                        borderColor: color,
                        transform: [{ scale: wave3Scale }],
                        opacity: wave3Opacity,
                    },
                ]}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        position: 'absolute',
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 10000,
        pointerEvents: 'none',
    },
    wave: {
        position: 'absolute',
        borderWidth: 4,
        backgroundColor: 'transparent',
    },
});
