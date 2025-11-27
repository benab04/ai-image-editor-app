// CropModal.tsx
import React, { useState, useEffect } from 'react';
import {
  Dimensions,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  useColorScheme,
  View,
  PanResponder,
  PanResponderInstance,
  GestureResponderEvent,
  PanResponderGestureState,
} from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

interface CropModalProps {
  visible: boolean;
  onClose: () => void;
  // Called with normalized coords relative to the visible canvas/image
  // { left, top, right, bottom } are in [0,1]
  onApplyCrop: (crop: { left: number; top: number; right: number; bottom: number }) => void;
  // Size of the image/canvas inside the editor (to draw overlay correctly)
  canvasWidth: number;
  canvasHeight: number;
}

const { height: windowHeight } = Dimensions.get('window');

export default function CropModal({
  visible,
  onClose,
  onApplyCrop,
  canvasWidth,
  canvasHeight,
}: CropModalProps) {
  const colorScheme = useColorScheme();
  const isDarkMode = colorScheme === 'dark';

  // crop rect in absolute pixels relative to canvas
  const [crop, setCrop] = useState({
    left: 40,
    top: 40,
    right: canvasWidth - 40,
    bottom: canvasHeight - 40,
  });

  // When canvas size changes, reset crop
  useEffect(() => {
    if (!canvasWidth || !canvasHeight) return;
    setCrop({
      left: 40,
      top: 40,
      right: canvasWidth - 40,
      bottom: canvasHeight - 40,
    });
  }, [canvasWidth, canvasHeight, visible]);

  const clampCrop = (c: typeof crop) => {
    const minSize = 20;
    let { left, top, right, bottom } = c;

    // keep inside canvas
    left = Math.max(0, Math.min(left, canvasWidth - minSize));
    right = Math.max(minSize, Math.min(right, canvasWidth));
    top = Math.max(0, Math.min(top, canvasHeight - minSize));
    bottom = Math.max(minSize, Math.min(bottom, canvasHeight));

    // enforce ordering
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

  const createHandlePanResponder = (
    edge: 'left' | 'right' | 'top' | 'bottom'
  ): PanResponderInstance =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderMove: (_evt: GestureResponderEvent, gesture: PanResponderGestureState) => {
        setCrop(prev => {
          const next = { ...prev };
          if (edge === 'left') next.left = prev.left + gesture.dx;
          if (edge === 'right') next.right = prev.right + gesture.dx;
          if (edge === 'top') next.top = prev.top + gesture.dy;
          if (edge === 'bottom') next.bottom = prev.bottom + gesture.dy;
          return clampCrop(next);
        });
      },
    });

  const leftHandle = createHandlePanResponder('left');
  const rightHandle = createHandlePanResponder('right');
  const topHandle = createHandlePanResponder('top');
  const bottomHandle = createHandlePanResponder('bottom');

  const handleApply = () => {
    const { left, top, right, bottom } = crop;
    const normalized = {
      left: left / canvasWidth,
      top: top / canvasHeight,
      right: right / canvasWidth,
      bottom: bottom / canvasHeight,
    };
    onApplyCrop(normalized);
    onClose();
  };

  const rectWidth = crop.right - crop.left;
  const rectHeight = crop.bottom - crop.top;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        {/* Top bar */}
        <View style={[
          styles.headerBar,
          isDarkMode ? styles.headerDark : styles.headerLight,
        ]}>
          <TouchableOpacity onPress={onClose} style={styles.headerButton}>
            <Text style={styles.headerButtonText}>Cancel</Text>
          </TouchableOpacity>
          <Text style={[
            styles.headerTitle,
            isDarkMode ? styles.textLight : styles.textDark,
          ]}>
            Crop
          </Text>
          <TouchableOpacity onPress={handleApply} style={styles.headerButton}>
            <Text style={styles.headerButtonText}>Done</Text>
          </TouchableOpacity>
        </View>

        {/* Center area with crop overlay */}
        <View style={styles.centerArea}>
          {/* Darkened outside area could be drawn by the canvas layer.
              Here we only draw the crop rectangle + handles. */}
          <View
            style={[
              styles.cropRect,
              {
                left: crop.left,
                top: crop.top,
                width: rectWidth,
                height: rectHeight,
              },
            ]}
          >
            {/* Dashed border */}
            <View style={styles.cropBorder} />

            {/* Corner circles just for visual hints */}
            <View style={[styles.cornerDot, { left: -5, top: -5 }]} />
            <View style={[styles.cornerDot, { right: -5, top: -5 }]} />
            <View style={[styles.cornerDot, { left: -5, bottom: -5 }]} />
            <View style={[styles.cornerDot, { right: -5, bottom: -5 }]} />

            {/* Edge handles */}
            <View
              style={[styles.edgeHandle, { left: -12, top: rectHeight / 2 - 15 }]}
              {...leftHandle.panHandlers}
            />
            <View
              style={[styles.edgeHandle, { right: -12, top: rectHeight / 2 - 15 }]}
              {...rightHandle.panHandlers}
            />
            <View
              style={[styles.edgeHandleHorizontal, { top: -12, left: rectWidth / 2 - 15 }]}
              {...topHandle.panHandlers}
            />
            <View
              style={[styles.edgeHandleHorizontal, { bottom: -12, left: rectWidth / 2 - 15 }]}
              {...bottomHandle.panHandlers}
            />
          </View>
        </View>

        {/* Bottom hint bar */}
        <View style={styles.bottomBar}>
          <MaterialIcons name="info-outline" size={16} color="#ccc" />
          <Text style={styles.bottomHint}>
            Drag the edges to freely crop. Sides cannot cross each other.
          </Text>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.65)',
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 10,
  },
  headerLight: {
    backgroundColor: '#1f1f1f',
  },
  headerDark: {
    backgroundColor: '#101010',
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  headerButton: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  headerButtonText: {
    color: '#0CC6FF',
    fontSize: 14,
    fontWeight: '500',
  },
  textLight: { color: '#ffffff' },
  textDark: { color: '#ffffff' },

  centerArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  cropRect: {
    position: 'absolute',
  },
  cropBorder: {
    flex: 1,
    borderWidth: 1.5,
    borderColor: '#0CC6FF',
    borderStyle: 'dashed',
  },
  cornerDot: {
    position: 'absolute',
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: '#0CC6FF',
  },
  edgeHandle: {
    position: 'absolute',
    width: 20,
    height: 30,
    borderRadius: 10,
    backgroundColor: 'rgba(12,198,255,0.9)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  edgeHandleHorizontal: {
    position: 'absolute',
    width: 30,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(12,198,255,0.9)',
    justifyContent: 'center',
    alignItems: 'center',
  },

  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  bottomHint: {
    marginLeft: 6,
    fontSize: 12,
    color: '#ccc',
  },
});
