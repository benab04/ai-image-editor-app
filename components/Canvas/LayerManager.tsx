import { MaterialIcons } from '@expo/vector-icons';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import React, { useRef, useState } from 'react';
import {
    Animated,
    Dimensions,
    GestureResponderEvent,
    Image,
    Modal,
    PanResponder,
    PanResponderGestureState,
    PanResponderInstance,
    StyleSheet,
    Text,
    TouchableOpacity,
    View
} from 'react-native';
import AdobeStockModal from '../HomePage/AdobeStockModal';

const SCREEN_HEIGHT = Dimensions.get('window').height;
const SCREEN_WIDTH = Dimensions.get('window').width;
const MAX_LAYERS = 3;
const LONG_PRESS_DURATION = 1500;
const DOUBLE_TAP_DELAY = 300;

export interface Layer {
    id: string;
    uri: string;
    name: string;
    visible: boolean;
    opacity: number;
    order: number;
}

interface LayerManagerProps {
    layers: Layer[];
    currentLayerIndex: number;
    onLayersChange: (layers: Layer[]) => void;
    onLayerSelect: (index: number) => void;
    onAddLayer: (uri: string, name: string) => void;
    visible: boolean;
    canvasImage?: string | null;
    onUndo?: () => void;
    onRedo?: () => void;
    canUndo?: boolean;
    canRedo?: boolean;
}

