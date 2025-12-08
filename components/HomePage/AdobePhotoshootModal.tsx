import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React, { useState } from 'react';
import {
    Modal,
    Platform,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    TouchableWithoutFeedback,
    View
} from 'react-native';

interface AdobePhotoshootModalProps {
    visible: boolean;
    onClose: () => void;
    onContinue: (shootContext: string) => void;
}

const QUICK_EXAMPLES = [
    'Professional business portraits',
    'Creative fashion photography',
    'Product catalog shoot',
    'Editorial lifestyle session',
];

export default function AdobePhotoshootModal({
    visible,
    onClose,
    onContinue,
}: AdobePhotoshootModalProps) {
    const [shootContext, setShootContext] = useState('');

    const handleQuickExample = (example: string) => {
        setShootContext(example);
    };

    const handleContinue = () => {
        if (shootContext.trim()) {
            onContinue(shootContext.trim());
            setShootContext('');
        }
    };

    const handleClose = () => {
        setShootContext('');
        onClose();
    };

    return (
        <Modal
            visible={visible}
            transparent
            animationType="fade"
            onRequestClose={handleClose}
        >
            <TouchableWithoutFeedback onPress={handleClose}>
                <View style={styles.overlay}>
                    <TouchableWithoutFeedback onPress={(e) => e.stopPropagation()}>
                        <View style={styles.modalContainer}>
                            {/* Header */}
                            <View style={styles.header}>
                                <View style={styles.headerContent}>
                                    <Text style={styles.title}>Adobe Photoshoot</Text>
                                    <Text style={styles.subtitle}>Professional photoshoot studio experience.</Text>
                                </View>
                                <TouchableOpacity
                                    style={styles.closeButton}
                                    onPress={handleClose}
                                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                                >
                                    <View style={styles.closeButtonCircle}>
                                        <MaterialIcons name="close" size={18} color="#ffffff" />
                                    </View>
                                </TouchableOpacity>
                            </View>

                            {/* Shoot Context Section */}
                            <View style={styles.section}>
                                <View style={styles.sectionHeader}>
                                    <MaterialIcons name="chat-bubble-outline" size={20} color="#ffffff" />
                                    <Text style={styles.sectionTitle}>Shoot Context</Text>
                                </View>
                                <View style={styles.textInputContainer}>
                                    <TextInput
                                        style={styles.textInput}
                                        placeholder="Describe your photoshoot... (e.g., 'Professional headshot for LinkedIn', 'Fashion editorial with dramatic lighting', 'Product shoot for e-commerce')"
                                        placeholderTextColor="#666"
                                        multiline
                                        numberOfLines={4}
                                        value={shootContext}
                                        onChangeText={setShootContext}
                                        textAlignVertical="top"
                                    />
                                    <Text style={styles.characterCount}>
                                        {shootContext.length} characters
                                    </Text>
                                </View>
                            </View>

                            {/* Tip and Quick Examples */}
                            <View style={styles.section}>
                                <View style={styles.tipContainer}>
                                    <MaterialIcons name="lightbulb-outline" size={18} color="#31a8ff" />
                                    <Text style={styles.tipText}>
                                        Tip: Be specific about the style, mood, lighting, and purpose of your shoot for better AI suggestions.
                                    </Text>
                                </View>
                                <View style={styles.quickExamplesContainer}>
                                    {QUICK_EXAMPLES.map((example, index) => (
                                        <TouchableOpacity
                                            key={index}
                                            style={styles.quickExampleButton}
                                            onPress={() => handleQuickExample(example)}
                                            activeOpacity={0.7}
                                        >
                                            <Text style={styles.quickExampleText}>{example}</Text>
                                        </TouchableOpacity>
                                    ))}
                                </View>
                            </View>

                            {/* Action Buttons */}
                            <View style={styles.actionButtons}>
                                <TouchableOpacity
                                    style={styles.cancelButton}
                                    onPress={handleClose}
                                    activeOpacity={0.8}
                                >
                                    <Text style={styles.cancelButtonText}>Cancel</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    style={[
                                        styles.continueButton,
                                        !shootContext.trim() && styles.continueButtonDisabled
                                    ]}
                                    onPress={handleContinue}
                                    disabled={!shootContext.trim()}
                                    activeOpacity={0.8}
                                >
                                    <Text style={styles.continueButtonText}>Continue</Text>
                                </TouchableOpacity>
                            </View>
                        </View>
                    </TouchableWithoutFeedback>
                </View>
            </TouchableWithoutFeedback>
        </Modal>
    );
}

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.7)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
    },
    modalContainer: {
        width: '100%',
        maxWidth: 600,
        backgroundColor: '#1a1a1a',
        borderRadius: 16,
        padding: 24,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.1)',
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 24,
    },
    headerContent: {
        flex: 1,
    },
    title: {
        fontSize: 28,
        fontWeight: '700',
        color: '#ffffff',
        marginBottom: 8,
    },
    subtitle: {
        fontSize: 14,
        color: '#999',
    },
    closeButton: {
        marginLeft: 16,
    },
    closeButtonCircle: {
        width: 32,
        height: 32,
        borderRadius: 16,
        backgroundColor: 'rgba(255, 255, 255, 0.1)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    section: {
        marginBottom: 24,
    },
    sectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 12,
        gap: 8,
    },
    sectionTitle: {
        fontSize: 16,
        fontWeight: '600',
        color: '#ffffff',
    },
    textInputContainer: {
        backgroundColor: '#0f0f0f',
        borderRadius: 12,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.1)',
        padding: 16,
        minHeight: 120,
        ...(Platform.OS === 'web' && {
            outlineStyle: 'none' as any,
            outlineWidth: 0,
        }),
    },
    textInput: {
        color: '#ffffff',
        fontSize: 14,
        flex: 1,
        ...(Platform.OS === 'web' && {
            outlineStyle: 'none' as any,
            outlineWidth: 0,
        }),
    },
    characterCount: {
        fontSize: 12,
        color: '#666',
        textAlign: 'right',
        marginTop: 8,
    },
    tipContainer: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        marginBottom: 16,
        gap: 8,
    },
    tipText: {
        flex: 1,
        fontSize: 13,
        color: '#999',
        lineHeight: 18,
    },
    quickExamplesContainer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
    },
    quickExampleButton: {
        paddingHorizontal: 16,
        paddingVertical: 10,
        backgroundColor: '#0f0f0f',
        borderRadius: 8,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.1)',
    },
    quickExampleText: {
        fontSize: 13,
        color: '#ffffff',
    },
    actionButtons: {
        flexDirection: 'row',
        gap: 12,
        marginTop: 8,
    },
    cancelButton: {
        flex: 1,
        paddingVertical: 14,
        backgroundColor: '#2a2a2a',
        borderRadius: 8,
        alignItems: 'center',
    },
    cancelButtonText: {
        fontSize: 16,
        fontWeight: '600',
        color: '#ffffff',
    },
    continueButton: {
        flex: 1,
        paddingVertical: 14,
        backgroundColor: '#31a8ff',
        borderRadius: 8,
        alignItems: 'center',
    },
    continueButtonDisabled: {
        backgroundColor: '#2a2a2a',
        opacity: 0.5,
    },
    continueButtonText: {
        fontSize: 16,
        fontWeight: '600',
        color: '#ffffff',
    },
});

