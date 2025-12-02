import * as ImagePicker from 'expo-image-picker';
import React, { useState } from 'react';
import {
    Alert,
    Image,
    Modal,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View
} from 'react-native';

interface MultiImagePickerProps {
    visible: boolean;
    onClose: () => void;
    onImagesSelected: (images: string[]) => void;
    maxImages?: number;
}

export default function MultiImagePicker({
    visible,
    onClose,
    onImagesSelected,
    maxImages = 5,
}: MultiImagePickerProps) {
    const [selectedImages, setSelectedImages] = useState<string[]>([]);

    const handleSelectImages = async () => {
        const { status } = await ImagePicker.getMediaLibraryPermissionsAsync();
        if (status !== 'granted') {
            const newStatus = await ImagePicker.requestMediaLibraryPermissionsAsync();
            if (newStatus.status !== 'granted') {
                Alert.alert('Permission Required', 'Please grant photo library access to select images.');
                return;
            }
        }

        const result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsMultipleSelection: true,
            quality: 1,
            selectionLimit: maxImages,
        });

        if (!result.canceled) {
            const uris = result.assets.map(asset => asset.uri);
            const newImages = [...selectedImages, ...uris].slice(0, maxImages);
            setSelectedImages(newImages);
        }
    };

    const handleRemoveImage = (index: number) => {
        const newImages = selectedImages.filter((_, i) => i !== index);
        setSelectedImages(newImages);
    };

    const handleConfirm = () => {
        if (selectedImages.length > 0) {
            onImagesSelected(selectedImages);
            setSelectedImages([]);
            onClose();
        } else {
            Alert.alert('No Images', 'Please select at least one image.');
        }
    };

    const handleClose = () => {
        setSelectedImages([]);
        onClose();
    };

    return (
        <Modal
            visible={visible}
            transparent
            animationType="slide"
            onRequestClose={handleClose}
        >
            <View style={styles.overlay}>
                <View style={styles.modalContainer}>
                    <View style={styles.header}>
                        <Text style={styles.title}>Select Images ({selectedImages.length}/{maxImages})</Text>
                        <TouchableOpacity onPress={handleClose}>
                            <Text style={styles.closeButton}>✕</Text>
                        </TouchableOpacity>
                    </View>

                    <ScrollView style={styles.imageGrid}>
                        <View style={styles.imageGridContainer}>
                            {selectedImages.map((uri, index) => (
                                <View key={index} style={styles.imageItem}>
                                    <Image source={{ uri }} style={styles.thumbnail} />
                                    <TouchableOpacity
                                        style={styles.removeButton}
                                        onPress={() => handleRemoveImage(index)}
                                    >
                                        <Text style={styles.removeButtonText}>✕</Text>
                                    </TouchableOpacity>
                                </View>
                            ))}
                            {selectedImages.length < maxImages && (
                                <TouchableOpacity
                                    style={styles.addButton}
                                    onPress={handleSelectImages}
                                >
                                    <Text style={styles.addButtonText}>+ Add Image</Text>
                                </TouchableOpacity>
                            )}
                        </View>
                    </ScrollView>

                    <View style={styles.footer}>
                        <TouchableOpacity
                            style={styles.cancelButton}
                            onPress={handleClose}
                        >
                            <Text style={styles.cancelButtonText}>Cancel</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            style={[
                                styles.confirmButton,
                                selectedImages.length === 0 && styles.confirmButtonDisabled
                            ]}
                            onPress={handleConfirm}
                            disabled={selectedImages.length === 0}
                        >
                            <Text style={styles.confirmButtonText}>
                                Confirm ({selectedImages.length})
                            </Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.8)',
        justifyContent: 'flex-end',
    },
    modalContainer: {
        backgroundColor: '#1a1a1a',
        borderTopLeftRadius: 20,
        borderTopRightRadius: 20,
        maxHeight: '80%',
        padding: 20,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 20,
    },
    title: {
        fontSize: 18,
        fontWeight: '600',
        color: '#ffffff',
    },
    closeButton: {
        fontSize: 24,
        color: '#ffffff',
    },
    imageGrid: {
        maxHeight: 400,
    },
    imageGridContainer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
    },
    imageItem: {
        width: '48%',
        aspectRatio: 1,
        marginBottom: 12,
        position: 'relative',
    },
    thumbnail: {
        width: '100%',
        height: '100%',
        borderRadius: 12,
    },
    removeButton: {
        position: 'absolute',
        top: 8,
        right: 8,
        width: 28,
        height: 28,
        borderRadius: 14,
        backgroundColor: 'rgba(0, 0, 0, 0.7)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    removeButtonText: {
        color: '#ffffff',
        fontSize: 16,
        fontWeight: '600',
    },
    addButton: {
        width: '48%',
        aspectRatio: 1,
        borderWidth: 2,
        borderColor: '#666',
        borderStyle: 'dashed',
        borderRadius: 12,
        justifyContent: 'center',
        alignItems: 'center',
        marginBottom: 12,
    },
    addButtonText: {
        color: '#666',
        fontSize: 14,
    },
    footer: {
        flexDirection: 'row',
        gap: 12,
        marginTop: 20,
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

