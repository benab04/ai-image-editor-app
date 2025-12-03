import React, { useEffect, useRef, useState } from 'react';
import { Animated, Dimensions, StyleSheet, Text, View } from 'react-native';

const { width, height } = Dimensions.get('window');
const PARTICLE_COUNT = 20;

interface Particle {
    x: Animated.Value;
    y: Animated.Value;
    scale: Animated.Value;
    opacity: Animated.Value;
}

const LOADING_MESSAGES = [
    "Doing magic ✨",
    "Processing pixels 🎨",
    "Crafting perfection 🖌️",
    "Enhancing details 🔍",
    "Working wonders 💫",
    "Almost there 🚀",
    "Creating magic 🎪",
    "Sprinkling stardust ⭐",
    "Brewing creativity ☕",
    "Painting dreams 🌈",
    "Polishing pixels 💎",
    "Weaving wonders 🧵",
];

export default function LoadingScreen() {
    const particles = useRef<Particle[]>([]);
    const [currentMessage, setCurrentMessage] = useState(LOADING_MESSAGES[0]);
    const textOpacity = useRef(new Animated.Value(0)).current;
    const pulseAnim = useRef(new Animated.Value(1)).current;

    useEffect(() => {
        // Initialize particles
        particles.current = Array.from({ length: PARTICLE_COUNT }, () => ({
            x: new Animated.Value(Math.random() * width),
            y: new Animated.Value(Math.random() * height),
            scale: new Animated.Value(0.5 + Math.random() * 0.5),
            opacity: new Animated.Value(0.3 + Math.random() * 0.7),
        }));

        // Animate particles
        particles.current.forEach((particle, index) => {
            const animateParticle = () => {
                Animated.parallel([
                    Animated.timing(particle.x, {
                        toValue: Math.random() * width,
                        duration: 3000 + Math.random() * 2000,
                        useNativeDriver: true,
                    }),
                    Animated.timing(particle.y, {
                        toValue: Math.random() * height,
                        duration: 3000 + Math.random() * 2000,
                        useNativeDriver: true,
                    }),
                    Animated.sequence([
                        Animated.timing(particle.opacity, {
                            toValue: 0.2,
                            duration: 1500,
                            useNativeDriver: true,
                        }),
                        Animated.timing(particle.opacity, {
                            toValue: 1,
                            duration: 1500,
                            useNativeDriver: true,
                        }),
                    ]),
                ]).start(() => animateParticle());
            };

            setTimeout(() => animateParticle(), index * 100);
        });

        // Animate center pulse
        Animated.loop(
            Animated.sequence([
                Animated.timing(pulseAnim, {
                    toValue: 1.2,
                    duration: 1000,
                    useNativeDriver: true,
                }),
                Animated.timing(pulseAnim, {
                    toValue: 1,
                    duration: 1000,
                    useNativeDriver: true,
                }),
            ])
        ).start();

        // Rotate loading messages
        const messageInterval = setInterval(() => {
            // Fade out
            Animated.timing(textOpacity, {
                toValue: 0,
                duration: 300,
                useNativeDriver: true,
            }).start(() => {
                // Change message
                setCurrentMessage(
                    LOADING_MESSAGES[Math.floor(Math.random() * LOADING_MESSAGES.length)]
                );
                // Fade in
                Animated.timing(textOpacity, {
                    toValue: 1,
                    duration: 300,
                    useNativeDriver: true,
                }).start();
            });
        }, 2500);

        // Initial fade in
        Animated.timing(textOpacity, {
            toValue: 1,
            duration: 300,
            useNativeDriver: true,
        }).start();

        return () => clearInterval(messageInterval);
    }, [pulseAnim, textOpacity]);

    return (
        <View style={styles.container}>
            {particles.current.map((particle, index) => (
                <Animated.View
                    key={index}
                    style={[
                        styles.particle,
                        {
                            transform: [
                                { translateX: particle.x },
                                { translateY: particle.y },
                                { scale: particle.scale },
                            ],
                            opacity: particle.opacity,
                        },
                    ]}
                />
            ))}
            <View style={styles.centerPulse}>
                <Animated.View
                    style={[
                        styles.pulseRing,
                        {
                            transform: [{ scale: pulseAnim }],
                        }
                    ]}
                />
            </View>
            <Animated.View style={[styles.textContainer, { opacity: textOpacity }]}>
                <Text style={styles.loadingText}>{currentMessage}</Text>
            </Animated.View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: '#000000',
        justifyContent: 'center',
        alignItems: 'center',
        zIndex: 9999,
    },
    particle: {
        position: 'absolute',
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: '#31a8ff',
    },
    centerPulse: {
        width: 100,
        height: 100,
        justifyContent: 'center',
        alignItems: 'center',
    },
    pulseRing: {
        width: 60,
        height: 60,
        borderRadius: 30,
        borderWidth: 3,
        borderColor: '#31a8ff',
    },
    textContainer: {
        position: 'absolute',
        bottom: height * 0.3,
        paddingHorizontal: 40,
        paddingVertical: 16,
        backgroundColor: 'rgba(26, 26, 26, 0.8)',
        borderRadius: 20,
        borderWidth: 1,
        borderColor: 'rgba(49, 168, 255, 0.3)',
    },
    loadingText: {
        color: '#31a8ff',
        fontSize: 18,
        fontWeight: '600',
        textAlign: 'center',
    },
});
