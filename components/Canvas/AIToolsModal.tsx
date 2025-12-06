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
        // Row 1: Crop, Color, Filters
        {
            id: 'crop',
            icon: 'crop',
            iconLibrary: 'MaterialIcons',
            label: 'Crop',
            onPress: () => handleToolPress('crop')
        },
        {
            id: 'color',
            icon: 'palette',
            iconLibrary: 'MaterialIcons',
            label: 'Color',
            onPress: () => handleToolPress('color')
        },
        {
            id: 'filters',
            icon: 'auto-awesome',
            iconLibrary: 'MaterialIcons',
            label: 'Filters',
            onPress: () => handleToolPress('filters')
        },
        // Row 2: Sharpen, Eraser, Text
        {
            id: 'sharpen',
            icon: 'image',
            iconLibrary: 'MaterialIcons',
            label: 'Sharpen',
            onPress: () => handleToolPress('sharpen')
        },
        {
            id: 'eraser',
            icon: 'auto-fix-off',
            iconLibrary: 'MaterialIcons',
            label: 'Eraser',
            onPress: () => handleToolPress('erase')
        },
        {
            id: 'add-text',
            icon: 'text-fields',
            iconLibrary: 'MaterialIcons',
            label: 'Text',
            onPress: () => {
                if (onTextToolPress) {
                    onTextToolPress();
                }
                onClose();
            }
        },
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
                            <MaterialIcons name="build" size={20} color="#ffffff" />
                            <Text style={styles.headerTitle}>Tools</Text>
                        </View>
                        <TouchableOpacity onPress={onClose} style={styles.closeButton}>
                            <MaterialIcons name="close" size={24} color="#fff" />
                        </TouchableOpacity>
                    </View>

                    {/* Tools Grid - Scrollable */}
                    <ScrollView
                        style={styles.scrollView}
                        contentContainerStyle={styles.toolsGrid}
                        showsVerticalScrollIndicator={true}
                    >
                        {tools.map((tool, index) => {
                            const IconComponent = tool.iconLibrary === 'Ionicons' ? Ionicons : MaterialIcons;
                            const toolActiveId = tool.id === 'sketch-to-image' ? 'sketch_to_image' : tool.id;
                            const isActive = activeTool === toolActiveId || selectedToolId === toolActiveId;

                            return (
                                <TouchableOpacity
                                    key={tool.id}
                                    style={[
                                        styles.toolButton,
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
        maxHeight: 220,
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
        minHeight: 200,
        maxHeight: 220,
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
    scrollView: {
        flex: 1,
    },
    toolsGrid: {
        paddingTop: 16,
        paddingHorizontal: 16,
        paddingBottom: 16,
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 12,
        justifyContent: 'space-between',
    },
    toolButton: {
        width: '30%', // 3 columns: ~30% each with gaps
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