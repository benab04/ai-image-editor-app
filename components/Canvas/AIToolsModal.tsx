import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { BlurView } from 'expo-blur';
import React, { useEffect, useState } from 'react';
import {
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    TouchableWithoutFeedback,
    View
} from 'react-native';

type Tool = {
    id: string;
    icon: string;
    iconLibrary: 'MaterialIcons' | 'Ionicons';
    label: string;
    onPress: () => void;
};

type AIToolsModalProps = {
    visible: boolean;
    onClose: () => void;
    disabled?: boolean;
    onToolSelect?: (toolId: string) => void;
    onTextToolPress?: () => void;
    onAspectRatioPress?: () => void;
    onSmartLassoPress?: () => void;
    onProjectsPress?: () => void;
    selectedToolId?: string | null;
};

export default function AIToolsModal({ visible, onClose, disabled, onToolSelect, onTextToolPress, onAspectRatioPress, onSmartLassoPress, onProjectsPress, selectedToolId }: AIToolsModalProps) {
    const [activeTool, setActiveTool] = useState<string | null>(selectedToolId || null);

    // Sync activeTool with selectedToolId prop
    useEffect(() => {
        setActiveTool(selectedToolId || null);
    }, [selectedToolId]);

    // Clear active tool when modal is closed
    useEffect(() => {
        if (!visible) {
            setActiveTool(null);
        }
    }, [visible]);

    const tools: Tool[] = [
        // Row 1 - Top 4 (Purplish glassmorphism)
        {
            id: 'projects',
            icon: 'folder-outline',
            iconLibrary: 'Ionicons',
            label: 'Projects',
            onPress: () => {
                if (onProjectsPress) {
                    onProjectsPress();
                }
                onClose();
            }
        },
        {
            id: 'sketch-to-image', icon: 'pencil-outline', iconLibrary: 'Ionicons', label: 'Sketch to Image', onPress: () => {
                setActiveTool('sketch_to_image');
                if (onToolSelect) {
                    onToolSelect('sketch_to_image');
                }
                onClose();
            }
        },
        {
            id: 'change-aspect',
            icon: 'aspect-ratio',
            iconLibrary: 'MaterialIcons',
            label: 'Change Aspect',
            onPress: () => {
                if (onAspectRatioPress) {
                    onAspectRatioPress();
                }
                onClose();
            }
        },
        {
            id: 'ai-style', icon: 'flash', iconLibrary: 'Ionicons', label: 'AI Style', onPress: () => {
                setActiveTool('filters');
                if (onToolSelect) {
                    onToolSelect('filters');
                }
                onClose();
            }
        },
        // Row 2 - Plain tools
        {
            id: 'add-text', icon: 'format-size', iconLibrary: 'MaterialIcons', label: 'Add Text', onPress: () => {
                // Call the parent's toggle handler
                if (onTextToolPress) {
                    onTextToolPress();
                }
                // Close modal after toggling
                onClose();
            }
        },
        { id: 'color', icon: 'color-palette-outline', iconLibrary: 'Ionicons', label: 'Color', onPress: () => handleToolPress('color') },
        { id: 'sharpen', icon: 'image-outline', iconLibrary: 'Ionicons', label: 'Sharpen', onPress: () => handleToolPress('sharpen') },
        {
            id: 'smart-lasso',
            icon: 'gesture',
            iconLibrary: 'MaterialIcons',
            label: 'Smart Lasso',
            onPress: () => {
                if (onSmartLassoPress) {
                    onSmartLassoPress();
                }
                onClose();
            }
        },
        // Row 3 - Plain tools
        { id: 'crop', icon: 'wallpaper', iconLibrary: 'MaterialIcons', label: 'Crop', onPress: () => handleToolPress('crop') },
        { id: 'de-reflect', icon: 'diamond-outline', iconLibrary: 'Ionicons', label: 'De-Reflect', onPress: () => { } },
        { id: 'ai-unblur', icon: 'apps-outline', iconLibrary: 'Ionicons', label: 'AI unblur', onPress: () => handleToolPress('blur') },
        { id: 'ai-enhance', icon: 'sparkles-outline', iconLibrary: 'Ionicons', label: 'AI Enhance', onPress: () => { } },
        // Row 4 - Plain tools
        { id: 'pen-tool', icon: 'create-outline', iconLibrary: 'Ionicons', label: 'Pen tool', onPress: () => { } },
        { id: 'blend', icon: 'layers-outline', iconLibrary: 'Ionicons', label: 'Blend', onPress: () => handleToolPress('blend') },
        { id: 'contrast', icon: 'contrast-outline', iconLibrary: 'Ionicons', label: 'Contrast', onPress: () => { } },
        { id: 'saturation', icon: 'water-outline', iconLibrary: 'Ionicons', label: 'Saturation', onPress: () => { } },
    ];

    const handleToolPress = (toolId: string) => {
        console.log(`🛠️ Tool pressed: ${toolId}`);

        // Handle poster toggle - clicking twice deselects it
        if (toolId === 'poster') {
            if (activeTool === 'poster') {
                // Deselect poster if already active
                setActiveTool(null);
                if (onToolSelect) {
                    onToolSelect('poster'); // Tell parent to toggle off
                }
            } else {
                // Select poster
                setActiveTool('poster');
                if (onToolSelect) {
                    onToolSelect('poster');
                }
            }
            onClose();
            return;
        }

        // For other tools, deselect poster if it was active
        if (activeTool === 'poster') {
            setActiveTool(toolId);
        } else {
            setActiveTool(toolId);
        }

        if (onToolSelect) {
            onToolSelect(toolId);
        }
        onClose();
    };

    if (!visible) return null;

    return (
        <>
            {/* Transparent overlay - closes modal when clicked */}
            <TouchableWithoutFeedback onPress={onClose}>
                <View style={styles.overlay} />
            </TouchableWithoutFeedback>

            {/* Modal Container - Wrapper for shadow */}
            <View style={styles.modalWrapper}>
                <BlurView
                    intensity={50}
                    tint="dark"
                    style={styles.modalContainer}
                >
                    {/* Header */}
                    <View style={styles.header}>
                        <View style={styles.headerLeft}>
                            <MaterialIcons name="tune" size={20} color="#ffffff" />
                            <Text style={styles.headerTitle}>Tools</Text>
                        </View>
                        <TouchableOpacity onPress={onClose} style={styles.closeButton}>
                            <MaterialIcons name="close" size={24} color="#fff" />
                        </TouchableOpacity>
                    </View>

                    {/* Tools Grid with ScrollView */}
                    <ScrollView
                        style={styles.toolsScrollView}
                        showsVerticalScrollIndicator={false}
                        bounces={true}
                        scrollEnabled={true}
                    >
                        <View style={styles.toolsGrid}>
                            {tools.map((tool, index) => {
                                const isTopFour = index < 4;
                                const IconComponent = tool.iconLibrary === 'Ionicons' ? Ionicons : MaterialIcons;
                                // Check if this tool is active (match tool.id for most, but sketch-to-image maps to sketch_to_image)
                                const toolActiveId = tool.id === 'sketch-to-image' ? 'sketch_to_image' : tool.id;
                                const isActive = activeTool === toolActiveId || selectedToolId === toolActiveId;

                                return (
                                    <TouchableOpacity
                                        key={tool.id}
                                        style={[
                                            styles.toolButton,
                                            isTopFour && styles.toolButtonPurple,
                                            isActive && styles.toolButtonActive
                                        ]}
                                        onPress={tool.onPress}
                                        disabled={disabled}
                                    >
                                        <IconComponent
                                            name={tool.icon as any}
                                            size={32}
                                            color={isActive ? "#31a8ff" : "#ffffff"}
                                        />
                                        <Text style={[styles.toolLabel, isActive && styles.toolLabelActive]}>{tool.label}</Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>
                    </ScrollView>
                </BlurView>
            </View>
        </>
    );
}

const styles = StyleSheet.create({
    overlay: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: 'transparent',
        zIndex: 49,
    },
    modalWrapper: {
        position: 'absolute',
        left: 8,
        right: 8,
        bottom: 88,
        maxHeight: 280,
        borderRadius: 12,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: -4 },
        shadowOpacity: 0.5,
        shadowRadius: 20,
        elevation: 20,
        zIndex: 50,
        backgroundColor: 'rgb(0,0,0,1)', // hidden = transparent
    },
    modalContainer: {
        height: 280,
        borderRadius: 12,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.12)',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingTop: 16,
        paddingBottom: 14,
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(255, 255, 255, 0.08)',
    },
    headerLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    headerTitle: {
        color: '#fff',
        fontSize: 18,
        fontWeight: '700',
        letterSpacing: 0.2,
    },
    closeButton: {
        padding: 4,
    },
    toolsScrollView: {
        flex: 1,
    },
    toolsGrid: {
        paddingTop: 16,
        paddingHorizontal: 16,
        paddingBottom: 16,
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 12,
    },
    toolButton: {
        width: '22%',
        height: 90,
        alignItems: 'center',
        justifyContent: 'flex-start',
        gap: 6,
        paddingTop: 12,
        paddingBottom: 8,
        paddingHorizontal: 6,
        backgroundColor: 'rgba(255, 255, 255, 0.08)',
        borderRadius: 18,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.15)',
    },
    toolButtonPurple: {
        backgroundColor: 'rgba(138, 43, 226, 0.18)',
        borderColor: 'rgba(138, 43, 226, 0.35)',
    },
    toolButtonActive: {
        backgroundColor: 'rgba(49, 168, 255, 0.15)',
        borderColor: 'rgba(49, 168, 255, 0.35)',
    },
    toolLabel: {
        color: '#ffffff',
        fontSize: 10,
        fontWeight: '600',
        textAlign: 'center',
        marginTop: 4,
        lineHeight: 13,
        maxHeight: 26,
    },
    toolLabelActive: {
        color: '#31a8ff',
    },
});