import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, useColorScheme, View } from 'react-native';

interface LayerThumbnailProps {
    imageUri: string;
    layerCount: number;
    onPress: () => void;
    disabled?: boolean;
}

export default function LayerThumbnail({
    imageUri,
    layerCount,
    onPress,
    disabled = false
}: LayerThumbnailProps) {
    const colorScheme = useColorScheme();
    const isDarkMode = colorScheme === 'dark';

    return (
        <View style={styles.container}>
            {/* Arrow Button Above */}
            <TouchableOpacity
                style={[
                    styles.arrowButton,
                    isDarkMode ? styles.arrowButtonDark : styles.arrowButtonLight
                ]}
                onPress={onPress}
                disabled={disabled}
                activeOpacity={0.8}
            >
                <MaterialIcons
                    name="arrow-upward"
                    size={20}
                    color="#ffffff"
                />
            </TouchableOpacity>

            {/* Thumbnail Container Below */}
            <TouchableOpacity
                style={[
                    styles.thumbnailContainer,
                    isDarkMode ? styles.thumbnailContainerDark : styles.thumbnailContainerLight
                ]}
                onPress={onPress}
                disabled={disabled}
                activeOpacity={0.8}
            >
                {/* Thumbnail Image */}
                <View style={styles.imageWrapper}>
                    <Image
                        source={{ uri: imageUri }}
                        style={styles.thumbnailImage}
                        resizeMode="cover"
                    />
                </View>

                {/* Layer Count Badge */}
                {layerCount > 0 && (
                    <View style={styles.layerCountBadge}>
                        <MaterialIcons name="layers" size={12} color="#ffffff" />
                        <Text style={styles.layerCountText}>{layerCount}</Text>
                    </View>
                )}
            </TouchableOpacity>

            {/* Label */}
            <Text style={[
                styles.label,
                isDarkMode ? styles.labelDark : styles.labelLight
            ]}>
                Layers
            </Text>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        alignItems: 'center',
        gap: 8,
        borderRadius: 16,
    },
    arrowButton: {
        width: 32,
        height: 32,
        borderRadius: 16,
        justifyContent: 'center',
        alignItems: 'center',
        elevation: 3,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.3,
        shadowRadius: 3,
    },
    arrowButtonLight: {
        backgroundColor: 'rgba(0,0,0,0.5)',
    },
    arrowButtonDark: {
        backgroundColor: 'rgba(0,0,0,0.5)',
    },
    thumbnailContainer: {
        borderRadius: 8,
        overflow: 'hidden',
        elevation: 4,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.25,
        shadowRadius: 4,
    },
    thumbnailContainerLight: {
        backgroundColor: '#ffffff',
        borderWidth: 1,
        borderColor: '#e0e0e0',
    },
    thumbnailContainerDark: {
        backgroundColor: '#2a2a2a',
        borderWidth: 1,
        borderColor: '#404040',
    },
    imageWrapper: {
        width: 60,
        height: 60,
        position: 'relative',
    },
    thumbnailImage: {
        width: '100%',
        height: '100%',
    },
    layerCountBadge: {
        position: 'absolute',
        top: 4,
        left: 4,
        backgroundColor: 'rgba(0, 0, 0, 0.7)',
        borderRadius: 10,
        paddingHorizontal: 6,
        paddingVertical: 2,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 2,
    },
    layerCountText: {
        color: '#ffffff',
        fontSize: 10,
        fontWeight: '600',
    },
    label: {
        fontSize: 11,
        fontWeight: '500',
    },
    labelLight: {
        color: '#000000',
    },
    labelDark: {
        color: '#ffffff',
    },
});
