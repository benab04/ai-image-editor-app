import React, { useState } from 'react';
import {
    Dimensions,
    Modal,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';

// Only import Skia on native platforms (it doesn't work on web)
let Canvas: any, ColorMatrix: any, Image: any, useCanvasRef: any, useImage: any;
if (Platform.OS !== 'web') {
    const skia = require('@shopify/react-native-skia');
    Canvas = skia.Canvas;
    ColorMatrix = skia.ColorMatrix;
    Image = skia.Image;
    useCanvasRef = skia.useCanvasRef;
    useImage = skia.useImage;
}

const { width: screenWidth } = Dimensions.get('window');

interface Filter {
    id: string;
    name: string;
    matrix: number[];
}

const filters: Filter[] = [
    {
        id: 'original',
        name: 'Original',
        matrix: [
            1, 0, 0, 0, 0,
            0, 1, 0, 0, 0,
            0, 0, 1, 0, 0,
            0, 0, 0, 1, 0
        ]
    },
    {
        id: 'grayscale',
        name: 'B&W',
        matrix: [
            0.21, 0.72, 0.07, 0, 0,
            0.21, 0.72, 0.07, 0, 0,
            0.21, 0.72, 0.07, 0, 0,
            0, 0, 0, 1, 0
        ]
    },
    {
        id: 'sepia',
        name: 'Sepia',
        matrix: [
            0.393, 0.769, 0.189, 0, 0,
            0.349, 0.686, 0.168, 0, 0,
            0.272, 0.534, 0.131, 0, 0,
            0, 0, 0, 1, 0
        ]
    },
    {
        id: 'vintage',
        name: 'Vintage',
        matrix: [
            0.9, 0.5, 0.1, 0, 0.15,
            0.3, 0.8, 0.1, 0, 0.10,
            0.2, 0.3, 0.5, 0, 0.08,
            0, 0, 0, 1, 0
        ]
    },
    {
        id: 'cool',
        name: 'Cool',
        matrix: [
            0.8, 0, 0, 0, 0,
            0, 0.9, 0, 0, 0,
            0, 0, 1.2, 0, 0,
            0, 0, 0, 1, 0
        ]
    },
    {
        id: 'warm',
        name: 'Warm',
        matrix: [
            1.1, 0, 0, 0, 0.05,
            0, 1.0, 0, 0, 0,
            0, 0, 0.9, 0, 0,
            0, 0, 0, 1, 0
        ]
    },
    {
        id: 'dramatic',
        name: 'Dramatic',
        matrix: [
            1.3, 0, 0, 0, 0,
            0, 1.3, 0, 0, 0,
            0, 0, 1.3, 0, 0,
            0, 0, 0, 1, -0.2
        ]
    },
    {
        id: 'vivid',
        name: 'Vivid',
        matrix: [
            1.3, 0, 0, 0, 0,
            0, 1.3, 0, 0, 0,
            0, 0, 1.3, 0, 0,
            0, 0, 0, 1, 0
        ]
    },
    {
        id: 'polaroid',
        name: 'Polaroid',
        matrix: [
            1.438, -0.062, -0.062, 0, 0,
            -0.122, 1.378, -0.122, 0, 0,
            -0.016, -0.016, 1.483, 0, 0,
            0, 0, 0, 1, 0
        ]
    },
    {
        id: 'faded',
        name: 'Faded',
        matrix: [
            0.9, 0, 0, 0, 0.1,
            0, 0.9, 0, 0, 0.1,
            0, 0, 0.9, 0, 0.1,
            0, 0, 0, 0.85, 0
        ]
    },
    {
        id: 'contrast',
        name: 'Contrast',
        matrix: [
            1.2, 0, 0, 0, -0.1,
            0, 1.2, 0, 0, -0.1,
            0, 0, 1.2, 0, -0.1,
            0, 0, 0, 1, 0
        ]
    },
    {
        id: 'invert',
        name: 'Invert',
        matrix: [
            -1, 0, 0, 0, 1,
            0, -1, 0, 0, 1,
            0, 0, -1, 0, 1,
            0, 0, 0, 1, 0
        ]
    },
];

interface FiltersModalProps {
    visible: boolean;
    onClose: () => void;
    imageUri: string;
    onFilterSelect: (filterId: string) => void;
    onFilterApply?: (filteredImageUri: string) => void;
}

export default function FiltersModal({
    visible,
    onClose,
    imageUri,
    onFilterSelect,
    onFilterApply,
}: FiltersModalProps) {
    const [selectedFilter, setSelectedFilter] = useState<string>('original');

    // Only use Skia hooks on native platforms
    const image = Platform.OS !== 'web' && useImage ? useImage(imageUri) : null;
    const canvasRef = Platform.OS !== 'web' && useCanvasRef ? useCanvasRef() : { current: null };

    const handleSave = async () => {
        // Only apply filter if a filter other than original is selected
        if (selectedFilter !== 'original' && onFilterApply) {
            try {
                // Wait a bit to ensure canvas is rendered
                await new Promise(resolve => setTimeout(resolve, 100));

                if (canvasRef.current) {
                    const snapshot = canvasRef.current.makeImageSnapshot();
                    if (snapshot) {
                        const base64 = snapshot.encodeToBase64();
                        const dataUri = `data:image/png;base64,${base64}`;
                        console.log('🎨 Filter applied, sending filtered image to canvas');
                        onFilterApply(dataUri);
                    }
                }
            } catch (error) {
                console.error('❌ Error capturing filtered image:', error);
            }
        } else {
            console.log('🎨 No filter selected or original filter, closing without changes');
        }
        onClose();
    };

    const handleFilterPress = (filterId: string) => {
        setSelectedFilter(filterId);
        onFilterSelect(filterId);
    };

    const getFilterMatrix = (filterId: string): number[] => {
        const filter = filters.find(f => f.id === filterId);
        return filter ? filter.matrix : filters[0].matrix;
    };

    const renderFilteredImage = (filterId: string, width: number, height: number) => {
        // On web, show a placeholder message since Skia doesn't work
        if (Platform.OS === 'web') {
            return (
                <View style={{ width, height, backgroundColor: '#000', justifyContent: 'center', alignItems: 'center' }}>
                    <Text style={{ color: '#fff' }}>Filters not available on web</Text>
                </View>
            );
        }

        if (!image || !Canvas || !Image || !ColorMatrix) {
            return <View style={{ width, height, backgroundColor: '#000' }} />;
        }

        const matrix = getFilterMatrix(filterId);

        return (
            <Canvas ref={canvasRef} style={{ width, height }}>
                <Image
                    image={image}
                    x={0}
                    y={0}
                    width={width}
                    height={height}
                    fit="contain"
                >
                    <ColorMatrix matrix={matrix} />
                </Image>
            </Canvas>
        );
    };

    return (
        <Modal
            visible={visible}
            transparent
            animationType="slide"
            onRequestClose={onClose}
        >
            <View style={styles.modalContainer}>
                {/* Header */}
                <View style={styles.header}>
                    <View style={{ flex: 1 }} />
                    <TouchableOpacity
                        style={styles.saveButton}
                        onPress={handleSave}
                    >
                        <Text style={styles.saveText}>Save</Text>
                    </TouchableOpacity>
                </View>

                {/* Main Image Preview */}
                <View style={styles.imagePreviewContainer}>
                    {renderFilteredImage(selectedFilter, screenWidth - 32, 500)}
                </View>

                {/* Filters Scroll View */}
                <View style={styles.filtersContainer}>
                    <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.filtersScrollContent}
                    >
                        {filters.map((filter) => (
                            <TouchableOpacity
                                key={filter.id}
                                style={[
                                    styles.filterItem,
                                    selectedFilter === filter.id && styles.filterItemSelected,
                                ]}
                                onPress={() => handleFilterPress(filter.id)}
                                activeOpacity={0.7}
                            >
                                <View style={[
                                    styles.filterPreviewContainer,
                                    selectedFilter === filter.id && styles.filterPreviewSelected,
                                ]}>
                                    {renderFilteredImage(filter.id, 80, 80)}
                                </View>
                                <Text
                                    style={[
                                        styles.filterName,
                                        selectedFilter === filter.id && styles.filterNameSelected,
                                    ]}
                                >
                                    {filter.name}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </ScrollView>
                </View>
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    modalContainer: {
        flex: 1,
        backgroundColor: '#000000',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'flex-end',
        paddingHorizontal: 16,
        paddingVertical: 12,
        paddingTop: 50,
    },
    saveButton: {
        paddingHorizontal: 16,
        paddingVertical: 8,
    },
    saveText: {
        color: '#ffffff',
        fontSize: 18,
        fontWeight: '600',
    },
    imagePreviewContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        paddingHorizontal: 16,
    },
    mainImage: {
        width: screenWidth - 32,
        height: '100%',
    },
    filtersContainer: {
        height: 140,
        backgroundColor: '#1a1a1a',
        borderTopWidth: 1,
        borderTopColor: '#333333',
    },
    filtersScrollContent: {
        paddingHorizontal: 16,
        paddingVertical: 12,
        gap: 12,
    },
    filterItem: {
        alignItems: 'center',
        marginRight: 12,
    },
    filterItemSelected: {
        // Selected state handled by border on preview
    },
    filterPreviewContainer: {
        width: 80,
        height: 80,
        borderRadius: 8,
        overflow: 'hidden',
        borderWidth: 2,
        borderColor: 'transparent',
    },
    filterPreviewSelected: {
        borderColor: '#ffffff',
    },
    filterPreview: {
        width: '100%',
        height: '100%',
    },
    filterName: {
        color: '#999999',
        fontSize: 12,
        marginTop: 6,
        textAlign: 'center',
    },
    filterNameSelected: {
        color: '#ffffff',
        fontWeight: '600',
    },
});
