// CropModal.tsx
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React, { useEffect, useState } from 'react';
import {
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
  useColorScheme,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

interface CropModalProps {
  visible: boolean;
  onClose: () => void;
  onApplyCrop: (crop: { left: number; top: number; right: number; bottom: number }) => void;
  canvasWidth: number;
  canvasHeight: number;
  imageUri: string;
}

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

export default function CropModal({
  visible,
  onClose,
  onApplyCrop,
  canvasWidth,
  canvasHeight,
  imageUri,
}: CropModalProps) {
  const colorScheme = useColorScheme();
  const isDarkMode = colorScheme === 'dark';

  // Initial crop rect with 10px padding from edges
  const [crop, setCrop] = useState({
    left: 10,
    top: 10,
    right: canvasWidth - 10,
    bottom: canvasHeight - 10,
  });

  // Reset crop when modal opens or canvas size changes
  useEffect(() => {
    if (visible && canvasWidth && canvasHeight) {
      setCrop({
        left: 10,
        top: 10,
        right: canvasWidth - 10,
        bottom: canvasHeight - 10,
      });
    }
  }, [visible, canvasWidth, canvasHeight]);

  const clampCrop = (c: typeof crop) => {
    const minSize = 50;
    let { left, top, right, bottom } = c;

    // Keep inside canvas
    left = Math.max(0, Math.min(left, canvasWidth - minSize));
    right = Math.max(minSize, Math.min(right, canvasWidth));
    top = Math.max(0, Math.min(top, canvasHeight - minSize));
    bottom = Math.max(minSize, Math.min(bottom, canvasHeight));

    // Enforce minimum size
    if (right - left < minSize) {
      if (left + minSize <= canvasWidth) right = left + minSize;
      else left = right - minSize;
    }
    if (bottom - top < minSize) {
      if (top + minSize <= canvasHeight) bottom = top + minSize;
      else top = bottom - minSize;
    }

    return { left, top, right, bottom };
  };

  // Create pan responders for each edge
  const createEdgePanResponder = (edge: 'left' | 'right' | 'top' | 'bottom'): PanResponderInstance => {
    let startCrop = { ...crop };

    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        startCrop = { ...crop };
      },
      onPanResponderMove: (_evt: GestureResponderEvent, gesture: PanResponderGestureState) => {
        const next = { ...startCrop };

        if (edge === 'left') {
          next.left = startCrop.left + gesture.dx;
        } else if (edge === 'right') {
          next.right = startCrop.right + gesture.dx;
        } else if (edge === 'top') {
          next.top = startCrop.top + gesture.dy;
        } else if (edge === 'bottom') {
          next.bottom = startCrop.bottom + gesture.dy;
        }

        setCrop(clampCrop(next));
      },
    });
  };

  // Create pan responders for corners (moving two edges at once)
  const createCornerPanResponder = (corner: 'topLeft' | 'topRight' | 'bottomLeft' | 'bottomRight'): PanResponderInstance => {
    let startCrop = { ...crop };

    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        startCrop = { ...crop };
      },
      onPanResponderMove: (_evt: GestureResponderEvent, gesture: PanResponderGestureState) => {
        const next = { ...startCrop };

        if (corner === 'topLeft') {
          next.left = startCrop.left + gesture.dx;
          next.top = startCrop.top + gesture.dy;
        } else if (corner === 'topRight') {
          next.right = startCrop.right + gesture.dx;
          next.top = startCrop.top + gesture.dy;
        } else if (corner === 'bottomLeft') {
          next.left = startCrop.left + gesture.dx;
          next.bottom = startCrop.bottom + gesture.dy;
        } else if (corner === 'bottomRight') {
          next.right = startCrop.right + gesture.dx;
          next.bottom = startCrop.bottom + gesture.dy;
        }

        setCrop(clampCrop(next));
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

  // Pan responder for dragging the entire crop rectangle
  const createDragPanResponder = (): PanResponderInstance => {
    let startCrop = { ...crop };

    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        startCrop = { ...crop };
      },
      onPanResponderMove: (_evt: GestureResponderEvent, gesture: PanResponderGestureState) => {
        const rectWidth = startCrop.right - startCrop.left;
        const rectHeight = startCrop.bottom - startCrop.top;

        let newLeft = startCrop.left + gesture.dx;
        let newTop = startCrop.top + gesture.dy;

        // Keep rectangle within canvas bounds
        if (newLeft < 0) newLeft = 0;
        if (newTop < 0) newTop = 0;
        if (newLeft + rectWidth > canvasWidth) newLeft = canvasWidth - rectWidth;
        if (newTop + rectHeight > canvasHeight) newTop = canvasHeight - rectHeight;

        setCrop({
          left: newLeft,
          top: newTop,
          right: newLeft + rectWidth,
          bottom: newTop + rectHeight,
        });
      },
    });
  };

  const dragPanResponder = createDragPanResponder();

  const handleCrop = () => {
    const { left, top, right, bottom } = crop;
    const normalized = {
      left: left / canvasWidth,
      top: top / canvasHeight,
      right: right / canvasWidth,
      bottom: bottom / canvasHeight,
    };
    onApplyCrop(normalized);
  };

  const rectWidth = crop.right - crop.left;
  const rectHeight = crop.bottom - crop.top;

  // Calculate canvas position to center it on screen
  const canvasLeft = (SCREEN_WIDTH - canvasWidth) / 2;
  const canvasTop = (SCREEN_HEIGHT - canvasHeight) / 2 - 40; // Offset for header

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <SafeAreaView style={styles.overlay} edges={['top']}>
        {/* Header Bar */}
        <View style={[styles.headerBar, isDarkMode ? styles.headerDark : styles.headerLight]}>
          <TouchableOpacity onPress={onClose} style={styles.headerButton}>
            <MaterialIcons name="close" size={28} color="#ffffff" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Crop</Text>
          <TouchableOpacity onPress={handleCrop} style={styles.headerButton}>
            <MaterialIcons name="check" size={28} color="#0CC6FF" />
          </TouchableOpacity>
        </View>

        {/* Canvas Area with Image and Crop Overlay */}
        <View style={styles.canvasArea}>
          {/* Background Image */}
          <View
            style={{
              position: 'absolute',
              left: canvasLeft,
              top: canvasTop,
              width: canvasWidth,
              height: canvasHeight,
            }}
          >
            <Image
              source={{ uri: imageUri }}
              style={{
                width: canvasWidth,
                height: canvasHeight,
              }}
              resizeMode="contain"
            />
          </View>

          {/* Darkened overlay outside crop area */}
          <View style={[styles.overlayDark, { width: SCREEN_WIDTH, height: SCREEN_HEIGHT }]}>
            {/* Top overlay */}
            <View
              style={[
                styles.overlaySection,
                {
                  position: 'absolute',
                  left: canvasLeft,
                  top: canvasTop,
                  width: canvasWidth,
                  height: crop.top,
                  backgroundColor: 'rgba(0, 0, 0, 0.7)',
                },
              ]}
            />

            {/* Bottom overlay */}
            <View
              style={[
                styles.overlaySection,
                {
                  position: 'absolute',
                  left: canvasLeft,
                  top: canvasTop + crop.bottom,
                  width: canvasWidth,
                  height: canvasHeight - crop.bottom,
                  backgroundColor: 'rgba(0, 0, 0, 0.7)',
                },
              ]}
            />

            {/* Left overlay */}
            <View
              style={[
                styles.overlaySection,
                {
                  position: 'absolute',
                  left: canvasLeft,
                  top: canvasTop + crop.top,
                  width: crop.left,
                  height: rectHeight,
                  backgroundColor: 'rgba(0, 0, 0, 0.7)',
                },
              ]}
            />

            {/* Right overlay */}
            <View
              style={[
                styles.overlaySection,
                {
                  position: 'absolute',
                  left: canvasLeft + crop.right,
                  top: canvasTop + crop.top,
                  width: canvasWidth - crop.right,
                  height: rectHeight,
                  backgroundColor: 'rgba(0, 0, 0, 0.7)',
                },
              ]}
            />
          </View>

          {/* Crop Rectangle */}
          <View
            style={[
              styles.cropRect,
              {
                left: canvasLeft + crop.left,
                top: canvasTop + crop.top,
                width: rectWidth,
                height: rectHeight,
              },
            ]}
          >
            {/* Dashed border */}
            <View style={styles.cropBorder} />

            {/* Draggable interior area */}
            <View
              style={styles.draggableArea}
              {...dragPanResponder.panHandlers}
            />

            {/* Interactive Corner Handles */}
            <View
              style={[styles.cornerHandle, { left: -12, top: -12 }]}
              {...topLeftCornerPan.panHandlers}
            >
              <View style={styles.cornerDot} />
            </View>

            <View
              style={[styles.cornerHandle, { right: -12, top: -12 }]}
              {...topRightCornerPan.panHandlers}
            >
              <View style={styles.cornerDot} />
            </View>

            <View
              style={[styles.cornerHandle, { left: -12, bottom: -12 }]}
              {...bottomLeftCornerPan.panHandlers}
            >
              <View style={styles.cornerDot} />
            </View>

            <View
              style={[styles.cornerHandle, { right: -12, bottom: -12 }]}
              {...bottomRightCornerPan.panHandlers}
            >
              <View style={styles.cornerDot} />
            </View>

            {/* Edge handles */}
            <View
              style={[styles.edgeHandleVertical, { left: -2, top: rectHeight / 2 - 20 }]}
              {...leftEdgePan.panHandlers}
            >
              <View style={styles.handleBar} />
            </View>

            <View
              style={[styles.edgeHandleVertical, { right: -2, top: rectHeight / 2 - 20 }]}
              {...rightEdgePan.panHandlers}
            >
              <View style={styles.handleBar} />
            </View>

            <View
              style={[styles.edgeHandleHorizontal, { top: -2, left: rectWidth / 2 - 20 }]}
              {...topEdgePan.panHandlers}
            >
              <View style={[styles.handleBar, { width: 3, height: 20 }]} />
            </View>

            <View
              style={[styles.edgeHandleHorizontal, { bottom: -2, left: rectWidth / 2 - 20 }]}
              {...bottomEdgePan.panHandlers}
            >
              <View style={[styles.handleBar, { width: 3, height: 20 }]} />
            </View>

            {/* Grid lines (rule of thirds) */}
            <View style={[styles.gridLine, { left: rectWidth / 3, top: 0, width: 1, height: rectHeight }]} />
            <View style={[styles.gridLine, { left: (rectWidth * 2) / 3, top: 0, width: 1, height: rectHeight }]} />
            <View style={[styles.gridLine, { top: rectHeight / 3, left: 0, height: 1, width: rectWidth }]} />
            <View style={[styles.gridLine, { top: (rectHeight * 2) / 3, left: 0, height: 1, width: rectWidth }]} />
          </View>

          {/* Size indicator */}
          <View style={[styles.sizeIndicator, { top: canvasTop + crop.bottom + 10, left: canvasLeft + crop.left }]}>
            <Text style={styles.sizeText}>
              {Math.round(rectWidth)} × {Math.round(rectHeight)}
            </Text>
          </View>
        </View>

        {/* Bottom hint */}
        <View style={styles.bottomHint}>
          <MaterialIcons name="info-outline" size={16} color="#ccc" />
          <Text style={styles.hintText}>Drag edges or corners to adjust crop area</Text>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: '#000000',
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    backgroundColor: '#1f1f1f',
  },
  headerLight: {
    backgroundColor: '#1f1f1f',
  },
  headerDark: {
    backgroundColor: '#101010',
  },
  headerButton: {
    padding: 8,
    minWidth: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#ffffff',
  },
  canvasArea: {
    flex: 1,
    position: 'relative',
  },
  overlayDark: {
    position: 'absolute',
  },
  overlaySection: {
    position: 'absolute',
  },
  cropRect: {
    position: 'absolute',
  },
  cropBorder: {
    flex: 1,
    borderWidth: 2,
    borderColor: '#0CC6FF',
    borderStyle: 'dashed',
  },
  draggableArea: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'transparent',
  },
  cornerHandle: {
    position: 'absolute',
    width: 44,
    height: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cornerDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#0CC6FF',
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  edgeHandleVertical: {
    position: 'absolute',
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  edgeHandleHorizontal: {
    position: 'absolute',
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  handleBar: {
    width: 20,
    height: 3,
    backgroundColor: '#0CC6FF',
    borderRadius: 2,
  },
  gridLine: {
    position: 'absolute',
    backgroundColor: 'rgba(12, 198, 255, 0.3)',
  },
  sizeIndicator: {
    position: 'absolute',
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  sizeText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '600',
  },
  bottomHint: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    gap: 8,
  },
  hintText: {
    fontSize: 12,
    color: '#ccc',
  },
});