import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import Slider from '@react-native-community/slider';
import React, { useState } from 'react';
import {
    Modal,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View
} from 'react-native';

interface LightingProps {
    visible: boolean;
    onClose: () => void;
}

type LightingEffect = {
    id: string;
    name: string;
    description: string;
    icon: string;
    color: string;
};

export default function Lighting({ visible, onClose }: LightingProps) {
    const [selectedEffects, setSelectedEffects] = useState<string[]>([]);
    const [intensity, setIntensity] = useState(80);
    const [temperature, setTemperature] = useState(50); // 0 = cool (blue), 100 = warm (orange)

    const lightingEffects: LightingEffect[] = [
        {
            id: 'directional-right',
            name: 'Directional soft light from the right',
            description: 'Directional soft light from the right',
            icon: 'wb-incandescent',
            color: '#8B6F47',
        },
        {
            id: 'softbox-left',
            name: 'Softbox Left',
            description: 'Directional soft light from the left',
            icon: 'wb-incandescent',
            color: '#6B5B4A',
        },
        {
            id: 'softbox-right',
            name: 'Softbox Right',
            description: 'Directional soft light from the right',
            icon: 'wb-incandescent',
            color: '#7A6448',
        },
        {
            id: 'spotlight',
            name: 'Spotlight',
            description: 'Focused beam of light',
            icon: 'flash-on',
            color: '#6B6B47',
        },
    ];

    const toggleEffect = (effectId: string) => {
        setSelectedEffects(prev => {
            if (prev.includes(effectId)) {
                return prev.filter(id => id !== effectId);
            } else {
                return [...prev, effectId];
            }
        });
    };

    const getTemperatureColor = () => {
        // Interpolate between blue and orange based on temperature
        const blue = Math.round(255 * (1 - temperature / 100));
        const orange = Math.round(255 * (temperature / 100));
        return `rgb(${100 + orange}, ${150 - blue / 2}, ${blue})`;
    };

    return (
        <Modal
            visible={visible}
            animationType="slide"
            transparent={true}
            onRequestClose={onClose}
        >
            <View style={styles.overlay}>
                <TouchableOpacity
                    style={styles.backdrop}
                    activeOpacity={1}
                    onPress={onClose}
                />

                <View style={styles.modalContainer}>
                    {/* Header */}
                    <View style={styles.header}>
                        <View style={styles.dragHandle} />
                        <View style={styles.headerContent}>
                            <Text style={styles.headerTitle}>Lighting</Text>
                            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
                                <MaterialIcons name="close" size={24} color="#ffffff" />
                            </TouchableOpacity>
                        </View>
                    </View>

                    {/* Content */}
                    <ScrollView
                        style={styles.content}
                        showsVerticalScrollIndicator={false}
                    >
                        {/* Add Lighting Effects Section */}
                        <View style={styles.section}>
                            <View style={styles.sectionHeader}>
                                <MaterialIcons name="auto-fix-high" size={20} color="#31a8ff" />
                                <Text style={styles.sectionTitle}>Add Lighting Effects</Text>
                            </View>
                            <Text style={styles.sectionDescription}>
                                Tap any lighting option to add it to your canvas. Drag the light orbs to position them.
                            </Text>

                            {/* Instructions */}
                            <View style={styles.instructionsContainer}>
                                <View style={styles.instructionItem}>
                                    <View style={[styles.instructionDot, { backgroundColor: '#FFA500' }]} />
                                    <Text style={styles.instructionText}>Tap to add</Text>
                                </View>
                                <View style={styles.instructionItem}>
                                    <View style={[styles.instructionDot, { backgroundColor: '#888888' }]} />
                                    <Text style={styles.instructionText}>Drag to move</Text>
                                </View>
                                <View style={styles.instructionItem}>
                                    <View style={[styles.instructionDot, { backgroundColor: '#FF4444' }]} />
                                    <Text style={styles.instructionText}>Tap X to remove</Text>
                                </View>
                            </View>

                            {/* Lighting Effects Cards */}
                            <View style={styles.effectsContainer}>
                                {lightingEffects.map((effect) => {
                                    const isSelected = selectedEffects.includes(effect.id);
                                    return (
                                        <TouchableOpacity
                                            key={effect.id}
                                            style={[
                                                styles.effectCard,
                                                { backgroundColor: effect.color },
                                                isSelected && styles.effectCardSelected
                                            ]}
                                            onPress={() => toggleEffect(effect.id)}
                                            activeOpacity={0.8}
                                        >
                                            <View style={styles.effectIconContainer}>
                                                <MaterialIcons
                                                    name={effect.icon as any}
                                                    size={32}
                                                    color="#FFA500"
                                                />
                                            </View>
                                            <View style={styles.effectInfo}>
                                                <Text style={styles.effectName}>{effect.name}</Text>
                                                <Text style={styles.effectDescription}>{effect.description}</Text>
                                            </View>
                                            {isSelected && (
                                                <View style={styles.addButton}>
                                                    <MaterialIcons name="add" size={24} color="#ffffff" />
                                                </View>
                                            )}
                                        </TouchableOpacity>
                                    );
                                })}
                            </View>
                        </View>

                        {/* Global Lighting Section */}
                        <View style={styles.section}>
                            <Text style={styles.sectionTitle}>Global Lighting</Text>

                            {/* Intensity Slider */}
                            <View style={styles.sliderContainer}>
                                <View style={styles.sliderHeader}>
                                    <Text style={styles.sliderLabel}>Intensity</Text>
                                    <Text style={styles.sliderValue}>{intensity}%</Text>
                                </View>
                                <Slider
                                    style={styles.slider}
                                    minimumValue={0}
                                    maximumValue={100}
                                    value={intensity}
                                    onValueChange={setIntensity}
                                    minimumTrackTintColor="#ffffff"
                                    maximumTrackTintColor="#30363d"
                                    thumbTintColor="#ffffff"
                                />
                            </View>

                            {/* Temperature Slider */}
                            <View style={styles.sliderContainer}>
                                <View style={styles.sliderHeader}>
                                    <Text style={styles.sliderLabel}>Temperature</Text>
                                    <Text style={styles.sliderValue}>
                                        {temperature < 33 ? 'Cool' : temperature < 66 ? 'Neutral' : 'Warm'}
                                    </Text>
                                </View>
                                <View style={styles.temperatureSliderContainer}>
                                    <Slider
                                        style={styles.slider}
                                        minimumValue={0}
                                        maximumValue={100}
                                        value={temperature}
                                        onValueChange={setTemperature}
                                        minimumTrackTintColor="#4A9FFF"
                                        maximumTrackTintColor="#FF8C42"
                                        thumbTintColor="#ffffff"
                                    />
                                    <View style={styles.temperatureGradient}>
                                        <View style={[styles.temperatureIndicator, {
                                            backgroundColor: getTemperatureColor(),
                                            left: `${temperature}%`
                                        }]} />
                                    </View>
                                </View>
                            </View>

                            {/* Apply Button */}
                            <TouchableOpacity
                                style={styles.applyButton}
                                onPress={() => {
                                    console.log('Apply lighting:', { selectedEffects, intensity, temperature });
                                }}
                            >
                                <Text style={styles.applyButtonText}>Apply Lighting</Text>
                            </TouchableOpacity>
                        </View>
                    </ScrollView>
                </View>
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        justifyContent: 'flex-end',
        backgroundColor: 'rgba(0, 0, 0, 0.7)',
    },
    backdrop: {
        flex: 1,
    },
    modalContainer: {
        height: '70%',
        backgroundColor: '#161b22',
        borderTopLeftRadius: 24,
        borderTopRightRadius: 24,
        overflow: 'hidden',
    },
    header: {
        paddingTop: 12,
        paddingBottom: 16,
        borderBottomWidth: 1,
        borderBottomColor: '#30363d',
    },
    dragHandle: {
        width: 40,
        height: 4,
        backgroundColor: '#30363d',
        borderRadius: 2,
        alignSelf: 'center',
        marginBottom: 12,
    },
    headerContent: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
    },
    headerTitle: {
        fontSize: 20,
        fontWeight: '700',
        color: '#ffffff',
    },
    closeButton: {
        padding: 4,
        borderRadius: 8,
    },
    content: {
        flex: 1,
        paddingHorizontal: 20,
        paddingTop: 20,
    },
    section: {
        marginBottom: 32,
    },
    sectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        marginBottom: 12,
    },
    sectionTitle: {
        fontSize: 16,
        fontWeight: '600',
        color: '#ffffff',
    },
    sectionDescription: {
        fontSize: 13,
        color: '#8b949e',
        lineHeight: 18,
        marginBottom: 16,
    },
    instructionsContainer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 16,
        marginBottom: 20,
    },
    instructionItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    instructionDot: {
        width: 12,
        height: 12,
        borderRadius: 6,
    },
    instructionText: {
        fontSize: 12,
        color: '#8b949e',
    },
    effectsContainer: {
        gap: 12,
    },
    effectCard: {
        flexDirection: 'row',
        borderRadius: 16,
        padding: 16,
        alignItems: 'center',
        borderWidth: 2,
        borderColor: 'transparent',
        position: 'relative',
    },
    effectCardSelected: {
        borderColor: '#31a8ff',
    },
    effectIconContainer: {
        width: 64,
        height: 64,
        borderRadius: 12,
        backgroundColor: 'rgba(0, 0, 0, 0.3)',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 16,
    },
    effectInfo: {
        flex: 1,
    },
    effectName: {
        fontSize: 16,
        fontWeight: '600',
        color: '#ffffff',
        marginBottom: 4,
    },
    effectDescription: {
        fontSize: 13,
        color: '#e6e6e6',
        opacity: 0.8,
    },
    addButton: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: '#31a8ff',
        justifyContent: 'center',
        alignItems: 'center',
        position: 'absolute',
        right: 16,
        top: '50%',
        marginTop: -20,
    },
    sliderContainer: {
        marginBottom: 24,
    },
    sliderHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 12,
    },
    sliderLabel: {
        fontSize: 15,
        fontWeight: '500',
        color: '#ffffff',
    },
    sliderValue: {
        fontSize: 15,
        fontWeight: '600',
        color: '#8b949e',
    },
    slider: {
        width: '100%',
        height: 40,
    },
    temperatureSliderContainer: {
        position: 'relative',
    },
    temperatureGradient: {
        height: 4,
        borderRadius: 2,
        marginTop: -24,
        marginBottom: 20,
        backgroundColor: 'transparent',
    },
    temperatureIndicator: {
        position: 'absolute',
        width: 12,
        height: 12,
        borderRadius: 6,
        top: -4,
        marginLeft: -6,
        borderWidth: 2,
        borderColor: '#ffffff',
    },
    applyButton: {
        backgroundColor: '#0d1117',
        borderRadius: 12,
        paddingVertical: 16,
        alignItems: 'center',
        borderWidth: 1,
        borderColor: '#30363d',
        marginTop: 8,
    },
    applyButtonText: {
        fontSize: 16,
        fontWeight: '600',
        color: '#ffffff',
    },
});
