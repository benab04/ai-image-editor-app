import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Image,
  StyleSheet,
  PanResponder,
  Animated,
  ActivityIndicator,
  Text,
  PanResponderGestureState,
} from 'react-native';
import axios from 'axios';
import { readAsStringAsync } from 'expo-file-system/legacy';

interface SegmentResponse {
  num_masks: number;
  mask_shape: number[];
  image_shape: number[];
  masks_base64: string[];
  overlays_base64: string[];
  message: string;
}

interface ComposeResponse {
  image_base64: string;
  processing_time: number;
}

interface GestureCoordinatorProps {
  imageUri: string;
  canvasWidth: number;
  canvasHeight: number;
  imageWidth: number;
  imageHeight: number;
  onComposeComplete: (newImageUri: string) => void;
  children: React.ReactNode;
  enabled: boolean;
}

const SEGMENT_API = 'https://keshavsharan1234--sam3-fastapi-fastapi-app.modal.run/segment';
const COMPOSE_API = 'https://vjsreekar--drag-drop-simple-fastapi-app.modal.run/compose';
const LONG_PRESS_DURATION = 2500; // 2.5 seconds

const toActualCoords = (
  tapX: number,
  tapY: number,
  canvasWidth: number,
  canvasHeight: number,
  imageWidth: number,
  imageHeight: number
) => {
  const imageAspect = imageWidth / imageHeight;
  const canvasAspect = canvasWidth / canvasHeight;

  let drawnWidth: number;
  let drawnHeight: number;
  let offsetX = 0;
  let offsetY = 0;

  if (imageAspect > canvasAspect) {
    drawnWidth = canvasWidth;
    drawnHeight = canvasWidth / imageAspect;
    offsetY = (canvasHeight - drawnHeight) / 2;
  } else {
    drawnHeight = canvasHeight;
    drawnWidth = canvasHeight * imageAspect;
    offsetX = (canvasWidth - drawnWidth) / 2;
  }

  if (
    tapX < offsetX ||
    tapX > offsetX + drawnWidth ||
    tapY < offsetY ||
    tapY > offsetY + drawnHeight
  ) {
    return null;
  }

  const relX = (tapX - offsetX) / drawnWidth;
  const relY = (tapY - offsetY) / drawnHeight;

  return {
    x: Math.round(relX * imageWidth),
    y: Math.round(relY * imageHeight),
  };
};

const toDataUri = (base64: string): string =>
  base64.startsWith('data:') ? base64 : `data:image/png;base64,${base64}`;

const uriToBase64 = async (uri: string): Promise<string> => {
  if (uri.startsWith('data:')) {
    return uri.split(',')[1];
  }
  return readAsStringAsync(uri, { encoding: 'base64' });
};

