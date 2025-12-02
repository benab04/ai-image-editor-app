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
    TextInput,
    TouchableOpacity,
    View
} from 'react-native';
import { useDoodle } from '../../contexts/DoodleContext';
import { useEditor } from '../../contexts/EditorContext';
import { useImage } from '../../contexts/ImageContext';

interface AdobeStockModalProps {
    visible: boolean;
    onClose: () => void;
    onImageSelect?: (imageUrl: string) => void;
}

// Categorized stock images
const STOCK_CATEGORIES = [
    {
        name: 'Food',
        images: [
            'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=400',
            'https://images.unsplash.com/photo-1567620905732-2d1ec7ab7445?w=400',
            'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?w=400',
            'https://images.unsplash.com/photo-1540189549336-e6e99c3679fe?w=400',
            'https://images.unsplash.com/photo-1555939594-58d7cb561ad1?w=400',
            'https://images.unsplash.com/photo-1565958011703-44f9829ba187?w=400',
            'https://images.unsplash.com/photo-1565299507177-b0ac66763828?w=400',
            'https://images.unsplash.com/photo-1563379926898-05f4575a45d8?w=400',
        ],
    },
    {
        name: 'Technology',
        images: [
            'https://images.unsplash.com/photo-1518770660439-4636190af475?w=400',
            'https://images.unsplash.com/photo-1484417894907-623942c8ee29?w=400',
            'https://images.unsplash.com/photo-1542831371-29b0f74f9713?w=400',
            'https://images.unsplash.com/photo-1550751827-4bd374c3f58b?w=400',
            'https://images.unsplash.com/photo-1488590528505-98d2b5aba04b?w=400',
            'https://images.unsplash.com/photo-1518770660439-4636190af475?w=400',
            'https://images.unsplash.com/photo-1519389950473-47ba0277781c?w=400',
            'https://images.unsplash.com/photo-1461749280684-dccba630e2f6?w=400',
        ],
    },
    {
        name: 'Nature',
        images: [
            'https://images.unsplash.com/photo-1441974231531-c6227db76b6e?w=400',
            'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=400',
            'https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?w=400',
            'https://images.unsplash.com/photo-1472214103451-9374bd1c798e?w=400',
            'https://images.unsplash.com/photo-1426604966848-d7adac402bff?w=400',
            'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=400',
            'https://images.unsplash.com/photo-1501785888041-af3ef285b470?w=400',
            'https://images.unsplash.com/photo-1511884642898-4c92249e20b6?w=400',
        ],
    },
    {
        name: 'Textures',
        images: [
            'https://images.unsplash.com/photo-1557683316-973673baf926?w=400',
            'https://images.unsplash.com/photo-1579546929518-9e396f3cc809?w=400',
            'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400',
            'https://images.unsplash.com/photo-1553356084-58ef4a67b2a7?w=400',
            'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400',
            'https://images.unsplash.com/photo-1502139214982-d0ad755818d8?w=400',
            'https://images.unsplash.com/photo-1540206395-68808572332f?w=400',
            'https://images.unsplash.com/photo-1556228720-195a672e8a03?w=400',
        ],
    },
    {
        name: 'Portraits',
        images: [
            'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=400',
            'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400',
            'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=400',
            'https://images.unsplash.com/photo-1573497019940-1c28c88b4f3e?w=400',
            'https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=400',
            'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=400',
            'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=400',
            'https://images.unsplash.com/photo-1488426862026-3ee34a7d66df?w=400',
        ],
    },
    {
        name: 'Objects',
        images: [
            'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=400',
            'https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?w=400',
            'https://images.unsplash.com/photo-1485955900006-10f4d324d411?w=400',
            'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?w=400',
            'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=400',
            'https://images.unsplash.com/photo-1560343090-f0409e92791a?w=400',
            'https://images.unsplash.com/photo-1606813907291-d86efa9b94db?w=400',
            'https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=400',
        ],
    },
    {
        name: 'Backgrounds',
        images: [
            'https://images.unsplash.com/photo-1557682224-5b8590cd9ec5?w=400',
            'https://images.unsplash.com/photo-1557682250-33bd709cbe85?w=400',
            'https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=400',
            'https://images.unsplash.com/photo-1579546929662-711aa81148cf?w=400',
            'https://images.unsplash.com/photo-1579546929518-9e396f3cc809?w=400',
            'https://images.unsplash.com/photo-1553356084-58ef4a67b2a7?w=400',
            'https://images.unsplash.com/photo-1557683316-973673baf926?w=400',
            'https://images.unsplash.com/photo-1558591710-4b4a1ae0f04d?w=400',
        ],
    },
    {
        name: 'Abstract',
        images: [
            'https://images.unsplash.com/photo-1541701494587-cb58502866ab?w=400',
            'https://images.unsplash.com/photo-1550684848-fac1c5b4e853?w=400',
            'https://images.unsplash.com/photo-1557672172-298e090bd0f1?w=400',
            'https://images.unsplash.com/photo-1558591710-4b4a1ae0f04d?w=400',
            'https://images.unsplash.com/photo-1557682224-5b8590cd9ec5?w=400',
            'https://images.unsplash.com/photo-1553356084-58ef4a67b2a7?w=400',
            'https://images.unsplash.com/photo-1579546929518-9e396f3cc809?w=400',
            'https://images.unsplash.com/photo-1550859492-d5da9d8e45f3?w=400',
        ],
    },
];

