import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedReaction, useSharedValue, withTiming } from 'react-native-reanimated';

interface ZoomableCanvasViewProps {
  children: React.ReactNode | ((transform: { scale: number; translateX: number; translateY: number }) => React.ReactNode);
  width: number;
  height: number;
  onZoomChange?: (zoom: number) => void;
  onTransformChange?: (transform: { scale: number; translateX: number; translateY: number }) => void;
  isDrawingEnabled?: boolean;
  hideZoomIndicator?: boolean;
  isDragDropEnabled?: boolean; // Disable double-tap zoom when drag-drop is enabled
  isDragging?: boolean; // Disable pan/zoom when dragging a segmented object
}

/**
 * ZoomableCanvasView - Matches AI mode zoom behavior exactly
 * 
 * Features:
 * - Canvas VISUALLY SCALES when zooming (1x to 2.5x)
 * - Pinch to zoom (2 fingers)
 * - Pan when zoomed (2 fingers)
 * - Double-tap toggle (100% ↔ 200%)
 * - Auto-disable during drawing/text editing
 * - Zoom indicator at bottom-left (matches AI mode)
 */
export default function ZoomableCanvasView({
  children,
  width,
  height,
  onZoomChange,
  onTransformChange,
  isDrawingEnabled = false,
  hideZoomIndicator = false,
  isDragDropEnabled = false,
  isDragging = false,
}: ZoomableCanvasViewProps) {
  const [zoomLevel, setZoomLevel] = useState(100);
  const [currentTransform, setCurrentTransform] = useState({ scale: 1, translateX: 0, translateY: 0 });

  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const savedTranslateX = useSharedValue(0);
  const savedTranslateY = useSharedValue(0);

  // Track zoom level changes only for UI display
  useAnimatedReaction(
    () => scale.value,
    (currentScale) => {
      const zoomPercent = Math.round(currentScale * 100);
      runOnJS(setZoomLevel)(zoomPercent);
      if (onZoomChange) {
        runOnJS(onZoomChange)(zoomPercent);
      }
    }
  );

  // Track transform changes for drawing coordinate adjustment
  useAnimatedReaction(
    () => ({ scale: scale.value, translateX: translateX.value, translateY: translateY.value }),
    (transform) => {
      runOnJS(setCurrentTransform)(transform);
      if (onTransformChange) {
        runOnJS(onTransformChange)(transform);
      }
    }
  );

  // Pinch gesture for zooming
  // Disable when dragging to prevent zooming while moving a segmented object
  const pinchGesture = Gesture.Pinch()
    .enabled(!isDragging) // Disable pinch when dragging
    .onUpdate((e) => {
      const newScale = Math.max(1, Math.min(savedScale.value * e.scale, 2.5));
      scale.value = newScale;

      // Reset translation immediately if zoomed back to 100%
      if (newScale <= 1.01) {
        translateX.value = 0;
        translateY.value = 0;
      }
    })
    .onEnd(() => {
      savedScale.value = scale.value;

      // Reset translation if zoomed back to 100%
      if (scale.value <= 1.01) {
        translateX.value = withTiming(0);
        translateY.value = withTiming(0);
        savedTranslateX.value = 0;
        savedTranslateY.value = 0;
      }
    });

  // Pan gesture - 1 finger when NOT drawing, 2 fingers when drawing
  // When drawing is enabled, completely disable pan to allow single-finger touches to pass through
  // Also disable pan when dragging a segmented object
  // Panning is ONLY allowed when zoomed in (scale > 1.01) to prevent dragging the canvas at 100% zoom
  const panGesture = Gesture.Pan()
    .enabled(!isDrawingEnabled && !isDragging) // Disable pan when drawing is enabled or when dragging
    .minPointers(1)
    .maxPointers(1)
    .onUpdate((e) => {
      // Only allow panning if zoomed in - prevent dragging at 100% zoom
      if (scale.value > 1.01) {
        translateX.value = savedTranslateX.value + e.translationX;
        translateY.value = savedTranslateY.value + e.translationY;
      }
      // Removed else block - no panning allowed when at 100% zoom
    })
    .onEnd(() => {
      // Reset translation if at 100% zoom to keep canvas centered
      if (scale.value <= 1.01) {
        translateX.value = withTiming(0);
        translateY.value = withTiming(0);
        savedTranslateX.value = 0;
        savedTranslateY.value = 0;
      } else {
        savedTranslateX.value = translateX.value;
        savedTranslateY.value = translateY.value;
      }
    });

  // Two-finger pan gesture for when drawing is enabled (for panning while zoomed)
  const twoFingerPanGesture = Gesture.Pan()
    .enabled(isDrawingEnabled && !isDragging) // Only enable when drawing is enabled, disable when dragging
    .minPointers(2)
    .maxPointers(2)
    .onUpdate((e) => {
      // Only allow panning if zoomed in
      if (scale.value > 1.01) {
        translateX.value = savedTranslateX.value + e.translationX;
        translateY.value = savedTranslateY.value + e.translationY;
      }
    })
    .onEnd(() => {
      savedTranslateX.value = translateX.value;
      savedTranslateY.value = translateY.value;
    });

  // Double tap gesture for quick zoom - disabled when drawing or drag-drop is enabled to avoid conflicts
  const doubleTapGesture = Gesture.Tap()
    .numberOfTaps(2)
    .enabled(!isDrawingEnabled && !isDragDropEnabled)
    .onEnd(() => {
      if (scale.value > 1.01) {
        // Reset to 100%
        scale.value = withTiming(1);
        translateX.value = withTiming(0);
        translateY.value = withTiming(0);
        savedScale.value = 1;
        savedTranslateX.value = 0;
        savedTranslateY.value = 0;
      } else {
        // Zoom to 200%
        scale.value = withTiming(2);
        savedScale.value = 2;
      }
    });

  // Combine gestures - use Simultaneous to allow both pinch and pan at same time
  // Race with doubleTap so double-tap takes priority when it's enabled
  // When drawing is enabled, use twoFingerPanGesture instead of panGesture
  const composedGesture = isDrawingEnabled
    ? Gesture.Race(
      doubleTapGesture,
      Gesture.Simultaneous(pinchGesture, twoFingerPanGesture)
    )
    : Gesture.Race(
      doubleTapGesture,
      Gesture.Simultaneous(pinchGesture, panGesture)
    );

  return (
    <View style={styles.container}>
      {/* 
        GestureDetector is always active
        When drawing is enabled:
        - Pinch requires 2+ fingers (won't interfere with 1-finger drawing)
        - Pan is disabled (twoFingerPanGesture only activates with 2+ fingers)
        - Single-finger touches should pass through to DrawingCanvas
      */}
      <GestureDetector gesture={composedGesture}>
        <Animated.View
          style={[
            styles.zoomContainer,
            {
              width: width,
              height: height,
              transform: [
                { translateX },
                { translateY },
                { scale },
              ],
            },
          ]}
        >
          {typeof children === 'function' ? children(currentTransform) : children}
        </Animated.View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  zoomContainer: {
    position: 'relative',
    // No overflow constraint - allows canvas to scale beyond bounds
  },
  zoomIndicator: {
    position: 'absolute',
    bottom: -45,
    left: -10,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    zIndex: 100,
  },
  zoomText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '600',
  },
});