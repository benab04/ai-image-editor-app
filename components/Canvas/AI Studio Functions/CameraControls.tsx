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

interface CameraControlsProps {
    visible: boolean;
    onClose: () => void;
}

export default function CameraControls({ visible, onClose }: CameraControlsProps) {
    // Camera Position (joystick coordinates)
    const [cameraX, setCameraX] = useState(0);
    const [cameraY, setCameraY] = useState(0);

    // Camera settings
    const [focalLength, setFocalLength] = useState(50); // 16mm to 200mm
    const [aperture, setAperture] = useState(2.8); // f/1.4 to f/22
    const [iso, setIso] = useState(400); // 100 to 6400
    const [shutterSpeed, setShutterSpeed] = useState(125); // 1/30 to 1/8000
    const [cameraHeight, setCameraHeight] = useState(50); // percentage
    const [cameraDistance, setCameraDistance] = useState(50); // percentage

    const quickPresets = [
        { id: 'portrait', label: 'Portrait' },
        { id: 'landscape', label: 'Landscape' },
        { id: 'macro', label: 'Macro' },
        { id: 'wide', label: 'Wide Angle' },
    ];

    const applyPreset = (presetId: string) => {
        switch (presetId) {
            case 'portrait':
                setFocalLength(85);
                setAperture(1.8);
                setCameraHeight(50);
                setCameraDistance(40);
                break;
            case 'landscape':
                setFocalLength(24);
                setAperture(8);
                setCameraHeight(50);
                setCameraDistance(70);
                break;
            case 'macro':
                setFocalLength(100);
                setAperture(2.8);
                setCameraHeight(30);
                setCameraDistance(20);
                break;
            case 'wide':
                setFocalLength(16);
                setAperture(11);
                setCameraHeight(50);
                setCameraDistance(60);
                break;
        }
    };

    const formatShutterSpeed = (value: number) => {
        if (value >= 1000) {
            return `1/${Math.round(value)}`;
        }
        return `1/${Math.round(value)}`;
    };

    const formatAperture = (value: number) => {
        return `f/${value.toFixed(1)}`;
    };

    const formatFocalLength = (value: number) => {
        return `${Math.round(value)}mm`;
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
                            <Text style={styles.headerTitle}>Camera Controls</Text>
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
                        {/* Camera Position Joystick */}
                        <View style={styles.controlCard}>
                            <View style={styles.controlHeader}>
                                <View style={styles.controlIconLabel}>
                                    <MaterialIcons name="camera" size={20} color="#31a8ff" />
                                    <Text style={styles.controlLabel}>Camera Position</Text>
                                </View>
                                <Text style={styles.controlValue}>{cameraX}°</Text>
                            </View>

                            <View style={styles.joystickContainer}>
                                {/* Joystick Circle */}
                                <View style={styles.joystickCircle}>
                                    {/* Angle markers */}
                                    <Text style={[styles.angleMarker, styles.angleTop]}>0°</Text>
                                    <Text style={[styles.angleMarker, styles.angleRight]}>90°</Text>
                                    <Text style={[styles.angleMarker, styles.angleBottom]}>180°</Text>
                                    <Text style={[styles.angleMarker, styles.angleLeft]}>270°</Text>

                                    {/* Camera Icon (movable) */}
                                    <View style={styles.joystickCameraButton}>
                                        <MaterialIcons name="camera-alt" size={20} color="#ffffff" />
                                    </View>

                                    {/* Center Position Icon */}
                                    <View style={styles.joystickCenterButton}>
                                        <MaterialIcons name="terrain" size={24} color="#31a8ff" />
                                    </View>
                                </View>

                                {/* Rotation Slider */}
                                <Slider
                                    style={styles.rotationSlider}
                                    minimumValue={0}
                                    maximumValue={360}
                                    value={cameraX}
                                    onValueChange={setCameraX}
                                    minimumTrackTintColor="#31a8ff"
                                    maximumTrackTintColor="#30363d"
                                    thumbTintColor="#31a8ff"
                                />
                            </View>
                        </View>

                        {/* Focal Length */}
                        <View style={styles.controlCard}>
                            <View style={styles.controlHeader}>
                                <View style={styles.controlIconLabel}>
                                    <MaterialIcons name="camera-enhance" size={20} color="#31a8ff" />
                                    <Text style={styles.controlLabel}>Focal Length</Text>
                                </View>
                                <Text style={styles.controlValue}>{formatFocalLength(focalLength)}</Text>
                            </View>
                            <Slider
                                style={styles.slider}
                                minimumValue={16}
                                maximumValue={200}
                                value={focalLength}
                                onValueChange={setFocalLength}
                                minimumTrackTintColor="#31a8ff"
                                maximumTrackTintColor="#30363d"
                                thumbTintColor="#31a8ff"
                            />
                            <View style={styles.sliderLabels}>
                                <Text style={styles.sliderLabelText}>Wide (16mm)</Text>
                                <Text style={styles.sliderLabelText}>Telephoto (200mm)</Text>
                            </View>
                        </View>

                        {/* Aperture */}
                        <View style={styles.controlCard}>
                            <View style={styles.controlHeader}>
                                <View style={styles.controlIconLabel}>
                                    <MaterialIcons name="brightness-6" size={20} color="#31a8ff" />
                                    <Text style={styles.controlLabel}>Aperture</Text>
                                </View>
                                <Text style={styles.controlValue}>{formatAperture(aperture)}</Text>
                            </View>
                            <Slider
                                style={styles.slider}
                                minimumValue={1.4}
                                maximumValue={22}
                                value={aperture}
                                onValueChange={setAperture}
                                minimumTrackTintColor="#31a8ff"
                                maximumTrackTintColor="#30363d"
                                thumbTintColor="#31a8ff"
                            />
                            <View style={styles.sliderLabels}>
                                <Text style={styles.sliderLabelText}>Wide (f/1.4)</Text>
                                <Text style={styles.sliderLabelText}>Narrow (f/22)</Text>
                            </View>
                        </View>

                        {/* ISO */}
                        <View style={styles.controlCard}>
                            <View style={styles.controlHeader}>
                                <View style={styles.controlIconLabel}>
                                    <MaterialIcons name="wb-sunny" size={20} color="#31a8ff" />
                                    <Text style={styles.controlLabel}>ISO</Text>
                                </View>
                                <Text style={styles.controlValue}>{Math.round(iso)}</Text>
                            </View>
                            <Slider
                                style={styles.slider}
                                minimumValue={100}
                                maximumValue={6400}
                                value={iso}
                                onValueChange={setIso}
                                minimumTrackTintColor="#31a8ff"
                                maximumTrackTintColor="#30363d"
                                thumbTintColor="#31a8ff"
                            />
                            <View style={styles.sliderLabels}>
                                <Text style={styles.sliderLabelText}>Low (100)</Text>
                                <Text style={styles.sliderLabelText}>High (6400)</Text>
                            </View>
                        </View>

                        {/* Shutter Speed */}
                        <View style={styles.controlCard}>
                            <View style={styles.controlHeader}>
                                <View style={styles.controlIconLabel}>
                                    <MaterialIcons name="shutter-speed" size={20} color="#31a8ff" />
                                    <Text style={styles.controlLabel}>Shutter Speed</Text>
                                </View>
                                <Text style={styles.controlValue}>{formatShutterSpeed(shutterSpeed)}</Text>
                            </View>
                            <Slider
                                style={styles.slider}
                                minimumValue={30}
                                maximumValue={8000}
                                value={shutterSpeed}
                                onValueChange={setShutterSpeed}
                                minimumTrackTintColor="#31a8ff"
                                maximumTrackTintColor="#30363d"
                                thumbTintColor="#31a8ff"
                            />
                            <View style={styles.sliderLabels}>
                                <Text style={styles.sliderLabelText}>Slow (1/30)</Text>
                                <Text style={styles.sliderLabelText}>Fast (1/8000)</Text>
                            </View>
                        </View>

                        {/* Camera Height */}
                        <View style={styles.controlCard}>
                            <View style={styles.controlHeader}>
                                <View style={styles.controlIconLabel}>
                                    <MaterialIcons name="height" size={20} color="#31a8ff" />
                                    <Text style={styles.controlLabel}>Camera Height</Text>
                                </View>
                                <Text style={styles.controlValue}>{Math.round(cameraHeight)}%</Text>
                            </View>
                            <Slider
                                style={styles.slider}
                                minimumValue={0}
                                maximumValue={100}
                                value={cameraHeight}
                                onValueChange={setCameraHeight}
                                minimumTrackTintColor="#31a8ff"
                                maximumTrackTintColor="#30363d"
                                thumbTintColor="#31a8ff"
                            />
                            <View style={styles.sliderLabels}>
                                <Text style={styles.sliderLabelText}>Low Angle</Text>
                                <Text style={styles.sliderLabelText}>High Angle</Text>
                            </View>
                        </View>

                        {/* Camera Distance */}
                        <View style={styles.controlCard}>
                            <View style={styles.controlHeader}>
                                <View style={styles.controlIconLabel}>
                                    <MaterialIcons name="straighten" size={20} color="#31a8ff" />
                                    <Text style={styles.controlLabel}>Camera Distance</Text>
                                </View>
                                <Text style={styles.controlValue}>{Math.round(cameraDistance)}%</Text>
                            </View>
                            <Slider
                                style={styles.slider}
                                minimumValue={0}
                                maximumValue={100}
                                value={cameraDistance}
                                onValueChange={setCameraDistance}
                                minimumTrackTintColor="#31a8ff"
                                maximumTrackTintColor="#30363d"
                                thumbTintColor="#31a8ff"
                            />
                            <View style={styles.sliderLabels}>
                                <Text style={styles.sliderLabelText}>Close Up</Text>
                                <Text style={styles.sliderLabelText}>Far Away</Text>
                            </View>
                        </View>

                        {/* Quick Presets */}
                        <View style={styles.presetsContainer}>
                            <Text style={styles.sectionTitle}>Quick Presets</Text>
                            <View style={styles.presetsGrid}>
                                {quickPresets.map((preset) => (
                                    <TouchableOpacity
                                        key={preset.id}
                                        style={styles.presetButton}
                                        onPress={() => applyPreset(preset.id)}
                                        activeOpacity={0.7}
                                    >
                                        <Text style={styles.presetLabel}>{preset.label}</Text>
                                    </TouchableOpacity>
                                ))}
                            </View>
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
    controlCard: {
        backgroundColor: '#0d1117',
        borderRadius: 16,
        padding: 20,
        marginBottom: 16,
        borderWidth: 1,
        borderColor: '#30363d',
    },
    controlHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 16,
    },
    controlIconLabel: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    controlLabel: {
        fontSize: 16,
        fontWeight: '600',
        color: '#ffffff',
    },
    controlValue: {
        fontSize: 16,
        fontWeight: '700',
        color: '#31a8ff',
    },
    slider: {
        width: '100%',
        height: 40,
    },
    sliderLabels: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginTop: 8,
    },
    sliderLabelText: {
        fontSize: 12,
        color: '#8b949e',
    },
    joystickContainer: {
        alignItems: 'center',
        gap: 16,
    },
    joystickCircle: {
        width: 240,
        height: 240,
        borderRadius: 120,
        borderWidth: 2,
        borderColor: '#30363d',
        backgroundColor: '#0d1117',
        position: 'relative',
        justifyContent: 'center',
        alignItems: 'center',
    },
    angleMarker: {
        position: 'absolute',
        fontSize: 12,
        color: '#8b949e',
        fontWeight: '600',
    },
    angleTop: {
        top: 8,
    },
    angleRight: {
        right: 8,
    },
    angleBottom: {
        bottom: 8,
    },
    angleLeft: {
        left: 8,
    },
    joystickCameraButton: {
        position: 'absolute',
        top: 30,
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: '#31a8ff',
        justifyContent: 'center',
        alignItems: 'center',
        elevation: 4,
        shadowColor: '#31a8ff',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.3,
        shadowRadius: 4,
    },
    joystickCenterButton: {
        width: 64,
        height: 64,
        borderRadius: 32,
        backgroundColor: 'rgba(49, 168, 255, 0.2)',
        borderWidth: 2,
        borderColor: '#31a8ff',
        justifyContent: 'center',
        alignItems: 'center',
    },
    rotationSlider: {
        width: '100%',
        height: 40,
    },
    presetsContainer: {
        marginBottom: 32,
    },
    sectionTitle: {
        fontSize: 16,
        fontWeight: '600',
        color: '#ffffff',
        marginBottom: 16,
    },
    presetsGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 12,
    },
    presetButton: {
        width: '48%',
        backgroundColor: '#0d1117',
        borderRadius: 12,
        paddingVertical: 16,
        paddingHorizontal: 20,
        borderWidth: 1,
        borderColor: '#30363d',
        alignItems: 'center',
    },
    presetLabel: {
        fontSize: 15,
        fontWeight: '600',
        color: '#ffffff',
    },
});
