import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React, { useState } from 'react';
import {
    Modal,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View
} from 'react-native';

interface BackgroundEditingProps {
    visible: boolean;
    onClose: () => void;
}

type BackgroundMode = 'auto' | 'custom';

export default function BackgroundEditing({ visible, onClose }: BackgroundEditingProps) {
    const [selectedMode, setSelectedMode] = useState<BackgroundMode>('auto');

    const quickActions = [
        { id: 'blur', label: 'Blur background', icon: 'blur-on' },
        { id: 'replace', label: 'Replace background', icon: 'image' },
        { id: 'remove', label: 'Remove background', icon: 'delete-outline' },
        { id: 'color', label: 'Color grade', icon: 'palette' },
    ];

    const handleModeSelect = (mode: BackgroundMode) => {
        setSelectedMode(mode);
    };

    const handleQuickAction = (actionId: string) => {
        console.log('Quick action:', actionId);
        // Add your background editing logic here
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
                            <Text style={styles.headerTitle}>Background Editing</Text>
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
                        {/* Mode Selection */}
                        <View style={styles.modesContainer}>
                            <TouchableOpacity
                                style={[
                                    styles.modeCard,
                                    selectedMode === 'auto' && styles.modeCardActive
                                ]}
                                onPress={() => handleModeSelect('auto')}
                                activeOpacity={0.7}
                            >
                                <View style={styles.modeIconContainer}>
                                    <MaterialIcons
                                        name="auto-fix-high"
                                        size={32}
                                        color={selectedMode === 'auto' ? '#31a8ff' : '#ffffff'}
                                    />
                                </View>
                                <View style={styles.modeInfo}>
                                    <Text style={[
                                        styles.modeTitle,
                                        selectedMode === 'auto' && styles.modeTitleActive
                                    ]}>
                                        Auto Detect Background
                                    </Text>
                                    <Text style={styles.modeDescription}>
                                        AI automatically detects the background
                                    </Text>
                                </View>
                            </TouchableOpacity>

                            <TouchableOpacity
                                style={[
                                    styles.modeCard,
                                    selectedMode === 'custom' && styles.modeCardActive
                                ]}
                                onPress={() => handleModeSelect('custom')}
                                activeOpacity={0.7}
                            >
                                <View style={styles.modeIconContainer}>
                                    <MaterialIcons
                                        name="edit"
                                        size={32}
                                        color={selectedMode === 'custom' ? '#31a8ff' : '#ffffff'}
                                    />
                                </View>
                                <View style={styles.modeInfo}>
                                    <Text style={[
                                        styles.modeTitle,
                                        selectedMode === 'custom' && styles.modeTitleActive
                                    ]}>
                                        Custom Highlight
                                    </Text>
                                    <Text style={styles.modeDescription}>
                                        Manually select the background area
                                    </Text>
                                </View>
                            </TouchableOpacity>
                        </View>

                        {/* Quick Actions */}
                        <View style={styles.quickActionsContainer}>
                            <Text style={styles.sectionTitle}>Quick Actions:</Text>
                            <View style={styles.actionsGrid}>
                                {quickActions.map((action) => (
                                    <TouchableOpacity
                                        key={action.id}
                                        style={styles.actionButton}
                                        onPress={() => handleQuickAction(action.id)}
                                        activeOpacity={0.7}
                                    >
                                        <MaterialIcons
                                            name={action.icon as any}
                                            size={24}
                                            color="#ffffff"
                                        />
                                        <Text style={styles.actionLabel}>{action.label}</Text>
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
        paddingTop: 24,
    },
    modesContainer: {
        gap: 16,
        marginBottom: 32,
    },
    modeCard: {
        flexDirection: 'row',
        backgroundColor: '#0d1117',
        borderRadius: 16,
        padding: 20,
        borderWidth: 2,
        borderColor: '#30363d',
        alignItems: 'center',
    },
    modeCardActive: {
        borderColor: '#31a8ff',
        backgroundColor: 'rgba(49, 168, 255, 0.1)',
    },
    modeIconContainer: {
        width: 60,
        height: 60,
        borderRadius: 30,
        backgroundColor: 'rgba(255, 255, 255, 0.1)',
        justifyContent: 'center',
        alignItems: 'center',
        marginRight: 16,
    },
    modeInfo: {
        flex: 1,
    },
    modeTitle: {
        fontSize: 16,
        fontWeight: '600',
        color: '#c9d1d9',
        marginBottom: 6,
    },
    modeTitleActive: {
        color: '#ffffff',
    },
    modeDescription: {
        fontSize: 13,
        color: '#8b949e',
        lineHeight: 18,
    },
    quickActionsContainer: {
        marginBottom: 24,
    },
    sectionTitle: {
        fontSize: 14,
        fontWeight: '600',
        color: '#c9d1d9',
        marginBottom: 16,
    },
    actionsGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 12,
    },
    actionButton: {
        width: '48%',
        backgroundColor: '#0d1117',
        borderRadius: 12,
        paddingVertical: 20,
        paddingHorizontal: 16,
        borderWidth: 1,
        borderColor: '#30363d',
        alignItems: 'center',
        gap: 8,
    },
    actionLabel: {
        fontSize: 13,
        fontWeight: '500',
        color: '#c9d1d9',
        textAlign: 'center',
    },
});
