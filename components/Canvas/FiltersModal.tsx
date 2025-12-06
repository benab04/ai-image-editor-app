import React, { useEffect, useState } from 'react';
import {
    Dimensions,
    Image,
    Modal,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';

// Only import Skia on native platforms (it doesn't work on web)
let Canvas: any, ColorMatrix: any, SkiaImage: any, useCanvasRef: any, useImage: any;
if (Platform.OS !== 'web') {
    try {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const skia = require('@shopify/react-native-skia');
        Canvas = skia.Canvas;
        ColorMatrix = skia.ColorMatrix;
        SkiaImage = skia.Image;
        useCanvasRef = skia.useCanvasRef;
        useImage = skia.useImage;
    } catch {
        // Skia not available
    }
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
    const [filteredImageUri, setFilteredImageUri] = useState<string | null>(null);

    // Always call hooks (React requirement), but only use on native
    // Use a no-op function if hooks don't exist
    const safeUseImage = useImage || (() => null);
    const safeUseCanvasRef = useCanvasRef || (() => ({ current: null }));
    
    const skiaImage = Platform.OS !== 'web' ? safeUseImage(imageUri) : null;
    const skiaCanvasRef = Platform.OS !== 'web' ? safeUseCanvasRef() : { current: null };

    // Apply filter on web using Canvas API
    const applyFilterWeb = async (filterId: string, imageUri: string): Promise<string> => {
        if (Platform.OS !== 'web' || typeof window === 'undefined') {
            return imageUri;
        }

        return new Promise((resolve, reject) => {
            const img = new (window as any).Image();
            img.crossOrigin = 'anonymous';
            
            img.onload = () => {
                try {
                    const canvas = (document as any).createElement('canvas');
                    canvas.width = img.width;
                    canvas.height = img.height;
                    const ctx = canvas.getContext('2d');
                    
                    if (!ctx) {
                        reject(new Error('Could not get canvas context'));
                        return;
                    }
                    
                    ctx.drawImage(img, 0, 0);
                    
                    if (filterId !== 'original') {
                        const matrix = getFilterMatrix(filterId);
                        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                        const data = imageData.data;
                        
                        // Apply color matrix to each pixel
                        for (let i = 0; i < data.length; i += 4) {
                            const r = data[i] / 255;
                            const g = data[i + 1] / 255;
                            const b = data[i + 2] / 255;
                            const a = data[i + 3] / 255;
                            
                            // Apply matrix transformation (normalized 0-1 range)
                            const newR = Math.max(0, Math.min(1, 
                                r * matrix[0] + g * matrix[1] + b * matrix[2] + a * matrix[3] + matrix[4]
                            ));
                            const newG = Math.max(0, Math.min(1,
                                r * matrix[5] + g * matrix[6] + b * matrix[7] + a * matrix[8] + matrix[9]
                            ));
                            const newB = Math.max(0, Math.min(1,
                                r * matrix[10] + g * matrix[11] + b * matrix[12] + a * matrix[13] + matrix[14]
                            ));
                            const newA = Math.max(0, Math.min(1,
                                r * matrix[15] + g * matrix[16] + b * matrix[17] + a * matrix[18] + matrix[19]
                            ));
                            
                            data[i] = Math.round(newR * 255);
                            data[i + 1] = Math.round(newG * 255);
                            data[i + 2] = Math.round(newB * 255);
                            data[i + 3] = Math.round(newA * 255);
                        }
                        
                        ctx.putImageData(imageData, 0, 0);
                    }
                    
                    const dataUri = canvas.toDataURL('image/png');
                    if (!dataUri || dataUri.length < 100) {
                        reject(new Error('Failed to generate data URI from canvas'));
                        return;
                    }
                    console.log('✅ Generated filtered image data URI, length:', dataUri.length);
                    resolve(dataUri);
                } catch (error) {
                    reject(error);
                }
            };
            
            img.onerror = () => reject(new Error('Failed to load image'));
            img.src = imageUri;
        });
    };

    // Update filtered image when filter changes (web only)
    useEffect(() => {
        if (Platform.OS === 'web' && visible && imageUri) {
            let cancelled = false;
            
            const processFilter = async () => {
                try {
                    if (selectedFilter === 'original') {
                        setFilteredImageUri(imageUri);
                        return;
                    }
                    
                    const uri = await applyFilterWeb(selectedFilter, imageUri);
                    if (!cancelled && uri) {
                        console.log('✅ Filter processed, URI length:', uri.length);
                        setFilteredImageUri(uri);
                    } else if (!cancelled) {
                        console.warn('⚠️ Filter processing returned empty URI');
                        setFilteredImageUri(imageUri);
                    }
                } catch (error) {
                    if (!cancelled) {
                        console.error('❌ Error applying filter on web:', error);
                        setFilteredImageUri(imageUri);
                    }
                }
            };
            
            processFilter();
            
            return () => {
                cancelled = true;
            };
        } else if (!visible) {
            // Reset when modal closes
            setFilteredImageUri(null);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedFilter, imageUri, visible]);

    const handleSave = async () => {
        // Only apply filter if a filter other than original is selected
        if (selectedFilter !== 'original' && onFilterApply) {
            try {
                let finalFilteredUri: string | null = null;
                
                if (Platform.OS === 'web') {
                    // On web, use the pre-computed filtered image
                    if (filteredImageUri && filteredImageUri !== imageUri) {
                        console.log('🎨 Filter applied (web), using pre-computed filtered image');
                        finalFilteredUri = filteredImageUri;
                    } else {
                        // Fallback: apply filter now
                        console.log('🎨 Filter applied (web), computing filter now');
                        finalFilteredUri = await applyFilterWeb(selectedFilter, imageUri);
                    }
                } else {
                    // On native, use Skia
                    await new Promise(resolve => setTimeout(resolve, 200));

                    if (skiaCanvasRef.current) {
                        const snapshot = skiaCanvasRef.current.makeImageSnapshot();
                        if (snapshot) {
                            const base64 = snapshot.encodeToBase64();
                            finalFilteredUri = `data:image/png;base64,${base64}`;
                            console.log('🎨 Filter applied (native), sending filtered image to canvas');
                        } else {
                            console.error('❌ Failed to create snapshot from Skia canvas');
                        }
                    } else {
                        console.error('❌ Skia canvas ref not available');
                    }
                }
                
                if (finalFilteredUri && finalFilteredUri.length > 0) {
                    console.log('✅ Filtered image ready, applying to canvas');
                    console.log('📸 Filtered URI length:', finalFilteredUri.length);
                    console.log('📸 Filtered URI preview:', finalFilteredUri.substring(0, 50));
                    onFilterApply(finalFilteredUri);
                } else {
                    console.error('❌ No filtered image URI available or empty');
                    // Don't close modal if filter failed
                    return;
                }
            } catch (error) {
                console.error('❌ Error capturing filtered image:', error);
                // Don't close modal if filter failed
                return;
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

    const renderFilteredImage = (filterId: string, width: number, height: number, isThumbnail: boolean = false) => {
        // On web, use React Native Image with filtered URI
        if (Platform.OS === 'web') {
            // For thumbnails, show original (they're just previews)
            // For main preview, show filtered image if it's the selected filter
            const displayUri = filterId === 'original' 
                ? imageUri 
                : (!isThumbnail && filterId === selectedFilter && filteredImageUri) 
                    ? filteredImageUri 
                    : imageUri; // Show original for thumbnails or while processing
            
            return (
                <Image
                    source={{ uri: displayUri }}
                    style={{ width, height, resizeMode: 'contain' }}
                />
            );
        }

        // On native, use Skia
        if (!skiaImage || !Canvas || !SkiaImage || !ColorMatrix) {
            return <View style={{ width, height, backgroundColor: '#000' }} />;
        }

        const matrix = getFilterMatrix(filterId);

        return (
            <Canvas ref={skiaCanvasRef} style={{ width, height }}>
                <SkiaImage
                    image={skiaImage}
                    x={0}
                    y={0}
                    width={width}
                    height={height}
                    fit="contain"
                >
                    <ColorMatrix matrix={matrix} />
                </SkiaImage>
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
                                    {renderFilteredImage(filter.id, 80, 80, true)}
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
