import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { runOnJS, useAnimatedReaction, useSharedValue, withTiming } from 'react-native-reanimated';

interface ZoomableCanvasViewProps {
  children: React.ReactNode;
  width: number;
  height: number;
  onZoomChange?: (zoom: number) => void;
  isDrawingEnabled?: boolean;
  hideZoomIndicator?: boolean;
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
  isDrawingEnabled = false,
  hideZoomIndicator = false
}: ZoomableCanvasViewProps) {
  const [zoomLevel, setZoomLevel] = useState(100);

  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const savedTranslateX = useSharedValue(0);
  const savedTranslateY = useSharedValue(0);

  // Track zoom level changes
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

  // Pinch gesture for zooming - DISABLED when drawing
  const pinchGesture = Gesture.Pinch()
    .enabled(!isDrawingEnabled)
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

  // Pan gesture - DISABLED when drawing, requires 2 fingers
  const panGesture = Gesture.Pan()
    .minPointers(2)
    .enabled(!isDrawingEnabled)
    .onUpdate((e) => {
      // Only allow panning if zoomed in
      if (scale.value > 1.01) {
        translateX.value = savedTranslateX.value + e.translationX;
        translateY.value = savedTranslateY.value + e.translationY;
      } else {
        // Reset to center if not zoomed
        translateX.value = 0;
        translateY.value = 0;
      }
    })
    .onEnd(() => {
      if (scale.value > 1.01) {
        savedTranslateX.value = translateX.value;
        savedTranslateY.value = translateY.value;
      } else {
        // Ensure saved values are also reset
        savedTranslateX.value = 0;
        savedTranslateY.value = 0;
      }
    });

  // Double tap gesture for quick zoom - DISABLED when drawing
  const doubleTapGesture = Gesture.Tap()
    .numberOfTaps(2)
    .enabled(!isDrawingEnabled)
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

  // Combine gestures
  const composedGesture = Gesture.Race(
    doubleTapGesture,
    Gesture.Simultaneous(pinchGesture, panGesture)
  );

  return (
    <View style={styles.container}>
      <GestureDetector gesture={composedGesture}>
        {/* 
          CRITICAL: Direct transform application to Animated.View
          This makes the canvas ACTUALLY SCALE UP visually (like AI mode)
        */}
        <Animated.View
          style={[
            styles.zoomContainer,
            {
              width: width,
              height: height,
              transform: [
                { translateX: translateX.value },
                { translateY: translateY.value },
                { scale: scale.value },
              ],
            },
          ]}
        >
          {children}
        </Animated.View>
      </GestureDetector>

      {/* Zoom indicator - positioned bottom-left, matching AI mode */}
      {!hideZoomIndicator && (
        <View style={styles.zoomIndicator}>
          <Text style={styles.zoomText}>{zoomLevel}%</Text>
        </View>
      )}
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