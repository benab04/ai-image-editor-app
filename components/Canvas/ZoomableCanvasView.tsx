import React, { useState } from 'react';
import { View, StyleSheet, Text } from 'react-native';
import { useSharedValue, useAnimatedReaction, runOnJS } from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';

interface ZoomableCanvasViewProps {
  children: React.ReactNode;
  width: number;
  height: number;
  onZoomChange?: (zoom: number) => void;
}

export default function ZoomableCanvasView({ 
  children,
  width, 
  height,
  onZoomChange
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

  // Pinch gesture for zooming
  const pinchGesture = Gesture.Pinch()
    .onUpdate((e) => {
      scale.value = Math.max(1, Math.min(savedScale.value * e.scale, 3));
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

  // Pan gesture - ONLY ACTIVE when zoomed in (scale > 1)
  const panGesture = Gesture.Pan()
    .enabled(true)
    .onStart(() => {
      // Check if we're zoomed in before allowing pan
      'worklet';
      return scale.value > 1.01;
    })
    .onUpdate((e) => {
      'worklet';
      // Only allow panning if zoomed in
      if (scale.value > 1.01) {
        translateX.value = savedTranslateX.value + e.translationX;
        translateY.value = savedTranslateY.value + e.translationY;
      }
    })
    .onEnd(() => {
      'worklet';
      if (scale.value > 1.01) {
        savedTranslateX.value = translateX.value;
        savedTranslateY.value = translateY.value;
      }
    });

  // Double tap gesture for quick zoom
  const doubleTapGesture = Gesture.Tap()
    .numberOfTaps(2)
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

  // Combine gestures - Pinch and double-tap always work, pan only when zoomed
  const composedGesture = Gesture.Race(
    doubleTapGesture,
    Gesture.Simultaneous(pinchGesture, panGesture)
  );

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { scale: scale.value },
    ],
  }));

  return (
    <View style={styles.container}>
      <GestureDetector gesture={composedGesture}>
        <Animated.View style={[{ width, height }, animatedStyle]}>
          {children}
        </Animated.View>
      </GestureDetector>

      <View style={styles.zoomIndicator}>
        <Text style={styles.zoomText}>{zoomLevel}%</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  zoomIndicator: {
    position: 'absolute',
    bottom: 10,
    left: 20,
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