import axios from 'axios';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Image,
  PanResponder,
  StyleSheet,
  Text,
  View
} from 'react-native';
import { useFetchOriginalCoordinates } from '../../contexts/FetchOriginalCoordinatesContext';
import { convertImageToBase64 } from '../../utils/imageUtils';

interface SegmentResponse {
  image_base64: string;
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

const SEGMENT_API = 'https://uditangshu--adobe-backend-api-fastapi-app.modal.run/api/segment';
const COMPOSE_API = 'https://uditangshu--adobe-backend-api-fastapi-app.modal.run/api/dnd/relocate';
const LONG_PRESS_DURATION = 2500; // 2.5 seconds
const RIPPLE_START_DELAY = 1000; // 1 second

const toDataUri = (base64: string): string =>
  base64.startsWith('data:') ? base64 : `data:image/png;base64,${base64}`;

const uriToBase64 = async (uri: string): Promise<string> => {
  return convertImageToBase64(uri);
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
  // Get coordinate conversion from context
  const { convertToOriginalCoordinates, setRenderedDimensions, ratios } = useFetchOriginalCoordinates();

  // Log when ratios change
  useEffect(() => {
    if (ratios) {
      console.log('🔢 GestureCoordinator: Ratios available:', ratios);
    } else {
      console.log('⚠️ GestureCoordinator: Ratios not available yet');
    }
  }, [ratios]);

  // Zoom states
  const [zoomLevel, setZoomLevel] = useState(100);
  const scale = useRef(new Animated.Value(1)).current;
  const translateX = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(0)).current;

  // Drag-drop states
  const [composing, setComposing] = useState(false);
  const [segmentedObject, setSegmentedObject] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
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

  // Gesture tracking refs
  const initialTouchCount = useRef(0);
  const currentTouchCount = useRef(0);
  const initialPinchDistance = useRef<number | null>(null);
  const initialScale = useRef(1);
  const initialTranslate = useRef({ x: 0, y: 0 });
  const lastPinchDistance = useRef<number | null>(null);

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
      console.log("🎯 Segmentation starting")
      console.log('📍 Screen tap coordinates (x, y):', tapX, tapY);

      // Check if ratios are available
      if (!ratios) {
        console.log('❌ Cannot segment - ratios not calculated yet', { ratios });
        return null;
      }

      console.log('✅ Using ratios:', ratios);

      const originalCoords = convertToOriginalCoordinates(tapX, tapY);

      if (!originalCoords) {
        console.log('❌ Cannot calculate coordinates - conversion failed');
        return null;
      }

      console.log('📍 Sending to API coordinates (x, y):', originalCoords.x, originalCoords.y);

      const image_base64 = await uriToBase64(imageUri);

      const segmentPayload = {
        image_base64,
        points: [[originalCoords.x, originalCoords.y]],
      };

      console.log('📤 Segment API payload - points:', segmentPayload.points);

      const response = await axios.post<SegmentResponse>(
        SEGMENT_API,
        segmentPayload,
        { headers: { 'Content-Type': 'application/json' } }
      );

      const data = response.data;
      if (!data.image_base64) {
        console.log('❌ No image returned');
        return null;
      }

      console.log('✅ Object segmented successfully');

      return toDataUri(data.image_base64);
    } catch (error: any) {
      console.error('❌ Segmentation error:', error.message);
      return null;
    }
  };

  const composeObject = async (
    sourceScreenX: number,
    sourceScreenY: number,
    targetScreenX: number,
    targetScreenY: number
  ) => {
    try {
      const sourceOriginal = convertToOriginalCoordinates(sourceScreenX, sourceScreenY);
      const targetOriginal = convertToOriginalCoordinates(targetScreenX, targetScreenY);

      if (!sourceOriginal || !targetOriginal) {
        console.log('❌ Cannot calculate coordinates - ratios not ready yet');
        onComposeComplete(imageUri);
        return;
      }

      console.log('🔄 Composing from screen (x, y):', sourceScreenX, sourceScreenY, 'to screen (x, y):', targetScreenX, targetScreenY);
      console.log('🔄 Composing from image (x, y):', sourceOriginal.x, sourceOriginal.y, 'to image (x, y):', targetOriginal.x, targetOriginal.y);
      setComposing(true);

      const image_base64 = await uriToBase64(imageUri);

      const composePayload = {
        image_base64,
        old_coordinates: [sourceOriginal.x, sourceOriginal.y],
        new_coordinates: [targetOriginal.x, targetOriginal.y],
      };

      console.log('📤 Compose API payload - old_coordinates:', composePayload.old_coordinates, 'new_coordinates:', composePayload.new_coordinates);

      const response = await axios.post<ComposeResponse>(
        COMPOSE_API,
        composePayload,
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

          // Clear ripple timer
          if (rippleTimer.current) {
            clearTimeout(rippleTimer.current);
            rippleTimer.current = null;
          }

          // Stop ripple effect
          stopRippleEffect();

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

          console.log('👆 Single finger touch at (x, y):', locationX, locationY);

          // Show converted coordinates immediately
          const convertedCoords = convertToOriginalCoordinates(locationX, locationY);
          if (convertedCoords) {
            console.log('📍 Converted image coordinates (x, y):', convertedCoords.x, convertedCoords.y);
          }

          initialTouch.current = { x: locationX, y: locationY };

          // Start ripple effect after 1 second
          rippleTimer.current = setTimeout(() => {
            if (initialTouch.current && currentTouchCount.current === 1) {
              console.log('🌊 Starting ripple effect...');
              startRippleEffect(initialTouch.current.x, initialTouch.current.y);
            }
          }, RIPPLE_START_DELAY) as unknown as number;

          // Start long-press timer (2.5 seconds)
          console.log('⏱️ Starting 2.5s timer...');
          longPressTimer.current = setTimeout(async () => {
            // Check if still only 1 finger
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

              segmentedObjectRef.current = extractedUri;
              sourceCoordsRef.current = { x: capturedTouch.x, y: capturedTouch.y };
              isDraggingRef.current = true;

              setSegmentedObject(extractedUri);
              setIsDragging(true);
            } else {
              console.log('❌ Segmentation failed');
              initialTouch.current = null;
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

            // Clear ripple timer
            if (rippleTimer.current) {
              clearTimeout(rippleTimer.current);
              rippleTimer.current = null;
            }

            // Stop ripple effect
            stopRippleEffect();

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
          console.log('⏹️ Cancelling long-press timer on release');
          clearTimeout(longPressTimer.current);
          longPressTimer.current = null;
        }

        // Clear ripple timer
        if (rippleTimer.current) {
          clearTimeout(rippleTimer.current);
          rippleTimer.current = null;
        }

        // Stop ripple effect
        stopRippleEffect();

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

            await composeObject(
              capturedSource.x,
              capturedSource.y,
              locationX,
              locationY
            );
          } else {
            console.log('⚠️ Touch released before long-press completed');
            initialTouch.current = null;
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
    <View
      style={styles.container}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        setRenderedDimensions(width, height);
      }}
    >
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

        {/* Dragged object overlay */}
        {isDragging && segmentedObject && (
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
  draggedObject: {
    position: 'absolute',
    left: 0,
    top: 0,
    zIndex: 15,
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