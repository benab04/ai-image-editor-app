import React, { useState } from 'react';
import { View, StyleSheet, Image, Text } from 'react-native';
import { useSharedValue, useAnimatedReaction, runOnJS } from 'react-native-reanimated';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, withTiming } from 'react-native-reanimated';

interface ZoomableCanvasProps {
  imageUri?: string;
  width: number;
  height: number;
  isDarkMode?: boolean;
  hasImage?: boolean;
  children?: React.ReactNode;
  onZoomChange?: (zoom: number) => void;
  isDrawingEnabled?: boolean;
}

export default function ZoomableCanvas({ 
  imageUri,
  width, 
  height,
  isDarkMode = false,
  hasImage = false,
  children,
  onZoomChange,
  isDrawingEnabled = false
}: ZoomableCanvasProps) {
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

  // Pan gesture - DISABLED when drawing, requires 2 fingers
  const panGesture = Gesture.Pan()
    .minPointers(2)
    .enabled(!isDrawingEnabled)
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

  // Combine gestures - all disabled when drawing is enabled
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
    <View style={styles.outerContainer}>
      {/* Canvas/Image Container */}
      <View style={styles.canvasWrapper}>
        <GestureDetector gesture={composedGesture}>
          <Animated.View style={[{ width, height }, animatedStyle]}>
            {hasImage && imageUri ? (
              <>
                <Image
                  source={{ uri: imageUri }}
                  style={{ 
                    width, 
                    height,
                    borderRadius: 8,
                  }}
                  resizeMode="contain"
                />
                {children}
              </>
            ) : (
              <View style={[
                styles.canvas,
                { 
                  width, 
                  height,
                  backgroundColor: isDarkMode ? '#2a2a2a' : '#ffffff',
                  borderColor: isDarkMode ? '#404040' : '#e0e0e0'
                }
              ]}>
                {children}
              </View>
            )}
          </Animated.View>
        </GestureDetector>
      </View>

      {/* Zoom indicator positioned below the image on the left */}
      <View style={styles.zoomIndicatorContainer}>
        <View style={styles.zoomIndicator}>
          <Text style={styles.zoomText}>{zoomLevel}%</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outerContainer: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  canvasWrapper: {
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  canvas: {
    borderRadius: 8,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  zoomIndicatorContainer: {
    width: '100%',
    alignItems: 'flex-start',
    marginTop: 16,
    paddingRight: 300,
  },
  zoomIndicator: {
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  zoomText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '600',
  },
});