export default function LayerManager({
    layers,
    currentLayerIndex,
    onLayersChange,
    onLayerSelect,
    onAddLayer,
    visible,
    canvasImage,
    onUndo,
    onRedo,
    canUndo,
    canRedo,
}: LayerManagerProps) {
    const [showAddOptions, setShowAddOptions] = useState(false);
    const [showLayerActions, setShowLayerActions] = useState(false);
    const [selectedLayerForActions, setSelectedLayerForActions] = useState<number | null>(null);
    const [draggedLayerIndex, setDraggedLayerIndex] = useState<number | null>(null);
    const [showAdobeStockModal, setShowAdobeStockModal] = useState(false);
    const [layerDragY, setLayerDragY] = useState(0);
    const longPressLayerTimer = useRef<NodeJS.Timeout | null>(null);
    const lastTapRef = useRef<number>(0);
    const [showCropView, setShowCropView] = useState(false);
    const [tempImageUri, setTempImageUri] = useState<string | null>(null);
    const [imageSize, setImageSize] = useState({ width: 0, height: 0 });
    const [displaySize, setDisplaySize] = useState({ width: 0, height: 0 });
    const [crop, setCrop] = useState({ left: 10, top: 10, right: 300, bottom: 300 });
    const [isDraggingLayers, setIsDraggingLayers] = useState(false);
    const [visibleLayersForDrag, setVisibleLayersForDrag] = useState<{ top: number | null; bottom: number | null }>({ top: null, bottom: null });

    // Custom alert states
    const [alertConfig, setAlertConfig] = useState<{
        visible: boolean;
        title: string;
        message: string;
        buttons: { text: string; onPress?: () => void; style?: 'cancel' | 'destructive' | 'default' }[];
    }>({ visible: false, title: '', message: '', buttons: [] });

    // Clamp crop values
    const clampCrop = (c: typeof crop) => {
        const minSize = 50;
        let { left, top, right, bottom } = c;
        left = Math.max(0, Math.min(left, displaySize.width - minSize));
        right = Math.max(minSize, Math.min(right, displaySize.width));
        top = Math.max(0, Math.min(top, displaySize.height - minSize));
        bottom = Math.max(minSize, Math.min(bottom, displaySize.height));
        if (right - left < minSize) {
            if (left + minSize <= displaySize.width) right = left + minSize;
            else left = right - minSize;
        }
        if (bottom - top < minSize) {
            if (top + minSize <= displaySize.height) bottom = top + minSize;
            else top = bottom - minSize;
        }
        return { left, top, right, bottom };
    };

    // Create pan responders for crop
    const createEdgePanResponder = (edge: 'left' | 'right' | 'top' | 'bottom'): PanResponderInstance => {
        let startCrop = { ...crop };
        return PanResponder.create({
            onStartShouldSetPanResponder: () => true,
            onMoveShouldSetPanResponder: () => true,
            onPanResponderGrant: () => { startCrop = { ...crop }; },
            onPanResponderMove: (_evt: GestureResponderEvent, gesture: PanResponderGestureState) => {
                const next = { ...startCrop };
                if (edge === 'left') next.left = startCrop.left + gesture.dx;
                else if (edge === 'right') next.right = startCrop.right + gesture.dx;
                else if (edge === 'top') next.top = startCrop.top + gesture.dy;
                else if (edge === 'bottom') next.bottom = startCrop.bottom + gesture.dy;
                setCrop(clampCrop(next));
            },
        });
    };

    const createCornerPanResponder = (corner: 'topLeft' | 'topRight' | 'bottomLeft' | 'bottomRight'): PanResponderInstance => {
        let startCrop = { ...crop };
        return PanResponder.create({
            onStartShouldSetPanResponder: () => true,
            onMoveShouldSetPanResponder: () => true,
            onPanResponderGrant: () => { startCrop = { ...crop }; },
            onPanResponderMove: (_evt: GestureResponderEvent, gesture: PanResponderGestureState) => {
                const next = { ...startCrop };
                if (corner === 'topLeft') { next.left = startCrop.left + gesture.dx; next.top = startCrop.top + gesture.dy; }
                else if (corner === 'topRight') { next.right = startCrop.right + gesture.dx; next.top = startCrop.top + gesture.dy; }
                else if (corner === 'bottomLeft') { next.left = startCrop.left + gesture.dx; next.bottom = startCrop.bottom + gesture.dy; }
                else if (corner === 'bottomRight') { next.right = startCrop.right + gesture.dx; next.bottom = startCrop.bottom + gesture.dy; }
                setCrop(clampCrop(next));
            },
        });
    };

    const createDragPanResponder = (): PanResponderInstance => {
        let startCrop = { ...crop };
        return PanResponder.create({
            onStartShouldSetPanResponder: () => true,
            onMoveShouldSetPanResponder: () => true,
            onPanResponderGrant: () => { startCrop = { ...crop }; },
            onPanResponderMove: (_evt: GestureResponderEvent, gesture: PanResponderGestureState) => {
                const rectWidth = startCrop.right - startCrop.left;
                const rectHeight = startCrop.bottom - startCrop.top;
                let newLeft = startCrop.left + gesture.dx;
                let newTop = startCrop.top + gesture.dy;
                if (newLeft < 0) newLeft = 0;
                if (newTop < 0) newTop = 0;
                if (newLeft + rectWidth > displaySize.width) newLeft = displaySize.width - rectWidth;
                if (newTop + rectHeight > displaySize.height) newTop = displaySize.height - rectHeight;
                setCrop({ left: newLeft, top: newTop, right: newLeft + rectWidth, bottom: newTop + rectHeight });
            },
        });
    };

    const leftEdgePan = createEdgePanResponder('left');
    const rightEdgePan = createEdgePanResponder('right');
    const topEdgePan = createEdgePanResponder('top');
    const bottomEdgePan = createEdgePanResponder('bottom');
    const topLeftCornerPan = createCornerPanResponder('topLeft');
    const topRightCornerPan = createCornerPanResponder('topRight');
    const bottomLeftCornerPan = createCornerPanResponder('bottomLeft');
    const bottomRightCornerPan = createCornerPanResponder('bottomRight');
    const dragPanResponder = createDragPanResponder();

    const handleAddFromGallery = async () => {
        try {
            const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
            if (status !== 'granted') {
                setAlertConfig({
                    visible: true,
                    title: 'Permission Required',
                    message: 'Camera roll permissions are needed to upload images',
                    buttons: [{ text: 'OK', onPress: () => setAlertConfig(prev => ({ ...prev, visible: false })) }]
                });
                return;
            }

            const result = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ImagePicker.MediaTypeOptions.Images,
                allowsEditing: false,
                quality: 1,
            });

            if (!result.canceled && result.assets[0]) {
                const uri = result.assets[0].uri;
                Image.getSize(
                    uri,
                    (width, height) => {
                        const maxWidth = SCREEN_WIDTH * 0.85;
                        const maxHeight = SCREEN_HEIGHT * 0.6;
                        const aspectRatio = width / height;
                        let displayWidth = maxWidth;
                        let displayHeight = displayWidth / aspectRatio;
                        if (displayHeight > maxHeight) {
                            displayHeight = maxHeight;
                            displayWidth = displayHeight * aspectRatio;
                        }
                        setImageSize({ width, height });
                        setDisplaySize({ width: displayWidth, height: displayHeight });
                        setCrop({ left: 10, top: 10, right: displayWidth - 10, bottom: displayHeight - 10 });
                        setTempImageUri(uri);
                        setShowCropView(true);
                        setShowAddOptions(false);
                    },
                    (error) => {
                        console.error('Failed to get image size:', error);
                        const newLayerName = `Layer ${layers.length + 1}`;
                        onAddLayer(uri, newLayerName);
                        setShowAddOptions(false);
                    }
                );
            }
        } catch (error) {
            console.error('Error picking image:', error);
            setAlertConfig({
                visible: true,
                title: 'Error',
                message: 'Failed to pick image from gallery',
                buttons: [{ text: 'OK', onPress: () => setAlertConfig(prev => ({ ...prev, visible: false })) }]
            });
        }
    };

    const handleCropConfirm = async () => {
        if (tempImageUri) {
            try {
                const scaleX = imageSize.width / displaySize.width;
                const scaleY = imageSize.height / displaySize.height;
                const cropRegion = {
                    originX: Math.round(crop.left * scaleX),
                    originY: Math.round(crop.top * scaleY),
                    width: Math.round((crop.right - crop.left) * scaleX),
                    height: Math.round((crop.bottom - crop.top) * scaleY),
                };
                const croppedImage = await manipulateAsync(
                    tempImageUri,
                    [{ crop: cropRegion }],
                    { format: SaveFormat.PNG, compress: 1 }
                );
                // Add new layer on top of current layer
                const newLayerName = `Layer ${layers.length + 1}`;
                onAddLayer(croppedImage.uri, newLayerName);
                setShowCropView(false);
                setTempImageUri(null);
            } catch (error) {
                console.error('Crop failed:', error);
                const newLayerName = `Layer ${layers.length + 1}`;
                onAddLayer(tempImageUri, newLayerName);
                setShowCropView(false);
                setTempImageUri(null);
            }
        }
    };

    const handleCropCancel = () => {
        setShowCropView(false);
        setTempImageUri(null);
    };

    const handleAddFromAdobeStock = () => {
        setShowAddOptions(false);
        setShowAdobeStockModal(true);
    };

    const handleAdobeStockImageSelect = (imageUrl: string) => {
        const newLayerName = `Layer ${layers.length + 1}`;
        onAddLayer(imageUrl, newLayerName);
        setShowAdobeStockModal(false);
    };

    const handleDeleteLayer = (index: number) => {
        const confirmDelete = () => {
            const newLayers = layers.filter((_, i) => i !== index);
            const reorderedLayers = newLayers.map((layer, idx) => ({ ...layer, order: idx }));
            onLayersChange(reorderedLayers);
            // After deletion, ensure we have a valid current layer index
            if (reorderedLayers.length === 0) {
                // No layers left - this will be handled by parent
            } else if (currentLayerIndex >= reorderedLayers.length) {
                // If deleted layer was at or after current index, select the last layer
                onLayerSelect(reorderedLayers.length - 1);
            } else if (currentLayerIndex === index) {
                // If we deleted the current layer, select the first layer (index 0)
                onLayerSelect(0);
            }
            // Note: onLayersChange will trigger undo/redo history update in parent
            setShowLayerActions(false);
            setAlertConfig(prev => ({ ...prev, visible: false }));
        };

        if (layers.length <= 1) {
            setAlertConfig({
                visible: true,
                title: 'Delete Last Layer',
                message: 'This will create a blank white canvas. Continue?',
                buttons: [
                    { text: 'Cancel', style: 'cancel', onPress: () => setAlertConfig(prev => ({ ...prev, visible: false })) },
                    { text: 'Delete', style: 'destructive', onPress: confirmDelete }
                ]
            });
            return;
        }

        setAlertConfig({
            visible: true,
            title: 'Delete Layer',
            message: `Delete ${layers[index].name}?`,
            buttons: [
                { text: 'Cancel', style: 'cancel', onPress: () => setAlertConfig(prev => ({ ...prev, visible: false })) },
                { text: 'Delete', style: 'destructive', onPress: confirmDelete }
            ]
        });
    };

    const handleToggleVisibility = (index: number) => {
        const newLayers = [...layers];
        newLayers[index].visible = !newLayers[index].visible;
        onLayersChange(newLayers);
    };

    const handleMoveUp = (index: number) => {
        if (index === 0) return;
        const newLayers = [...layers];
        [newLayers[index - 1], newLayers[index]] = [newLayers[index], newLayers[index - 1]];
        newLayers[index - 1].order = index - 1;
        newLayers[index].order = index;
        onLayersChange(newLayers);
        onLayerSelect(index - 1);
        setShowLayerActions(false);
    };

    const handleMoveDown = (index: number) => {
        if (index === layers.length - 1) return;
        const newLayers = [...layers];
        [newLayers[index], newLayers[index + 1]] = [newLayers[index + 1], newLayers[index]];
        newLayers[index].order = index;
        newLayers[index + 1].order = index + 1;
        onLayersChange(newLayers);
        onLayerSelect(index + 1);
        setShowLayerActions(false);
    };

    const handleDoubleTap = (index: number) => {
        const now = Date.now();
        if (lastTapRef.current && (now - lastTapRef.current) < DOUBLE_TAP_DELAY) {
            // Double tap detected - resize functionality can be added here
            // For now, just select the layer
            onLayerSelect(index);
        } else {
            lastTapRef.current = now;
        }
    };

    const handleLayerLongPress = (index: number) => {
        // Long press (1.5s) shows top and bottom layers for switching
        const topIndex = index > 0 ? index - 1 : null;
        const bottomIndex = index < layers.length - 1 ? index + 1 : null;
        setVisibleLayersForDrag({ top: topIndex, bottom: bottomIndex });
        setIsDraggingLayers(true);
        setDraggedLayerIndex(index);
    };

    const handleLayerTap = (index: number) => {
        // Regular tap shows action menu
        if (!isDraggingLayers) {
            setSelectedLayerForActions(index);
            setShowLayerActions(true);
        }
    };

    const handleLayerDrag = (index: number, gestureState: PanResponderGestureState) => {
        if (!isDraggingLayers || draggedLayerIndex !== index) return;

        const layerHeight = 74;
        const swapThreshold = layerHeight / 2;

        if (gestureState.dy < -swapThreshold) {
            // Dragging up - switch to top layer
            if (visibleLayersForDrag.top !== null && index > 0) {
                onLayerSelect(index - 1); // Switch to top layer
                // Hide other layers after switch
                setTimeout(() => {
                    setIsDraggingLayers(false);
                    setVisibleLayersForDrag({ top: null, bottom: null });
                    setDraggedLayerIndex(null);
                    setLayerDragY(0);
                }, 100);
            }
        } else if (gestureState.dy > swapThreshold) {
            // Dragging down - switch to bottom layer
            if (visibleLayersForDrag.bottom !== null && index < layers.length - 1) {
                onLayerSelect(index + 1); // Switch to bottom layer
                // Hide other layers after switch
                setTimeout(() => {
                    setIsDraggingLayers(false);
                    setVisibleLayersForDrag({ top: null, bottom: null });
                    setDraggedLayerIndex(null);
                    setLayerDragY(0);
                }, 100);
            }
        }
    };

    if (!visible) return null;

    const canAddMoreLayers = layers.length < MAX_LAYERS;
    const hasMultipleLayers = layers.length > 1;
    const rectWidth = crop.right - crop.left;
    const rectHeight = crop.bottom - crop.top;

    // Determine which layers to show
    const getLayersToShow = () => {
        if (layers.length === 0) return [];

        // Ensure currentLayerIndex is valid
        const validCurrentIndex = Math.max(0, Math.min(currentLayerIndex, layers.length - 1));

        if (isDraggingLayers) {
            // Show current layer + top and bottom layers for switching
            const layersToShow: number[] = [validCurrentIndex];
            if (visibleLayersForDrag.top !== null && visibleLayersForDrag.top >= 0 && visibleLayersForDrag.top < layers.length) {
                layersToShow.unshift(visibleLayersForDrag.top);
            }
            if (visibleLayersForDrag.bottom !== null && visibleLayersForDrag.bottom >= 0 && visibleLayersForDrag.bottom < layers.length) {
                layersToShow.push(visibleLayersForDrag.bottom);
            }
            return layersToShow;
        } else {
            // By default, show only the current layer
            return [validCurrentIndex];
        }
    };

    const layersToShow = getLayersToShow();

    return (
        <View style={styles.container}>
            {/* Show only current layer by default, or top/current/bottom when dragging */}
            <View style={styles.layersStack}>
                {layersToShow.map((index) => {
                    const layer = layers[index];
                    if (!layer) return null;

                    const isSelected = index === currentLayerIndex;
                    const isDragging = draggedLayerIndex === index;
                    const isTopLayer = isDraggingLayers && visibleLayersForDrag.top === index;
                    const isBottomLayer = isDraggingLayers && visibleLayersForDrag.bottom === index;

                    const layerPanResponder = PanResponder.create({
                        onStartShouldSetPanResponder: () => true,
                        onMoveShouldSetPanResponder: () => isDraggingLayers && draggedLayerIndex === index,
                        onPanResponderGrant: () => {
                            if (longPressLayerTimer.current) {
                                clearTimeout(longPressLayerTimer.current);
                            }
                            // Only start long press timer if this is the current layer
                            if (index === currentLayerIndex) {
                                longPressLayerTimer.current = setTimeout(() => {
                                    handleLayerLongPress(index);
                                }, LONG_PRESS_DURATION) as unknown as NodeJS.Timeout;
                            }
                        },
                        onPanResponderMove: (_, gestureState) => {
                            if (isDraggingLayers && draggedLayerIndex === index) {
                                setLayerDragY(gestureState.dy);
                                handleLayerDrag(index, gestureState);
                            }
                        },
                        onPanResponderRelease: () => {
                            if (longPressLayerTimer.current) {
                                clearTimeout(longPressLayerTimer.current);
                            }
                            // Only reset if not in the middle of a switch
                            if (!isDraggingLayers || (draggedLayerIndex === index && Math.abs(layerDragY) < 20)) {
                                setDraggedLayerIndex(null);
                                setLayerDragY(0);
                                setIsDraggingLayers(false);
                                setVisibleLayersForDrag({ top: null, bottom: null });
                            }
                        },
                        onPanResponderTerminate: () => {
                            if (longPressLayerTimer.current) {
                                clearTimeout(longPressLayerTimer.current);
                            }
                            setDraggedLayerIndex(null);
                            setLayerDragY(0);
                            setIsDraggingLayers(false);
                            setVisibleLayersForDrag({ top: null, bottom: null });
                        },
                    });

                    return (
                        <Animated.View
                            key={layer.id}
                            style={[
                                styles.layerItem,
                                isSelected && styles.layerItemSelected,
                                isDragging && { transform: [{ translateY: layerDragY }], zIndex: 1000 },
                                !layer.visible && styles.layerItemHidden,
                                isTopLayer && styles.topLayerIndicator,
                                isBottomLayer && styles.bottomLayerIndicator
                            ]}
                            {...layerPanResponder.panHandlers}
                        >
                            <TouchableOpacity
                                style={styles.layerTouchable}
                                onPress={() => {
                                    if (!isDraggingLayers) {
                                        handleLayerTap(index);
                                    }
                                }}
                                delayLongPress={LONG_PRESS_DURATION}
                                onPressIn={() => handleDoubleTap(index)}
                            >
                                <Image
                                    source={{ uri: layer.uri }}
                                    style={styles.layerThumbnail}
                                    resizeMode="cover"
                                />
                                <View style={styles.layerInfo}>
                                    <Text style={styles.layerName} numberOfLines={1}>{layer.name}</Text>
                                    {!layer.visible && (
                                        <MaterialIcons name="visibility-off" size={14} color="#888" />
                                    )}
                                </View>
                            </TouchableOpacity>
                        </Animated.View>
                    );
                })}
            </View>

            {/* Add Layer Button */}
            <TouchableOpacity
                style={[
                    styles.addButton,
                    !canAddMoreLayers && styles.addButtonDisabled
                ]}
                onPress={() => {
                    if (canAddMoreLayers) {
                        setShowAddOptions(true);
                    } else {
                        setAlertConfig({
                            visible: true,
                            title: 'Maximum Layers Reached',
                            message: 'You can add a maximum of 3 layers. Delete a layer to add new ones.',
                            buttons: [{ text: 'OK', onPress: () => setAlertConfig(prev => ({ ...prev, visible: false })) }]
                        });
                    }
                }}
            >
                <MaterialIcons
                    name="add"
                    size={25}
                    color={canAddMoreLayers ? "rgba(255, 255, 255, 0.9)" : "rgba(255, 255, 255, 0.3)"}
                />
            </TouchableOpacity>

            {/* Crop View Modal */}
            <Modal
                visible={showCropView}
                transparent
                animationType="fade"
                onRequestClose={handleCropCancel}
            >
                <View style={styles.cropModalOverlay}>
                    <View style={styles.cropModalContainer}>
                        <View style={styles.cropHeader}>
                            <TouchableOpacity onPress={handleCropCancel}>
                                <Text style={styles.cropCancelText}>Cancel</Text>
                            </TouchableOpacity>
                            <Text style={styles.cropTitle}>Crop Image</Text>
                            <TouchableOpacity onPress={handleCropConfirm}>
                                <Text style={styles.cropConfirmText}>Done</Text>
                            </TouchableOpacity>
                        </View>
                        <View style={styles.cropImageContainer}>
                            <Image
                                source={{ uri: tempImageUri || '' }}
                                style={[styles.cropImage, { width: displaySize.width, height: displaySize.height }]}
                                resizeMode="contain"
                            />
                            <View
                                style={[
                                    styles.cropRectangle,
                                    {
                                        left: crop.left,
                                        top: crop.top,
                                        width: rectWidth,
                                        height: rectHeight,
                                    },
                                ]}
                                {...dragPanResponder.panHandlers}
                            >
                                <View style={[styles.cropHandle, styles.topLeftHandle]} {...topLeftCornerPan.panHandlers} />
                                <View style={[styles.cropHandle, styles.topRightHandle]} {...topRightCornerPan.panHandlers} />
                                <View style={[styles.cropHandle, styles.bottomLeftHandle]} {...bottomLeftCornerPan.panHandlers} />
                                <View style={[styles.cropHandle, styles.bottomRightHandle]} {...bottomRightCornerPan.panHandlers} />
                                <View style={[styles.cropEdge, styles.leftEdge]} {...leftEdgePan.panHandlers} />
                                <View style={[styles.cropEdge, styles.rightEdge]} {...rightEdgePan.panHandlers} />
                                <View style={[styles.cropEdge, styles.topEdge]} {...topEdgePan.panHandlers} />
                                <View style={[styles.cropEdge, styles.bottomEdge]} {...bottomEdgePan.panHandlers} />
                            </View>
                        </View>
                    </View>
                </View>
            </Modal>

            {/* Add Options Modal */}
            <Modal
                visible={showAddOptions}
                transparent
                animationType="fade"
                onRequestClose={() => setShowAddOptions(false)}
            >
                <TouchableOpacity
                    style={styles.modalOverlay}
                    activeOpacity={1}
                    onPress={() => setShowAddOptions(false)}
                >
                    <View style={styles.addOptionsContainer}>
                        <TouchableOpacity
                            style={styles.addOptionButton}
                            onPress={handleAddFromGallery}
                        >
                            <MaterialIcons name="photo-library" size={24} color="#fff" />
                            <Text style={styles.addOptionText}>Add from Gallery</Text>
                        </TouchableOpacity>
                        <View style={styles.optionDivider} />
                        <TouchableOpacity
                            style={styles.addOptionButton}
                            onPress={handleAddFromAdobeStock}
                        >
                            <MaterialIcons name="cloud" size={24} color="#fff" />
                            <Text style={styles.addOptionText}>Adobe Stock</Text>
                        </TouchableOpacity>
                    </View>
                </TouchableOpacity>
            </Modal>

            {/* Layer Actions Modal - Show on tap */}
            <Modal
                visible={showLayerActions && selectedLayerForActions !== null}
                transparent
                animationType="fade"
                onRequestClose={() => setShowLayerActions(false)}
            >
                <TouchableOpacity
                    style={styles.modalOverlay}
                    activeOpacity={1}
                    onPress={() => setShowLayerActions(false)}
                >
                    <View style={styles.actionsContainer}>
                        {hasMultipleLayers && (
                            <>
                                <TouchableOpacity
                                    style={styles.actionButton}
                                    onPress={() => {
                                        if (selectedLayerForActions !== null) {
                                            handleToggleVisibility(selectedLayerForActions);
                                            setShowLayerActions(false);
                                        }
                                    }}
                                >
                                    <MaterialIcons
                                        name={selectedLayerForActions !== null && !layers[selectedLayerForActions]?.visible ? "visibility" : "visibility-off"}
                                        size={20}
                                        color="#fff"
                                    />
                                    <Text style={styles.actionText}>
                                        {selectedLayerForActions !== null && !layers[selectedLayerForActions]?.visible ? 'Show' : 'Hide'}
                                    </Text>
                                </TouchableOpacity>
                                <View style={styles.actionDivider} />
                                <TouchableOpacity
                                    style={[
                                        styles.actionButton,
                                        selectedLayerForActions === 0 && styles.actionButtonDisabled
                                    ]}
                                    onPress={() => {
                                        if (selectedLayerForActions !== null) {
                                            handleMoveUp(selectedLayerForActions);
                                            setShowLayerActions(false);
                                        }
                                    }}
                                    disabled={selectedLayerForActions === 0}
                                >
                                    <MaterialIcons name="arrow-upward" size={20} color={selectedLayerForActions === 0 ? "#666" : "#fff"} />
                                    <Text style={[styles.actionText, selectedLayerForActions === 0 && { color: '#666' }]}>Move Up</Text>
                                </TouchableOpacity>
                                <View style={styles.actionDivider} />
                                <TouchableOpacity
                                    style={[
                                        styles.actionButton,
                                        selectedLayerForActions === layers.length - 1 && styles.actionButtonDisabled
                                    ]}
                                    onPress={() => {
                                        if (selectedLayerForActions !== null) {
                                            handleMoveDown(selectedLayerForActions);
                                            setShowLayerActions(false);
                                        }
                                    }}
                                    disabled={selectedLayerForActions === layers.length - 1}
                                >
                                    <MaterialIcons name="arrow-downward" size={20} color={selectedLayerForActions === layers.length - 1 ? "#666" : "#fff"} />
                                    <Text style={[styles.actionText, selectedLayerForActions === layers.length - 1 && { color: '#666' }]}>Move Down</Text>
                                </TouchableOpacity>
                                <View style={styles.actionDivider} />
                            </>
                        )}
                        <TouchableOpacity
                            style={styles.actionButton}
                            onPress={() => {
                                if (selectedLayerForActions !== null) {
                                    handleDeleteLayer(selectedLayerForActions);
                                    setShowLayerActions(false);
                                }
                            }}
                        >
                            <MaterialIcons name="delete" size={20} color="#ff4444" />
                            <Text style={[styles.actionText, { color: '#ff4444' }]}>Delete</Text>
                        </TouchableOpacity>
                    </View>
                </TouchableOpacity>
            </Modal>

            {/* Custom Dark Alert Modal */}
            <Modal
                visible={alertConfig.visible}
                transparent
                animationType="fade"
                onRequestClose={() => setAlertConfig(prev => ({ ...prev, visible: false }))}
            >
                <View style={styles.alertOverlay}>
                    <View style={styles.alertContainer}>
                        <Text style={styles.alertTitle}>{alertConfig.title}</Text>
                        <Text style={styles.alertMessage}>{alertConfig.message}</Text>
                        <View style={styles.alertButtonContainer}>
                            {alertConfig.buttons.map((button, index) => (
                                <TouchableOpacity
                                    key={index}
                                    style={[
                                        styles.alertButton,
                                        button.style === 'cancel' && styles.alertButtonCancel,
                                        button.style === 'destructive' && styles.alertButtonDestructive,
                                        alertConfig.buttons.length === 1 && styles.alertButtonSingle
                                    ]}
                                    onPress={button.onPress}
                                >
                                    <Text style={[
                                        styles.alertButtonText,
                                        button.style === 'destructive' && styles.alertButtonTextDestructive
                                    ]}>
                                        {button.text}
                                    </Text>
                                </TouchableOpacity>
                            ))}
                        </View>
                    </View>
                </View>
            </Modal>

            {/* Adobe Stock Modal */}
            <AdobeStockModal
                visible={showAdobeStockModal}
                onClose={() => setShowAdobeStockModal(false)}
                onImageSelect={handleAdobeStockImageSelect}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        position: 'absolute',
        right: 10,
        bottom: 168 + (SCREEN_HEIGHT * 0.20),
        alignItems: 'flex-end',
        gap: 8,
    },
    layersStack: {
        flexDirection: 'column-reverse',
        gap: 4,
        marginBottom: 8,
    },
    layerItem: {
        width: 60,
        height: 70,
        borderRadius: 8,
        backgroundColor: 'rgba(35, 35, 37, 0.95)',
        borderWidth: 2,
        borderColor: 'rgba(255, 255, 255, 0.2)',
        overflow: 'hidden',
    },
    layerItemSelected: {
        borderColor: 'rgba(49, 168, 255, 0.8)',
        borderWidth: 2,
    },
    layerItemHidden: {
        opacity: 0.5,
    },
    layerTouchable: {
        flex: 1,
        padding: 4,
    },
    layerThumbnail: {
        width: '100%',
        height: 45,
        borderRadius: 4,
    },
    layerInfo: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: 2,
        paddingHorizontal: 2,
    },
    layerName: {
        color: '#fff',
        fontSize: 10,
        fontWeight: '500',
        flex: 1,
    },
    addButton: {
        width: 47,
        height: 47,
        borderRadius: 24,
        backgroundColor: 'rgba(35, 35, 37, 0.95)',
        borderWidth: 1.5,
        borderColor: 'rgba(255, 255, 255, 0.3)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    addButtonDisabled: {
        opacity: 0.4,
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.7)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    addOptionsContainer: {
        backgroundColor: 'rgba(35, 35, 37, 0.98)',
        borderRadius: 16,
        padding: 8,
        minWidth: 280,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.1)',
    },
    addOptionButton: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 16,
        gap: 12,
    },
    addOptionText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '500',
    },
    optionDivider: {
        height: 1,
        backgroundColor: 'rgba(255, 255, 255, 0.1)',
    },
    actionsContainer: {
        backgroundColor: 'rgba(35, 35, 37, 0.98)',
        borderRadius: 16,
        padding: 8,
        minWidth: 300,
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.1)',
    },
    actionButton: {
        flexDirection: 'row',
        alignItems: 'center',
        padding: 14,
        gap: 12,
    },
    actionButtonDisabled: {
        opacity: 0.4,
    },
    actionText: {
        color: '#fff',
        fontSize: 15,
        fontWeight: '500',
    },
    actionDivider: {
        height: 1,
        backgroundColor: 'rgba(255, 255, 255, 0.1)',
    },
    alertOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.85)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
    },
    alertContainer: {
        backgroundColor: '#000',
        borderRadius: 16,
        padding: 24,
        minWidth: 280,
        maxWidth: '90%',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.2)',
    },
    alertTitle: {
        color: '#fff',
        fontSize: 18,
        fontWeight: '700',
        marginBottom: 12,
        textAlign: 'center',
    },
    alertMessage: {
        color: 'rgba(255, 255, 255, 0.85)',
        fontSize: 15,
        lineHeight: 22,
        marginBottom: 24,
        textAlign: 'center',
    },
    alertButtonContainer: {
        flexDirection: 'row',
        gap: 12,
        justifyContent: 'center',
    },
    alertButton: {
        flex: 1,
        paddingVertical: 12,
        paddingHorizontal: 20,
        borderRadius: 8,
        backgroundColor: 'rgba(255, 255, 255, 0.1)',
        borderWidth: 1,
        borderColor: 'rgba(255, 255, 255, 0.2)',
        alignItems: 'center',
    },
    alertButtonSingle: {
        flex: 0,
        minWidth: 100,
    },
    alertButtonCancel: {
        backgroundColor: 'rgba(255, 255, 255, 0.05)',
        borderColor: 'rgba(255, 255, 255, 0.15)',
    },
    alertButtonDestructive: {
        backgroundColor: 'rgba(255, 59, 48, 0.15)',
        borderColor: 'rgba(255, 59, 48, 0.4)',
    },
    alertButtonText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '600',
    },
    alertButtonTextDestructive: {
        color: '#ff3b30',
    },
    cropModalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0, 0, 0, 0.9)',
        justifyContent: 'center',
        alignItems: 'center',
    },
    cropModalContainer: {
        width: '100%',
        height: '100%',
    },
    cropHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: 16,
        paddingTop: 50,
    },
    cropCancelText: {
        color: '#fff',
        fontSize: 16,
    },
    cropTitle: {
        color: '#fff',
        fontSize: 18,
        fontWeight: '600',
    },
    cropConfirmText: {
        color: '#31a8ff',
        fontSize: 16,
        fontWeight: '600',
    },
    cropImageContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        position: 'relative',
    },
    cropImage: {
        borderRadius: 8,
    },
    cropRectangle: {
        position: 'absolute',
        borderWidth: 2,
        borderColor: '#31a8ff',
        backgroundColor: 'rgba(49, 168, 255, 0.1)',
    },
    cropHandle: {
        position: 'absolute',
        width: 24,
        height: 24,
        borderRadius: 12,
        backgroundColor: '#31a8ff',
        borderWidth: 2,
        borderColor: '#fff',
    },
    topLeftHandle: {
        top: -12,
        left: -12,
    },
    topRightHandle: {
        top: -12,
        right: -12,
    },
    bottomLeftHandle: {
        bottom: -12,
        left: -12,
    },
    bottomRightHandle: {
        bottom: -12,
        right: -12,
    },
    cropEdge: {
        position: 'absolute',
        backgroundColor: 'rgba(49, 168, 255, 0.3)',
    },
    leftEdge: {
        left: -2,
        top: 0,
        width: 4,
        height: '100%',
    },
    rightEdge: {
        right: -2,
        top: 0,
        width: 4,
        height: '100%',
    },
    topEdge: {
        top: -2,
        left: 0,
        width: '100%',
        height: 4,
    },
    bottomEdge: {
        bottom: -2,
        left: 0,
        width: '100%',
        height: 4,
    },
    topLayerIndicator: {
        opacity: 0.7,
    },
    bottomLayerIndicator: {
        opacity: 0.7,
    },
});
