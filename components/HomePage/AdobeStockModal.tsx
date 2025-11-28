import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
    ActivityIndicator,
    Image,
    Modal,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View
} from 'react-native';
import { useDoodle } from '../../contexts/DoodleContext';
import { useEditor } from '../../contexts/EditorContext';
import { useImage } from '../../contexts/ImageContext';

interface AdobeStockModalProps {
    visible: boolean;
    onClose: () => void;
}

// Curated stock images from various free sources
const STOCK_IMAGES = [
    'https://images.unsplash.com/photo-1484417894907-623942c8ee29?w=800',
    'https://images.unsplash.com/photo-1518770660439-4636190af475?w=800',
    'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=800',
    'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=800',
    'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=800',
    'https://images.unsplash.com/photo-1540206395-68808572332f?w=800',
    'https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?w=800',
    'https://images.unsplash.com/photo-1490730141103-6cac27aaab94?w=800',
    'https://images.unsplash.com/photo-1579546929518-9e396f3cc809?w=800',
    'https://images.unsplash.com/photo-1557683316-973673baf926?w=800',
    'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=800',
    'https://images.unsplash.com/photo-1542831371-29b0f74f9713?w=800',
    'https://images.unsplash.com/photo-1557682250-33bd709cbe85?w=800',
    'https://images.unsplash.com/photo-1557682224-5b8590cd9ec5?w=800',
    'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=800',
];

export default function AdobeStockModal({ visible, onClose }: AdobeStockModalProps) {
    const [loading, setLoading] = useState(false);
    const { setSharedImage } = useImage();
    const { setCanvasImage, addToHistory, setEditorMode } = useEditor();
    const { setOriginalImage, setCapturedCompositeImage } = useDoodle();
    const router = useRouter();

    const handleImageSelect = async (imageUrl: string) => {
        setLoading(true);
        try {
            console.log('📸 Selected stock image:', imageUrl);

            // Set the image in all relevant contexts
            setSharedImage(imageUrl);
            setCanvasImage(imageUrl);
            addToHistory(imageUrl);
            setOriginalImage(imageUrl);
            setCapturedCompositeImage(imageUrl);

            // Set editor mode to AI
            setEditorMode('ai');

            // Close modal and navigate to canvas editor
            onClose();
            router.push('/canvas-editor');
        } catch (error) {
            console.error('❌ Error loading stock image:', error);
        } finally {
            setLoading(false);
        }
    };

    return (
        <Modal
            visible={visible}
            animationType="slide"
            transparent={false}
            onRequestClose={onClose}
        >
            <View style={styles.container}>
                {/* Header */}
                <View style={styles.header}>
                    <TouchableOpacity style={styles.backButton} onPress={onClose}>
                        <MaterialIcons name="arrow-back" size={24} color="#ffffff" />
                    </TouchableOpacity>

                    <Text style={styles.headerTitle}>Adobe Stock</Text>

                    <TouchableOpacity style={styles.menuButton}>
                        <MaterialIcons name="filter-list" size={24} color="#ffffff" />
                    </TouchableOpacity>
                </View>

                {/* Image Grid */}
                <ScrollView
                    style={styles.scrollView}
                    contentContainerStyle={styles.scrollContent}
                >
                    <View style={styles.grid}>
                        {STOCK_IMAGES.map((imageUrl, index) => (
                            <TouchableOpacity
                                key={index}
                                style={styles.imageCard}
                                onPress={() => handleImageSelect(imageUrl)}
                                activeOpacity={0.8}
                            >
                                <Image
                                    source={{ uri: imageUrl }}
                                    style={styles.image}
                                    resizeMode="cover"
                                />

                                {/* Stock badge on some images */}
                                {index % 3 === 0 && (
                                    <View style={styles.stockBadge}>
                                        <MaterialIcons name="star" size={12} color="#ffffff" />
                                        <Text style={styles.stockBadgeText}>Stock</Text>
                                    </View>
                                )}
                            </TouchableOpacity>
                        ))}
                    </View>
                </ScrollView>

                {/* Loading Overlay */}
                {loading && (
                    <View style={styles.loadingOverlay}>
                        <ActivityIndicator size="large" color="#31a8ff" />
                        <Text style={styles.loadingText}>Loading image...</Text>
                    </View>
                )}
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#1a1a1a',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 16,
        paddingVertical: 12,
        paddingTop: 50,
        backgroundColor: '#0d1117',
        borderBottomWidth: 1,
        borderBottomColor: '#30363d',
    },
    backButton: {
        padding: 8,
        borderRadius: 8,
        backgroundColor: 'rgba(255, 255, 255, 0.1)',
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: '600',
        color: '#ffffff',
    },
    menuButton: {
        padding: 8,
        borderRadius: 8,
        backgroundColor: 'rgba(255, 255, 255, 0.1)',
    },
    scrollView: {
        flex: 1,
    },
    scrollContent: {
        padding: 12,
    },
    grid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'space-between',
    },
    imageCard: {
        width: '48%',
        aspectRatio: 0.75,
        marginBottom: 12,
        borderRadius: 12,
        overflow: 'hidden',
        backgroundColor: '#2d2d2d',
        position: 'relative',
    },
    image: {
        width: '100%',
        height: '100%',
    },
    stockBadge: {
        position: 'absolute',
        bottom: 8,
        left: 8,
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#31a8ff',
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 12,
        gap: 4,
    },
    stockBadgeText: {
        color: '#ffffff',
        fontSize: 10,
        fontWeight: '600',
    },
    loadingOverlay: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.7)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    loadingText: {
        color: '#ffffff',
        marginTop: 12,
        fontSize: 16,
    },
});
