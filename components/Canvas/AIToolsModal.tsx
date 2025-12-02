import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { BlurView } from 'expo-blur';
import React from 'react';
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
};

export default function AIToolsModal({ visible, onClose, disabled, onToolSelect }: AIToolsModalProps) {
    const tools: Tool[] = [
        // Row 1 - Top 4 (Purplish glassmorphism)
        { id: 'projects', icon: 'folder-outline', iconLibrary: 'Ionicons', label: 'Projects', onPress: () => { } },
        {
            id: 'sketch-to-image', icon: 'pencil-outline', iconLibrary: 'Ionicons', label: 'Sketch to Image', onPress: () => {
                if (onToolSelect) {
                    onToolSelect('sketch_to_image');
                }
                onClose();
            }
        },
        { id: 'change-aspect', icon: 'aspect-ratio', iconLibrary: 'MaterialIcons', label: 'Change Aspect', onPress: () => { } },
        {
            id: 'ai-style', icon: 'auto-awesome', iconLibrary: 'MaterialIcons', label: 'AI Style', onPress: () => {
                if (onToolSelect) {
                    onToolSelect('filters');
                }
                onClose();
            }
        },
        // Row 2 - Plain tools
        { id: 'ai-enhance', icon: 'sparkles-outline', iconLibrary: 'Ionicons', label: 'AI Enhance', onPress: () => { } },
        { id: 'pen-tool', icon: 'create-outline', iconLibrary: 'Ionicons', label: 'Pen tool', onPress: () => { } },
        { id: 'smart-lasso', icon: 'gesture', iconLibrary: 'MaterialIcons', label: 'Smart Lasso', onPress: () => handleToolPress('smart-lasso') },
        { id: 'blend', icon: 'layers-outline', iconLibrary: 'Ionicons', label: 'Blend', onPress: () => handleToolPress('blend') },
        // Row 3 - Plain tools
        { id: 'sharpen', icon: 'image-outline', iconLibrary: 'Ionicons', label: 'Sharpen', onPress: () => handleToolPress('sharpen') },
        { id: 'de-reflect', icon: 'diamond-outline', iconLibrary: 'Ionicons', label: 'De-Reflect', onPress: () => { } },
        { id: 'ai-unblur', icon: 'apps-outline', iconLibrary: 'Ionicons', label: 'AI unblur', onPress: () => handleToolPress('blur') },
        { id: 'add-text', icon: 'text-outline', iconLibrary: 'Ionicons', label: 'Add Text', onPress: () => { } },
        // Row 4 - Plain tools
        { id: 'brightness', icon: 'sunny-outline', iconLibrary: 'Ionicons', label: 'Brightness', onPress: () => { } },
        { id: 'contrast', icon: 'contrast-outline', iconLibrary: 'Ionicons', label: 'Contrast', onPress: () => { } },
        { id: 'saturation', icon: 'water-outline', iconLibrary: 'Ionicons', label: 'Saturation', onPress: () => { } },
        { id: 'color', icon: 'color-palette-outline', iconLibrary: 'Ionicons', label: 'Color', onPress: () => handleToolPress('color') },
    ];

    const handleToolPress = (toolId: string) => {
        console.log(`🛠️ Tool pressed: ${toolId}`);
        // Only sharpen, blur, and color are functional
        if (toolId === 'sharpen' || toolId === 'blur' || toolId === 'color') {
            // TODO: Implement tool-specific functionality
        }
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
                            <Ionicons name="build-outline" size={20} color="#ffffff" />
                            <Text style={styles.headerTitle}>Tools</Text>
                        </View>
                        <TouchableOpacity onPress={onClose} style={styles.closeButton}>
                            <MaterialIcons name="close" size={24} color="#fff" />
                        </TouchableOpacity>
                    </View>

                    {/* Tools Grid with ScrollView */}
                    <ScrollView
                        style={styles.toolsScrollView}
                        contentContainerStyle={styles.toolsScrollContent}
                        showsVerticalScrollIndicator={false}
                        bounces={true}
                        scrollEnabled={true}
                    >
                        <View style={styles.toolsGrid}>
                            {tools.map((tool, index) => {
                                const isTopFour = index < 4;
                                const IconComponent = tool.iconLibrary === 'Ionicons' ? Ionicons : MaterialIcons;

                                return (
                                    <TouchableOpacity
                                        key={tool.id}
                                        style={[
                                            styles.toolButton,
                                            isTopFour && styles.toolButtonPurple
                                        ]}
                                        onPress={tool.onPress}
                                        disabled={disabled}
                                    >
                                        <IconComponent name={tool.icon as any} size={32} color="#ffffff" />
                                        <Text style={styles.toolLabel}>{tool.label}</Text>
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
    toolsScrollContent: {
        paddingBottom: 20,
    },
    toolsGrid: {
        paddingTop: 16,
        paddingHorizontal: 16,
        paddingBottom: 40,
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 12,
    },
    toolButton: {
        width: '22%',
        aspectRatio: 1,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        paddingVertical: 10,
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
    toolLabel: {
        color: '#ffffff',
        fontSize: 10,
        fontWeight: '600',
        textAlign: 'center',
        marginTop: 4,
    },
});