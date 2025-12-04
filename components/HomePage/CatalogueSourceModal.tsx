import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React from 'react';
import {
    Modal,
    StyleSheet,
    Text,
    TouchableOpacity,
    TouchableWithoutFeedback,
    View
} from 'react-native';

interface CatalogueSourceModalProps {
    visible: boolean;
    onClose: () => void;
    onSelectGallery: () => void;
    onSelectAdobeStock: () => void;
}

export default function CatalogueSourceModal({
    visible,
    onClose,
    onSelectGallery,
    onSelectAdobeStock,
}: CatalogueSourceModalProps) {
    return (
        <Modal
            visible={visible}
            transparent
            animationType="fade"
            onRequestClose={onClose}
        >
            <TouchableWithoutFeedback onPress={onClose}>
                <View style={styles.overlay}>
                    <TouchableWithoutFeedback onPress={(e) => e.stopPropagation()}>
                        <View style={styles.modalContainer}>
                            <Text style={styles.title}>Select Source</Text>
                            <Text style={styles.subtitle}>Choose where to get your images from</Text>

                            <View style={styles.optionsContainer}>
                                <TouchableOpacity
                                    style={styles.optionButton}
                                    onPress={onSelectGallery}
                                    activeOpacity={0.7}
                                >
                                    <MaterialIcons name="photo-library" size={32} color="#ffffff" />
                                    <Text style={styles.optionText}>Gallery</Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                    style={styles.optionButton}
                                    onPress={onSelectAdobeStock}
                                    activeOpacity={0.7}
                                >
                                    <MaterialIcons name="article" size={32} color="#ffffff" />
                                    <Text style={styles.optionText}>From Adobe Stock</Text>
                                </TouchableOpacity>
                            </View>

                            <TouchableOpacity
                                style={styles.cancelButton}
                                onPress={onClose}
                                activeOpacity={0.8}
                            >
                                <Text style={styles.cancelButtonText}>Cancel</Text>
                            </TouchableOpacity>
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
        maxWidth: 400,
        backgroundColor: '#1a1a1a',
        borderRadius: 16,
        padding: 24,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.1)',
    },
    title: {
        fontSize: 24,
        fontWeight: '700',
        color: '#ffffff',
        marginBottom: 8,
        textAlign: 'center',
    },
    subtitle: {
        fontSize: 14,
        color: '#999',
        marginBottom: 24,
        textAlign: 'center',
    },
    optionsContainer: {
        gap: 12,
        marginBottom: 16,
    },
    optionButton: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 16,
        backgroundColor: '#0f0f0f',
        borderRadius: 12,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.1)',
        gap: 16,
    },
    optionText: {
        fontSize: 16,
        fontWeight: '600',
        color: '#ffffff',
    },
    cancelButton: {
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
});