export default function AdobeStockModal({ visible, onClose, onImageSelect }: AdobeStockModalProps) {
    const [loading, setLoading] = useState(false);
    const { setSharedImage } = useImage();
    const { setCanvasImage, addToHistory, setEditorMode } = useEditor();
    const { setOriginalImage, setCapturedCompositeImage } = useDoodle();
    const router = useRouter();

    const handleImageSelect = async (imageUrl: string) => {
        setLoading(true);
        try {
            console.log('📸 Selected stock image:', imageUrl);

            // If onImageSelect callback is provided (layer mode), use it
            if (onImageSelect) {
                onImageSelect(imageUrl);
                setLoading(false);
                return;
            }

            // Otherwise, do the full navigation flow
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

                    <Text style={styles.headerTitle}>Search Stock</Text>

                    <View style={{ width: 40 }} />
                </View>

                {/* Search Bar */}
                <View style={styles.searchContainer}>
                    <MaterialIcons name="search" size={20} color="#8b949e" />
                    <TextInput
                        style={styles.searchInput}
                        placeholder="Search free content"
                        placeholderTextColor="#8b949e"
                    />
                </View>

                {/* Categories */}
                <ScrollView
                    style={styles.scrollView}
                    contentContainerStyle={styles.scrollContent}
                >
                    {STOCK_CATEGORIES.map((category, categoryIndex) => (
                        <View key={categoryIndex} style={styles.categorySection}>
                            <View style={styles.categoryHeader}>
                                <Text style={styles.categoryTitle}>{category.name}</Text>
                                <TouchableOpacity>
                                    <Text style={styles.moreButton}>More</Text>
                                </TouchableOpacity>
                            </View>

                            <ScrollView
                                horizontal
                                showsHorizontalScrollIndicator={false}
                                style={styles.categoryScroll}
                                contentContainerStyle={styles.categoryScrollContent}
                            >
                                {category.images.map((imageUrl, imageIndex) => (
                                    <TouchableOpacity
                                        key={imageIndex}
                                        style={styles.imageCard}
                                        onPress={() => handleImageSelect(imageUrl)}
                                        activeOpacity={0.8}
                                    >
                                        <Image
                                            source={{ uri: imageUrl }}
                                            style={styles.image}
                                            resizeMode="cover"
                                        />
                                    </TouchableOpacity>
                                ))}
                            </ScrollView>
                        </View>
                    ))}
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
        paddingVertical: 16,
        paddingTop: 50,
        backgroundColor: '#1a1a1a',
        borderBottomWidth: 1,
        borderBottomColor: '#2a2a2a',
    },
    backButton: {
        padding: 8,
    },
    headerTitle: {
        fontSize: 18,
        fontWeight: '600',
        color: '#ffffff',
    },
    searchContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#2a2a2a',
        marginHorizontal: 16,
        marginVertical: 12,
        paddingHorizontal: 12,
        paddingVertical: 10,
        borderRadius: 8,
        gap: 8,
    },
    searchInput: {
        flex: 1,
        fontSize: 16,
        color: '#ffffff',
        padding: 0,
    },
    scrollView: {
        flex: 1,
    },
    scrollContent: {
        paddingBottom: 20,
    },
    categorySection: {
        marginBottom: 24,
    },
    categoryHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 16,
        marginBottom: 12,
    },
    categoryTitle: {
        fontSize: 18,
        fontWeight: '600',
        color: '#ffffff',
    },
    moreButton: {
        fontSize: 14,
        color: '#31a8ff',
        fontWeight: '500',
    },
    categoryScroll: {
        paddingLeft: 16,
    },
    categoryScrollContent: {
        paddingRight: 16,
        gap: 12,
    },
    imageCard: {
        width: 160,
        height: 200,
        borderRadius: 8,
        overflow: 'hidden',
        backgroundColor: '#2a2a2a',
    },
    image: {
        width: '100%',
        height: '100%',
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
