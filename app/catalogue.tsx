import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
    Dimensions,
    Image,
    Modal,
    PanResponder,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    TouchableWithoutFeedback,
    View
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

export default function CatalogueScreen() {
    const router = useRouter();
    const params = useLocalSearchParams<{ images?: string }>();
    const [currentImageIndex, setCurrentImageIndex] = useState(0);
    const [showExitModal, setShowExitModal] = useState(false);

    // Parse images from params (comma-separated URIs)
    const images: string[] = params.images ? params.images.split(',') : [];

    const handleBack = () => {
        setShowExitModal(true);
    };

    const handleExitConfirm = () => {
        router.back();
    };

    const handleExitCancel = () => {
        setShowExitModal(false);
    };

    // Pan responder for swipe gestures
    const panResponder = React.useRef(
        PanResponder.create({
            onStartShouldSetPanResponder: () => true,
            onMoveShouldSetPanResponder: () => true,
            onPanResponderRelease: (evt, gestureState) => {
                const { dx } = gestureState;
                const swipeThreshold = 50;

                if (Math.abs(dx) > swipeThreshold) {
                    if (dx > 0 && currentImageIndex > 0) {
                        // Swipe right - previous image
                        setCurrentImageIndex(prev => prev - 1);
                    } else if (dx < 0 && currentImageIndex < images.length - 1) {
                        // Swipe left - next image
                        setCurrentImageIndex(prev => prev + 1);
                    }
                }
            },
        })
    ).current;

    const currentImage = images[currentImageIndex];

    return (
        <SafeAreaView style={styles.container} edges={['top']}>
            <StatusBar style="light" />

            {/* Top Navigation Bar */}
            <View style={styles.topNavBar}>
                <View style={styles.topNavLeft}>
                    <TouchableOpacity onPress={handleBack} style={styles.navButton}>
                        <Ionicons name="arrow-back" size={24} color="#ffffff" />
                    </TouchableOpacity>
                    <Text style={styles.topNavTitle}>Catalogue</Text>
                </View>
                <View style={styles.topNavRight}>
                    <TouchableOpacity style={styles.navButton} disabled>
                        <MaterialIcons name="undo" size={24} color="#666" />
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.navButton} disabled>
                        <MaterialIcons name="redo" size={24} color="#666" />
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.navButton} disabled>
                        <MaterialIcons name="content-copy" size={24} color="#666" />
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.navButton} disabled>
                        <Ionicons name="share-outline" size={24} color="#666" />
                    </TouchableOpacity>
                </View>
            </View>

            {/* Main Image Display Area */}
            <View style={styles.imageContainer} {...(images.length > 1 ? panResponder.panHandlers : {})}>
                {currentImage ? (
                    <>
                        <Image
                            source={{ uri: currentImage }}
                            style={styles.mainImage}
                            resizeMode="contain"
                        />
                        {/* Target Image Label */}
                        <View style={styles.targetImageLabel}>
                            <Text style={styles.targetImageLabelText}>Target Image</Text>
                        </View>
                        {/* Image Counter */}
                        {images.length > 1 && (
                            <View style={styles.imageCounter}>
                                <TouchableOpacity
                                    style={styles.counterButton}
                                    disabled={currentImageIndex === 0}
                                    onPress={() => setCurrentImageIndex(Math.max(0, currentImageIndex - 1))}
                                >
                                    <Ionicons
                                        name="chevron-up"
                                        size={20}
                                        color={currentImageIndex === 0 ? '#666' : '#ffffff'}
                                    />
                                </TouchableOpacity>
                                {currentImageIndex < images.length - 1 && (
                                    <Image
                                        source={{ uri: images[currentImageIndex + 1] }}
                                        style={styles.thumbnailImage}
                                        resizeMode="cover"
                                    />
                                )}
                            </View>
                        )}
                    </>
                ) : (
                    <View style={styles.placeholderContainer}>
                        <Text style={styles.placeholderText}>No images selected</Text>
                    </View>
                )}
            </View>

            {/* Generate Button */}
            <View style={styles.generateButtonContainer}>
                <TouchableOpacity style={styles.generateButton} disabled>
                    <Text style={styles.generateButtonText}>Generate</Text>
                </TouchableOpacity>
            </View>

            {/* Bottom Input Bar */}
            <View style={styles.bottomBar}>
                <View style={styles.inputBar}>
                    <TouchableOpacity style={styles.inputIcon} disabled>
                        <Ionicons name="add" size={24} color="#666" />
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.inputIcon} disabled>
                        <Ionicons name="mic-outline" size={24} color="#666" />
                    </TouchableOpacity>
                    <Text style={styles.inputPlaceholder}>Type or say what you want to do?</Text>
                </View>
                <View style={styles.toolIcons}>
                    <TouchableOpacity style={styles.toolIcon} disabled>
                        <View style={styles.toolIconContainer}>
                            <Ionicons name="bulb-outline" size={20} color="#666" />
                            <View style={styles.badge}>
                                <Text style={styles.badgeText}>3</Text>
                            </View>
                        </View>
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.toolIcon} disabled>
                        <MaterialIcons name="crop-free" size={20} color="#666" />
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.toolIcon} disabled>
                        <Ionicons name="sparkles-outline" size={20} color="#666" />
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.toolIcon} disabled>
                        <MaterialIcons name="folder-arrow-right" size={20} color="#666" />
                    </TouchableOpacity>
                    <TouchableOpacity style={styles.toolIcon} disabled>
                        <MaterialIcons name="build" size={20} color="#666" />
                    </TouchableOpacity>
                </View>
            </View>

            {/* Exit Confirmation Modal */}
            <Modal
                visible={showExitModal}
                transparent
                animationType="fade"
                onRequestClose={handleExitCancel}
            >
                <TouchableWithoutFeedback onPress={handleExitCancel}>
                    <View style={styles.modalOverlay}>
                        <TouchableWithoutFeedback onPress={(e) => e.stopPropagation()}>
                            <View style={styles.exitModalContainer}>
                                <Text style={styles.exitModalText}>Do you want to exit catalogue?</Text>
                                <View style={styles.exitModalButtons}>
                                    <TouchableOpacity
                                        style={styles.exitModalButtonNo}
                                        onPress={handleExitCancel}
                                        activeOpacity={0.8}
                                    >
                                        <Text style={styles.exitModalButtonNoText}>NO</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        style={styles.exitModalButtonYes}
                                        onPress={handleExitConfirm}
                                        activeOpacity={0.8}
                                    >
                                        <Text style={styles.exitModalButtonYesText}>Yes</Text>
                                    </TouchableOpacity>
                                </View>
                            </View>
                        </TouchableWithoutFeedback>
                    </View>
                </TouchableWithoutFeedback>
            </Modal>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#000000',
    },
    topNavBar: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 16,
        paddingVertical: 12,
        backgroundColor: '#1a1a1a',
        borderBottomWidth: 1,
        borderBottomColor: 'rgba(255, 255, 255, 0.1)',
    },
    topNavLeft: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    topNavRight: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    navButton: {
        padding: 4,
    },
    topNavTitle: {
        fontSize: 18,
        fontWeight: '600',
        color: '#ffffff',
    },
    imageContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        backgroundColor: '#000000',
        position: 'relative',
    },
    mainImage: {
        width: SCREEN_WIDTH,
        height: '100%',
    },
    targetImageLabel: {
        position: 'absolute',
        top: 20,
        left: 20,
        backgroundColor: 'rgba(0, 0, 0, 0.6)',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 8,
    },
    targetImageLabelText: {
        color: '#ffffff',
        fontSize: 12,
        fontWeight: '600',
    },
    imageCounter: {
        position: 'absolute',
        bottom: 100,
        right: 20,
        alignItems: 'center',
        gap: 8,
    },
    counterButton: {
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: 'rgba(0, 0, 0, 0.6)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    thumbnailImage: {
        width: 50,
        height: 50,
        borderRadius: 25,
        borderWidth: 2,
        borderColor: '#ffffff',
    },
    placeholderContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    placeholderText: {
        color: '#666',
        fontSize: 16,
    },
    generateButtonContainer: {
        paddingHorizontal: 20,
        paddingVertical: 16,
        alignItems: 'center',
    },
    generateButton: {
        width: '100%',
        maxWidth: 300,
        paddingVertical: 14,
        backgroundColor: '#1a1a1a',
        borderRadius: 12,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.2)',
        alignItems: 'center',
    },
    generateButtonText: {
        color: '#ffffff',
        fontSize: 16,
        fontWeight: '600',
    },
    bottomBar: {
        backgroundColor: '#1a1a1a',
        paddingHorizontal: 16,
        paddingVertical: 12,
        borderTopWidth: 1,
        borderTopColor: 'rgba(255, 255, 255, 0.1)',
    },
    inputBar: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#0f0f0f',
        borderRadius: 12,
        paddingHorizontal: 12,
        paddingVertical: 10,
        marginBottom: 12,
        gap: 12,
    },
    inputIcon: {
        padding: 4,
    },
    inputPlaceholder: {
        flex: 1,
        color: '#666',
        fontSize: 14,
    },
    toolIcons: {
        flexDirection: 'row',
        justifyContent: 'space-around',
        alignItems: 'center',
    },
    toolIcon: {
        padding: 8,
    },
    toolIconContainer: {
        position: 'relative',
    },
    badge: {
        position: 'absolute',
        top: -4,
        right: -4,
        width: 16,
        height: 16,
        borderRadius: 8,
        backgroundColor: '#31a8ff',
        justifyContent: 'center',
        alignItems: 'center',
    },
    badgeText: {
        color: '#ffffff',
        fontSize: 10,
        fontWeight: '600',
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.7)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
    },
    exitModalContainer: {
        backgroundColor: '#1a1a1a',
        borderRadius: 16,
        padding: 24,
        width: '100%',
        maxWidth: 400,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.1)',
    },
    exitModalText: {
        color: '#ffffff',
        fontSize: 18,
        fontWeight: '600',
        textAlign: 'center',
        marginBottom: 24,
    },
    exitModalButtons: {
        flexDirection: 'row',
        gap: 12,
    },
    exitModalButtonNo: {
        flex: 1,
        paddingVertical: 14,
        borderRadius: 8,
        borderWidth: 1,
        borderColor: '#ffffff',
        alignItems: 'center',
    },
    exitModalButtonNoText: {
        color: '#ff4444',
        fontSize: 16,
        fontWeight: '600',
    },
    exitModalButtonYes: {
        flex: 1,
        paddingVertical: 14,
        borderRadius: 8,
        backgroundColor: '#ff4444',
        alignItems: 'center',
    },
    exitModalButtonYesText: {
        color: '#ffffff',
        fontSize: 16,
        fontWeight: '600',
    },
});

