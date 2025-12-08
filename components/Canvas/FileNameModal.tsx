import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React, { useEffect, useState } from 'react';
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

interface FileNameModalProps {
    visible: boolean;
    onClose: () => void;
    onConfirm: (fileName: string) => void;
    defaultName?: string;
    title?: string;
    placeholder?: string;
}

export default function FileNameModal({
    visible,
    onClose,
    onConfirm,
    defaultName = '',
    title = 'Name Your File',
    placeholder = 'Enter file name...',
}: FileNameModalProps) {
    const [fileName, setFileName] = useState('');

    useEffect(() => {
        if (visible) {
            setFileName(defaultName || '');
        }
    }, [visible, defaultName]);

    const handleConfirm = () => {
        const trimmed = fileName.trim();
        if (trimmed) {
            onConfirm(trimmed);
            setFileName('');
        }
    };

    const handleClose = () => {
        setFileName('');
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
                            <View style={styles.header}>
                                <Text style={styles.title}>{title}</Text>
                                <TouchableOpacity
                                    style={styles.closeButton}
                                    onPress={handleClose}
                                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                                >
                                    <MaterialIcons name="close" size={24} color="#ffffff" />
                                </TouchableOpacity>
                            </View>

                            <View style={styles.inputContainer}>
                                <TextInput
                                    style={styles.input}
                                    placeholder={placeholder}
                                    placeholderTextColor="#666"
                                    value={fileName}
                                    onChangeText={setFileName}
                                    autoFocus
                                    maxLength={100}
                                />
                                <Text style={styles.characterCount}>
                                    {fileName.length}/100
                                </Text>
                            </View>

                            <View style={styles.buttonContainer}>
                                <TouchableOpacity
                                    style={styles.cancelButton}
                                    onPress={handleClose}
                                    activeOpacity={0.8}
                                >
                                    <Text style={styles.cancelButtonText}>Cancel</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    style={[
                                        styles.confirmButton,
                                        !fileName.trim() && styles.confirmButtonDisabled
                                    ]}
                                    onPress={handleConfirm}
                                    disabled={!fileName.trim()}
                                    activeOpacity={0.8}
                                >
                                    <Text style={styles.confirmButtonText}>Save</Text>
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
        maxWidth: 400,
        backgroundColor: '#1a1a1a',
        borderRadius: 16,
        padding: 24,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.1)',
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 20,
    },
    title: {
        fontSize: 20,
        fontWeight: '700',
        color: '#ffffff',
    },
    closeButton: {
        padding: 4,
    },
    inputContainer: {
        marginBottom: 24,
        color: '#ffffff',
        ...(Platform.OS === 'web' && {
        outlineStyle: 'none' as any,
        outlineWidth: 0,
        }),
    },
    input: {
        backgroundColor: '#0f0f0f',
        borderRadius: 12,
        padding: 16,
        color: '#ffffff',
        fontSize: 16,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.1)',
    },
    characterCount: {
        fontSize: 12,
        color: '#666',
        textAlign: 'right',
        marginTop: 8,
    },
    buttonContainer: {
        flexDirection: 'row',
        gap: 12,
    },
    cancelButton: {
        flex: 1,
        paddingVertical: 14,
        backgroundColor: '#2a2a2a',
        borderRadius: 8,
        alignItems: 'center',
    },
    cancelButtonText: {
        color: '#ffffff',
        fontSize: 16,
        fontWeight: '600',
    },
    confirmButton: {
        flex: 1,
        paddingVertical: 14,
        backgroundColor: '#31a8ff',
        borderRadius: 8,
        alignItems: 'center',
    },
    confirmButtonDisabled: {
        backgroundColor: '#2a2a2a',
        opacity: 0.5,
    },
    confirmButtonText: {
        color: '#ffffff',
        fontSize: 16,
        fontWeight: '600',
    },
});