export default function GestureCoordinator({
  imageUri,
  canvasWidth,
  canvasHeight,
  imageWidth,
  imageHeight,
  onComposeComplete,
  children,
  enabled,
}: GestureCoordinatorProps) {
  // Zoom states
  const [zoomLevel, setZoomLevel] = useState(100);
  const scale = useRef(new Animated.Value(1)).current;
  const translateX = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(0)).current;

  // Drag-drop states
  const [composing, setComposing] = useState(false);
  const [segmentedObject, setSegmentedObject] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [showHint, setShowHint] = useState(true);

  // Gesture tracking refs
  const initialTouchCount = useRef(0);
  const currentTouchCount = useRef(0); // Track CURRENT touch count
  const initialPinchDistance = useRef<number | null>(null);
  const initialScale = useRef(1);
  const initialTranslate = useRef({ x: 0, y: 0 });
  const lastPinchDistance = useRef<number | null>(null);

  // Drag-drop refs
  const dragPosition = useRef(new Animated.ValueXY()).current;
  const initialTouch = useRef<{ x: number; y: number } | null>(null);
  const longPressTimer = useRef<number | null>(null);
  const isDraggingRef = useRef(false);
  const segmentedObjectRef = useRef<string | null>(null);
  const sourceCoordsRef = useRef<{ x: number; y: number } | null>(null);

  const getDistance = (touches: any[]) => {
    if (touches.length < 2) return 0;
    const [touch1, touch2] = touches;
    const dx = touch1.pageX - touch2.pageX;
    const dy = touch1.pageY - touch2.pageY;
    return Math.sqrt(dx * dx + dy * dy);
  };

  const segmentObject = async (tapX: number, tapY: number): Promise<string | null> => {
    try {
      console.log('🎯 Segmenting at:', tapX, tapY);

      const actual = toActualCoords(tapX, tapY, canvasWidth, canvasHeight, imageWidth, imageHeight);
      if (!actual) {
        console.log('❌ Tap outside image bounds');
        return null;
      }

      const image_base64 = await uriToBase64(imageUri);
      console.log("segmentation starting")

      const response = await axios.post<SegmentResponse>(
        SEGMENT_API,
        {
          image_base64,
          points: [[actual.x, actual.y]],
          labels: [1],
        },
        { headers: { 'Content-Type': 'application/json' } }
      );

      const data = response.data;
      if (!data.masks_base64 || data.masks_base64.length === 0) {
        console.log('❌ No masks returned');
        return null;
      }

      const idx = Math.floor(data.masks_base64.length / 2);
      const maskBase64 = data.masks_base64[idx];
      console.log('✅ Object segmented successfully');

      return toDataUri(maskBase64);
    } catch (error: any) {
      console.error('❌ Segmentation error:', error.message);
      return null;
    }
  };

  const composeObject = async (
    sourceX: number,
    sourceY: number,
    targetX: number,
    targetY: number
  ) => {
    try {
      console.log('🔄 Composing...');
      setComposing(true);

      const image_base64 = await uriToBase64(imageUri);

      const response = await axios.post<ComposeResponse>(
        COMPOSE_API,
        {
          image_base64,
          source_x: sourceX,
          source_y: sourceY,
          target_x: targetX,
          target_y: targetY,
          task: 'harmonization',
          sample_steps: 50,
          guidance_scale: 5,
        },
        { headers: { 'Content-Type': 'application/json' } }
      );

      const composedImageUri = toDataUri(response.data.image_base64);
      console.log('✅ Composition complete');
      onComposeComplete(composedImageUri);
    } catch (error: any) {
      console.error('❌ Composition error:', error.message);
      onComposeComplete(imageUri);
    } finally {
      setComposing(false);
    }
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => enabled && !composing,
      onMoveShouldSetPanResponder: () => enabled && !composing,

      onPanResponderGrant: (evt, gestureState) => {
        if (!enabled || composing) return;

        const touchCount = evt.nativeEvent.touches.length;
        initialTouchCount.current = touchCount;
        currentTouchCount.current = touchCount;

        console.log(`👆 Touch started - ${touchCount} finger(s)`);

        if (touchCount === 2) {
          // TWO FINGERS - Zoom mode
          console.log('🔍 Zoom mode activated (2 fingers)');

          // CLEAR LONG-PRESS TIMER IMMEDIATELY
          if (longPressTimer.current) {
            console.log('⏹️ Cancelling long-press timer due to 2nd finger');
            clearTimeout(longPressTimer.current);
            longPressTimer.current = null;
          }

          // Clear any drag-drop state
          initialTouch.current = null;

          const distance = getDistance(evt.nativeEvent.touches);
          initialPinchDistance.current = distance;
          lastPinchDistance.current = distance;

          // Get current scale value
          scale.stopAnimation((value) => {
            initialScale.current = value;
          });
          translateX.stopAnimation((value) => {
            initialTranslate.current.x = value;
          });
          translateY.stopAnimation((value) => {
            initialTranslate.current.y = value;
          });
        } else if (touchCount === 1) {
          // ONE FINGER - Potential drag-drop mode
          const { locationX, locationY } = evt.nativeEvent;
          console.log('👆 Single finger touch at:', locationX, locationY);

          initialTouch.current = { x: locationX, y: locationY };
          setShowHint(false);

          // Start long-press timer (2.5 seconds)
          console.log('⏱️ Starting 2.5s timer...');
          longPressTimer.current = setTimeout(async () => {
            // Check if still only 1 finger
            if (currentTouchCount.current !== 1) {
              console.log('⚠️ Touch count changed, aborting drag-drop');
              return;
            }

            if (!initialTouch.current) return;

            console.log('⏱️ 2.5 second long press completed!');

            const extractedUri = await segmentObject(
              initialTouch.current.x,
              initialTouch.current.y
            );

            if (extractedUri) {
              console.log('✅ Drag-drop mode ACTIVATED');

              segmentedObjectRef.current = extractedUri;
              sourceCoordsRef.current = { x: initialTouch.current.x, y: initialTouch.current.y };
              isDraggingRef.current = true;

              setSegmentedObject(extractedUri);
              setIsDragging(true);
            } else {
              console.log('❌ Segmentation failed');
              initialTouch.current = null;
              setShowHint(true);
            }
          }, LONG_PRESS_DURATION) as unknown as number;
        }
      },

      onPanResponderMove: (evt, gestureState) => {
        if (!enabled || composing) return;

        const touchCount = evt.nativeEvent.touches.length;

        // Update current touch count
        if (touchCount !== currentTouchCount.current) {
          console.log(`🔄 Touch count changed: ${currentTouchCount.current} → ${touchCount}`);
          currentTouchCount.current = touchCount;

          // If 2nd finger added, cancel drag-drop timer and switch to zoom
          if (touchCount === 2 && initialTouchCount.current === 1) {
            console.log('🔍 Switching to zoom mode (2nd finger added)');

            // Cancel long-press timer
            if (longPressTimer.current) {
              console.log('⏹️ Cancelling long-press timer');
              clearTimeout(longPressTimer.current);
              longPressTimer.current = null;
            }

            // Clear drag-drop state
            initialTouch.current = null;

            // Initialize zoom
            const distance = getDistance(evt.nativeEvent.touches);
            initialPinchDistance.current = distance;
            lastPinchDistance.current = distance;

            scale.stopAnimation((value) => {
              initialScale.current = value;
            });
            translateX.stopAnimation((value) => {
              initialTranslate.current.x = value;
            });
            translateY.stopAnimation((value) => {
              initialTranslate.current.y = value;
            });
          }
        }

        if (touchCount === 2) {
          // TWO FINGERS - Handle zoom
          const currentDistance = getDistance(evt.nativeEvent.touches);

          if (initialPinchDistance.current && currentDistance > 0) {
            const scaleChange = currentDistance / initialPinchDistance.current;
            let newScale = initialScale.current * scaleChange;

            // Clamp scale between 1x and 2.5x
            newScale = Math.max(1, Math.min(newScale, 2.5));

            scale.setValue(newScale);
            setZoomLevel(Math.round(newScale * 100));

            // Handle panning when zoomed
            if (newScale > 1.01) {
              translateX.setValue(initialTranslate.current.x + gestureState.dx);
              translateY.setValue(initialTranslate.current.y + gestureState.dy);
            } else {
              translateX.setValue(0);
              translateY.setValue(0);
            }
          }
        } else if (touchCount === 1 && isDraggingRef.current) {
          // ONE FINGER + DRAGGING - Handle drag
          dragPosition.x.setValue(gestureState.dx);
          dragPosition.y.setValue(gestureState.dy);
        }
      },

      onPanResponderRelease: async (evt, gestureState) => {
        console.log('👇 Touch released');

        // Clear long-press timer
        if (longPressTimer.current) {
          clearTimeout(longPressTimer.current);
          longPressTimer.current = null;
        }

        const touchCount = currentTouchCount.current;

        if (touchCount === 2 || initialTouchCount.current === 2) {
          // TWO FINGERS - Finalize zoom
          console.log('🔍 Zoom gesture ended');
          initialPinchDistance.current = null;
          lastPinchDistance.current = null;
        } else if (touchCount === 1 || initialTouchCount.current === 1) {
          // ONE FINGER - Check if we were dragging
          if (isDraggingRef.current && sourceCoordsRef.current && segmentedObjectRef.current) {
            console.log('📍 Drag-drop completed, composing...');

            const capturedSource = sourceCoordsRef.current;

            // Reset drag state
            isDraggingRef.current = false;
            segmentedObjectRef.current = null;
            sourceCoordsRef.current = null;
            setIsDragging(false);
            setSegmentedObject(null);
            dragPosition.setValue({ x: 0, y: 0 });
            initialTouch.current = null;

            const { locationX, locationY } = evt.nativeEvent;

            const actualSource = toActualCoords(
              capturedSource.x,
              capturedSource.y,
              canvasWidth,
              canvasHeight,
              imageWidth,
              imageHeight
            );

            const actualTarget = toActualCoords(
              locationX,
              locationY,
              canvasWidth,
              canvasHeight,
              imageWidth,
              imageHeight
            );

            if (actualSource && actualTarget) {
              await composeObject(
                actualSource.x,
                actualSource.y,
                actualTarget.x,
                actualTarget.y
              );
            } else {
              onComposeComplete(imageUri);
            }

            setShowHint(true);
          } else {
            console.log('⚠️ Touch released before long-press completed');
            initialTouch.current = null;
            setShowHint(true);
          }
        }

        // Reset touch counts
        currentTouchCount.current = 0;
        initialTouchCount.current = 0;
      },

      onPanResponderTerminate: () => {
        console.log('⚠️ Gesture terminated');

        if (longPressTimer.current) {
          clearTimeout(longPressTimer.current);
          longPressTimer.current = null;
        }

        isDraggingRef.current = false;
        segmentedObjectRef.current = null;
        sourceCoordsRef.current = null;
        setIsDragging(false);
        setSegmentedObject(null);
        dragPosition.setValue({ x: 0, y: 0 });
        initialTouch.current = null;
        setShowHint(true);
        currentTouchCount.current = 0;
        initialTouchCount.current = 0;
      },
    })
  ).current;

  useEffect(() => {
    return () => {
      if (longPressTimer.current) {
        clearTimeout(longPressTimer.current);
      }
    };
  }, []);

  return (
    <View style={styles.container}>
      <Animated.View
        style={[
          styles.zoomContainer,
          {
            width: canvasWidth,
            height: canvasHeight,
            transform: [
              { translateX },
              { translateY },
              { scale },
            ],
          },
        ]}
        {...panResponder.panHandlers}
      >
        {children}

        {/* Dragged object overlay */}
        {isDragging && segmentedObject && (
          <Animated.View
            style={[
              styles.draggedObject,
              {
                transform: dragPosition.getTranslateTransform(),
                opacity: 0.8,
              },
            ]}
            pointerEvents="none"
          >
            <Image
              source={{ uri: segmentedObject }}
              style={styles.objectImage}
              resizeMode="contain"
            />
          </Animated.View>
        )}
      </Animated.View>

      {/* Zoom indicator */}
      <View style={styles.zoomIndicator}>
        <Text style={styles.zoomText}>{zoomLevel}%</Text>
      </View>

      {/* Active indicator */}
      {isDragging && !composing && (
        <View style={styles.activeOverlay} pointerEvents="none">
          <View style={styles.activeBox}>
            <Text style={styles.activeText}>Dragging - Release to place</Text>
          </View>
        </View>
      )}

      {/* Composing overlay */}
      {composing && (
        <View style={styles.loadingOverlay} pointerEvents="none">
          <ActivityIndicator size="large" color="#31a8ff" />
          <Text style={styles.loadingText}>Composing image...</Text>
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
  },
  draggedObject: {
    position: 'absolute',
    width: 150,
    height: 150,
    left: 0,
    top: 0,
    zIndex: 10,
  },
  objectImage: {
    width: '100%',
    height: '100%',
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
  hintOverlay: {
    position: 'absolute',
    top: 20,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 5,
  },
  hintBox: {
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
  },
  hintText: {
    color: '#ffffff',
    fontSize: 13,
    textAlign: 'center',
  },
  activeOverlay: {
    position: 'absolute',
    top: 20,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 5,
  },
  activeBox: {
    backgroundColor: 'rgba(26, 115, 232, 0.9)',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
  },
  activeText: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '600',
    textAlign: 'center',
  },
  loadingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 20,
  },
  loadingText: {
    color: '#ffffff',
    fontSize: 16,
    marginTop: 12,
    fontWeight: '600',
  },
});