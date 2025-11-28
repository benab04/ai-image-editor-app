import axios from 'axios';
import { readAsStringAsync } from 'expo-file-system/legacy';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Image,
  PanResponder,
  StyleSheet,
  Text,
  View,
} from 'react-native';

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
  useOnDeviceModel?: boolean; // Toggle for on-device vs API
}

const SEGMENT_API = 'https://keshavsharan1234--sam3-fastapi-fastapi-app.modal.run/segment';
const COMPOSE_API = 'https://vjsreekar--drag-drop-simple-fastapi-app.modal.run/compose';
const LONG_PRESS_DURATION = 2500;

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

// Apply mask to original image to extract colored object
const applyMaskToImage = async (
  imageUri: string,
  maskBase64: string
): Promise<string> => {
  try {
    // This would ideally be done with canvas manipulation
    // For now, we'll use the mask overlay from the API
    // In a full implementation, you'd use expo-image-manipulator or react-native-canvas

    // The API actually returns overlays_base64 which has the colored object!
    // We should use that instead of masks_base64

    return toDataUri(maskBase64);
  } catch (error) {
    console.error('Error applying mask:', error);
    return toDataUri(maskBase64);
  }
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
  useOnDeviceModel = false, // Default to API for now
}: GestureCoordinatorProps) {
  // Zoom states
  const [zoomLevel, setZoomLevel] = useState(100);
  const scale = useRef(new Animated.Value(1)).current;
  const translateX = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(0)).current;

  // Drag-drop states
  const [composing, setComposing] = useState(false);
  const [segmenting, setSegmenting] = useState(false);
  const [segmentedObject, setSegmentedObject] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [showHint, setShowHint] = useState(true);
  const [showRipple, setShowRipple] = useState(false);
  const [ripplePosition, setRipplePosition] = useState({ x: 0, y: 0 });

  // Ripple animation refs - multiple rings for spreading effect
  const rippleScale1 = useRef(new Animated.Value(0)).current;
  const rippleOpacity1 = useRef(new Animated.Value(1)).current;
  const rippleScale2 = useRef(new Animated.Value(0)).current;
  const rippleOpacity2 = useRef(new Animated.Value(1)).current;
  const rippleScale3 = useRef(new Animated.Value(0)).current;
  const rippleOpacity3 = useRef(new Animated.Value(1)).current;
  const rippleAnimationRef = useRef<Animated.CompositeAnimation | null>(null);

  // State to keep segmented object visible during composing
  const [placedPosition, setPlacedPosition] = useState<{ x: number; y: number } | null>(null);

  // Gesture tracking refs
  const initialTouchCount = useRef(0);
  const currentTouchCount = useRef(0);
  const initialPinchDistance = useRef<number | null>(null);
  const initialScale = useRef(1);
  const initialTranslate = useRef({ x: 0, y: 0 });

  // Drag-drop refs
  const dragPosition = useRef(new Animated.ValueXY()).current;
  const initialTouch = useRef<{ x: number; y: number } | null>(null);
  const longPressTimer = useRef<number | null>(null);
  const rippleTimer = useRef<number | null>(null);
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

  const startRippleEffect = (x: number, y: number) => {
    console.log('🌊 Ripple effect started at:', x, y);
    setRipplePosition({ x, y });
    setShowRipple(true);

    // Reset animation values
    rippleScale1.setValue(0);
    rippleOpacity1.setValue(1);
    rippleScale2.setValue(0);
    rippleOpacity2.setValue(1);
    rippleScale3.setValue(0);
    rippleOpacity3.setValue(1);

    // Create staggered ripple animations - each ring starts with delay
    const createRippleAnimation = (scaleAnim: Animated.Value, opacityAnim: Animated.Value, delay: number) => {
      return Animated.sequence([
        Animated.delay(delay),
        Animated.loop(
          Animated.sequence([
            Animated.parallel([
              Animated.timing(scaleAnim, {
                toValue: 2.5,
                duration: 2000,
                useNativeDriver: true,
              }),
              Animated.timing(opacityAnim, {
                toValue: 0,
                duration: 2000,
                useNativeDriver: true,
              }),
            ]),
            Animated.parallel([
              Animated.timing(scaleAnim, {
                toValue: 0,
                duration: 0,
                useNativeDriver: true,
              }),
              Animated.timing(opacityAnim, {
                toValue: 1,
                duration: 0,
                useNativeDriver: true,
              }),
            ]),
          ])
        ),
      ]);
    };

    // Start all three ripple rings with staggered delays
    rippleAnimationRef.current = Animated.parallel([
      createRippleAnimation(rippleScale1, rippleOpacity1, 0),
      createRippleAnimation(rippleScale2, rippleOpacity2, 400),
      createRippleAnimation(rippleScale3, rippleOpacity3, 800),
    ]);

    rippleAnimationRef.current.start();
    console.log('✅ Ripple animation started with 3 rings');
  };

  const stopRippleEffect = () => {
    console.log('🛑 Stopping ripple effect');
    if (rippleAnimationRef.current) {
      rippleAnimationRef.current.stop();
      rippleAnimationRef.current = null;
    }
    setShowRipple(false);
    rippleScale1.setValue(0);
    rippleOpacity1.setValue(0);
    rippleScale2.setValue(0);
    rippleOpacity2.setValue(0);
    rippleScale3.setValue(0);
    rippleOpacity3.setValue(0);
  };

  const segmentObject = async (tapX: number, tapY: number): Promise<string | null> => {
    try {
      console.log('🎯 Segmenting at:', tapX, tapY);
      setSegmenting(true);

      const actual = toActualCoords(tapX, tapY, canvasWidth, canvasHeight, imageWidth, imageHeight);
      if (!actual) {
        console.log('❌ Tap outside image bounds');
        setSegmenting(false);
        return null;
      }

      if (useOnDeviceModel) {
        // TODO: Implement on-device segmentation
        console.log('⚠️ On-device model not yet implemented, using API');
      }

      // Use API segmentation
      const image_base64 = await uriToBase64(imageUri);
      console.log('📡 Calling segmentation API...');

      const response = await axios.post<SegmentResponse>(
        SEGMENT_API,
        {
          image_base64,
          points: [[actual.x, actual.y]],
          labels: [1],
        },
        {
          headers: { 'Content-Type': 'application/json' },
          timeout: 30000, // 30 second timeout
        }
      );

      const data = response.data;

      // Try to use overlays (colored) first, fall back to masks (B&W)
      const hasOverlays = data.overlays_base64 && data.overlays_base64.length > 0;
      const hasMasks = data.masks_base64 && data.masks_base64.length > 0;

      if (!hasOverlays && !hasMasks) {
        console.log('❌ No masks or overlays returned');
        setSegmenting(false);
        return null;
      }

      const idx = hasOverlays
        ? Math.floor(data.overlays_base64.length / 2)
        : Math.floor(data.masks_base64.length / 2);

      // Use overlay (colored object on transparent bg) if available
      const segmentBase64 = hasOverlays
        ? data.overlays_base64[idx]
        : data.masks_base64[idx];

      console.log(`✅ Object segmented successfully (using ${hasOverlays ? 'overlay' : 'mask'})`);

      setSegmenting(false);
      return toDataUri(segmentBase64);
    } catch (error: any) {
      console.error('❌ Segmentation error:', error.message);
      setSegmenting(false);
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
        {
          headers: { 'Content-Type': 'application/json' },
          timeout: 60000, // 60 second timeout
        }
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
      onStartShouldSetPanResponder: () => enabled && !composing && !segmenting,
      onMoveShouldSetPanResponder: () => enabled && !composing && !segmenting,

      onPanResponderGrant: (evt, gestureState) => {
        if (!enabled || composing || segmenting) return;

        const touchCount = evt.nativeEvent.touches.length;
        initialTouchCount.current = touchCount;
        currentTouchCount.current = touchCount;

        console.log(`👆 Touch started - ${touchCount} finger(s)`);

        if (touchCount === 2) {
          console.log('🔍 Zoom mode activated (2 fingers)');

          if (longPressTimer.current) {
            console.log('⏹️ Cancelling long-press timer due to 2nd finger');
            clearTimeout(longPressTimer.current);
            longPressTimer.current = null;
          }

          initialTouch.current = null;

          const distance = getDistance(evt.nativeEvent.touches);
          initialPinchDistance.current = distance;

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
          const { locationX, locationY } = evt.nativeEvent;
          console.log('👆 Single finger touch at:', locationX, locationY);

          initialTouch.current = { x: locationX, y: locationY };
          setShowHint(false);

          // Start ripple effect after 1 second
          rippleTimer.current = setTimeout(() => {
            if (initialTouch.current && currentTouchCount.current === 1) {
              console.log('🌊 Starting ripple effect...');
              startRippleEffect(initialTouch.current.x, initialTouch.current.y);
            }
          }, 1000) as unknown as number;

          console.log('⏱️ Starting 2.5s timer...');
          longPressTimer.current = setTimeout(async () => {
            if (currentTouchCount.current !== 1) {
              console.log('⚠️ Touch count changed, aborting drag-drop');
              stopRippleEffect();
              return;
            }

            if (!initialTouch.current) {
              console.log('⚠️ Touch already released, aborting');
              stopRippleEffect();
              return;
            }

            console.log('⏱️ 2.5 second long press completed!');

            // Capture coordinates BEFORE async call
            const capturedTouch = { ...initialTouch.current };

            const extractedUri = await segmentObject(
              capturedTouch.x,
              capturedTouch.y
            );

            // Stop ripple effect when segmentation completes
            stopRippleEffect();

            // Check if touch was released during segmentation
            if (!initialTouch.current) {
              console.log('⚠️ Touch was released during segmentation, aborting drag-drop');
              return;
            }

            if (extractedUri) {
              console.log('✅ Drag-drop mode ACTIVATED');
              console.log('Segmented object URI length:', extractedUri.length);

              segmentedObjectRef.current = extractedUri;
              sourceCoordsRef.current = { x: capturedTouch.x, y: capturedTouch.y };
              isDraggingRef.current = true;

              setSegmentedObject(extractedUri);
              setIsDragging(true);

              console.log('State updated - isDragging:', true, 'segmentedObject set');
            } else {
              console.log('❌ Segmentation failed');
              initialTouch.current = null;
              setShowHint(true);
            }
          }, LONG_PRESS_DURATION) as unknown as number;
        }
      },

      onPanResponderMove: (evt, gestureState) => {
        if (!enabled || composing || segmenting) return;

        const touchCount = evt.nativeEvent.touches.length;

        if (touchCount !== currentTouchCount.current) {
          console.log(`🔄 Touch count changed: ${currentTouchCount.current} → ${touchCount}`);
          currentTouchCount.current = touchCount;

          if (touchCount === 2 && initialTouchCount.current === 1) {
            console.log('🔍 Switching to zoom mode (2nd finger added)');

            if (longPressTimer.current) {
              console.log('⏹️ Cancelling long-press timer');
              clearTimeout(longPressTimer.current);
              longPressTimer.current = null;
            }

            if (rippleTimer.current) {
              clearTimeout(rippleTimer.current);
              rippleTimer.current = null;
            }

            stopRippleEffect();
            initialTouch.current = null;

            const distance = getDistance(evt.nativeEvent.touches);
            initialPinchDistance.current = distance;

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
          const currentDistance = getDistance(evt.nativeEvent.touches);

          if (initialPinchDistance.current && currentDistance > 0) {
            const scaleChange = currentDistance / initialPinchDistance.current;
            let newScale = initialScale.current * scaleChange;

            // Clamp scale between 1x and 2.5x
            newScale = Math.max(1, Math.min(newScale, 2.5));

            scale.setValue(newScale);
            setZoomLevel(Math.round(newScale * 100));

            if (newScale > 1.01) {
              translateX.setValue(initialTranslate.current.x + gestureState.dx);
              translateY.setValue(initialTranslate.current.y + gestureState.dy);
            } else {
              translateX.setValue(0);
              translateY.setValue(0);
            }
          }
        } else if (touchCount === 1 && isDraggingRef.current) {
          dragPosition.x.setValue(gestureState.dx);
          dragPosition.y.setValue(gestureState.dy);
        }
      },

      onPanResponderRelease: async (evt, gestureState) => {
        console.log('👇 Touch released');

        // Clear long-press timer
        if (longPressTimer.current) {
          console.log('⏹️ Cancelling long-press timer on release');
          clearTimeout(longPressTimer.current);
          longPressTimer.current = null;
        }

        // Clear ripple timer
        if (rippleTimer.current) {
          clearTimeout(rippleTimer.current);
          rippleTimer.current = null;
        }

        // Stop ripple if not segmenting
        if (!segmenting) {
          stopRippleEffect();
        }

        const touchCount = currentTouchCount.current;

        if (touchCount === 2 || initialTouchCount.current === 2) {
          console.log('🔍 Zoom gesture ended');
          initialPinchDistance.current = null;
        } else if (touchCount === 1 || initialTouchCount.current === 1) {
          if (isDraggingRef.current && sourceCoordsRef.current && segmentedObjectRef.current) {
            console.log('📍 Drag-drop completed, composing...');

            const capturedSource = sourceCoordsRef.current;
            const { locationX, locationY } = evt.nativeEvent;

            // Store the placed position to keep showing segmented object during compose
            setPlacedPosition({ x: gestureState.dx, y: gestureState.dy });

            // Reset drag refs but keep the visual state until compose completes
            isDraggingRef.current = false;
            const capturedSegment = segmentedObjectRef.current;
            segmentedObjectRef.current = null;
            sourceCoordsRef.current = null;
            initialTouch.current = null;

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

            // Now clear the visual state after compose completes
            setIsDragging(false);
            setSegmentedObject(null);
            setPlacedPosition(null);
            dragPosition.setValue({ x: 0, y: 0 });
            setShowHint(true);
          } else {
            // Only clear initialTouch if NOT currently segmenting
            if (!segmenting) {
              console.log('⚠️ Touch released before drag-drop activated');
              initialTouch.current = null;
              setShowHint(true);
            } else {
              console.log('⏳ Touch released but segmentation in progress, keeping coordinates');
            }
          }
        }

        currentTouchCount.current = 0;
        initialTouchCount.current = 0;
      },

      onPanResponderTerminate: () => {
        console.log('⚠️ Gesture terminated');

        if (longPressTimer.current) {
          clearTimeout(longPressTimer.current);
          longPressTimer.current = null;
        }

        if (rippleTimer.current) {
          clearTimeout(rippleTimer.current);
          rippleTimer.current = null;
        }

        stopRippleEffect();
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
      if (rippleTimer.current) {
        clearTimeout(rippleTimer.current);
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
            transform: [{ translateX }, { translateY }, { scale }],
          },
        ]}
        {...panResponder.panHandlers}
      >
        {children}

        {/* Ripple effect during long press */}
        {showRipple && (
          <View style={styles.rippleContainer} pointerEvents="none">
            {/* Center dot - larger and more prominent */}
            <View
              style={[
                styles.centerDot,
                {
                  left: ripplePosition.x - 16,
                  top: ripplePosition.y - 16,
                },
              ]}
            />
            {/* First ripple ring */}
            <Animated.View
              style={[
                styles.ripple,
                {
                  left: ripplePosition.x - 60,
                  top: ripplePosition.y - 60,
                  transform: [{ scale: rippleScale1 }],
                  opacity: rippleOpacity1,
                },
              ]}
            />
            {/* Second ripple ring (staggered) */}
            <Animated.View
              style={[
                styles.ripple,
                styles.ripple2,
                {
                  left: ripplePosition.x - 60,
                  top: ripplePosition.y - 60,
                  transform: [{ scale: rippleScale2 }],
                  opacity: rippleOpacity2,
                },
              ]}
            />
            {/* Third ripple ring (more staggered) */}
            <Animated.View
              style={[
                styles.ripple,
                styles.ripple3,
                {
                  left: ripplePosition.x - 60,
                  top: ripplePosition.y - 60,
                  transform: [{ scale: rippleScale3 }],
                  opacity: rippleOpacity3,
                },
              ]}
            />
          </View>
        )}

        {/* Dragged segmented object - shows during drag */}
        {isDragging && segmentedObject && !placedPosition && (
          <Animated.View
            style={[
              styles.draggedObject,
              {
                width: canvasWidth,
                height: canvasHeight,
                transform: dragPosition.getTranslateTransform(),
              },
            ]}
            pointerEvents="none"
          >
            <Image
              source={{ uri: segmentedObject }}
              style={styles.segmentedImage}
              resizeMode="contain"
            />
          </Animated.View>
        )}

        {/* Placed segmented object - shows during composing */}
        {segmentedObject && placedPosition && (
          <View
            style={[
              styles.draggedObject,
              {
                width: canvasWidth,
                height: canvasHeight,
                transform: [
                  { translateX: placedPosition.x },
                  { translateY: placedPosition.y },
                ],
              },
            ]}
            pointerEvents="none"
          >
            <Image
              source={{ uri: segmentedObject }}
              style={styles.segmentedImage}
              resizeMode="contain"
            />
          </View>
        )}
      </Animated.View>

      <View style={styles.zoomIndicator}>
        <Text style={styles.zoomText}>{zoomLevel}%</Text>
      </View>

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
  rippleContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 10,
  },
  ripple: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 3,
    borderColor: '#1a73e8',
    backgroundColor: 'transparent',
  },
  ripple2: {
    borderWidth: 2,
    borderColor: '#4285f4',
  },
  ripple3: {
    borderWidth: 1.5,
    borderColor: '#64b5f6',
  },
  centerDot: {
    position: 'absolute',
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#1a73e8',
    shadowColor: '#1a73e8',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 10,
    elevation: 8,
    borderWidth: 3,
    borderColor: '#ffffff',
  },
  draggedObjectContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    zIndex: 15,
  },
  draggedObject: {
    position: 'absolute',
    left: 0,
    top: 0,
    zIndex: 15,
  },
  segmentedImage: {
    width: '100%',
    height: '100%',
    backgroundColor: 'transparent',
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