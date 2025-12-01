import axios from 'axios';
import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Image,
  PanResponder,
  StyleSheet,
  Text,
  View
} from 'react-native';
import { useSAM } from '../../contexts/SAMContext';
import { convertImageToBase64 } from '../../utils/imageUtils';
import { isPointInBase64Mask } from '../../utils/maskUtils';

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
  // DnD selection mode (pre-fetched masks available)
  dndMode?: boolean;
}

const SEGMENT_API = 'https://keshavsharan1234--adobe-backend-api-webapp-serve.modal.run/api/segment';
const COMPOSE_API = 'https://keshavsharan1234--adobe-backend-api-webapp-serve.modal.run/api/dnd/relocate';
const LONG_PRESS_DURATION = 2500; // 2.5 seconds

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
  dndMode,
}: GestureCoordinatorProps) {
  // Local dimension tracking
  const [originalWidth, setOriginalWidth] = useState<number | null>(null);
  const [originalHeight, setOriginalHeight] = useState<number | null>(null);
  const [renderedWidth, setRenderedWidth] = useState<number | null>(null);
  const [renderedHeight, setRenderedHeight] = useState<number | null>(null);

  // Coordinate conversion ratios
  const [widthRatio, setWidthRatio] = useState<number | null>(null);
  const [heightRatio, setHeightRatio] = useState<number | null>(null);

  // Store ratios in refs for immediate synchronous access
  const widthRatioRef = useRef<number | null>(null);
  const heightRatioRef = useRef<number | null>(null);

  // Zoom states
  const [zoomLevel, setZoomLevel] = useState(100);
  const scale = useRef(new Animated.Value(1)).current;
  const translateX = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(0)).current;

  // Drag-drop states
  const [composing, setComposing] = useState(false);
  const [segmentedObject, setSegmentedObject] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [selectedMaskIndices, setSelectedMaskIndices] = useState<number[]>([]);

  // Gesture tracking refs
  const initialTouchCount = useRef(0);
  const currentTouchCount = useRef(0); // Track CURRENT touch count
  const initialPinchDistance = useRef<number | null>(null);
  const initialScale = useRef(1);
  const initialTranslate = useRef({ x: 0, y: 0 });
  const lastPinchDistance = useRef<number | null>(null);

  // Drag-drop refs
  const dragPosition = useRef(new Animated.ValueXY()).current;
  const baseDragPosition = useRef<{ x: number; y: number }>({ x: 0, y: 0 }); // Store base position
  const initialTouch = useRef<{ x: number; y: number } | null>(null);
  const savedTouchCoords = useRef<{ x: number; y: number } | null>(null); // Save coords for async operations
  const longPressTimer = useRef<number | null>(null);
  const isDraggingRef = useRef(false);
  const segmentedObjectRef = useRef<string | null>(null);
  const sourceCoordsRef = useRef<{ x: number; y: number } | null>(null);
  const currentImageUri = useRef<string>(imageUri); // Track current image URI

  const sam = useSAM();

  const getDistance = (touches: any[]) => {
    if (touches.length < 2) return 0;
    const [touch1, touch2] = touches;
    const dx = touch1.pageX - touch2.pageX;
    const dy = touch1.pageY - touch2.pageY;
    return Math.sqrt(dx * dx + dy * dy);
  };

  // Try toggle selection by checking each pre-fetched mask for the tapped point
  const tryToggleSelectionFromMasks = async (tapX: number, tapY: number) => {
    try {
      if (!sam || !sam.masks || sam.masks.length === 0) return null;

      const originalCoords = convertToOriginalCoordinates(tapX, tapY);
      if (!originalCoords) return null;

      for (let i = 0; i < sam.masks.length; i++) {
        const maskB64 = sam.masks[i];
        const hit = await isPointInBase64Mask(maskB64, originalCoords.x, originalCoords.y);
        if (hit) {
          sam.toggleSelectMask(i);
          setSelectedMaskIndices(prev => prev.includes(i) ? prev.filter(x => x !== i) : [...prev, i]);
          return i;
        }
      }
    } catch (err) {
      console.error('tryToggleSelectionFromMasks error:', err);
    }
    return null;
  };

  // Update current image URI ref when prop changes
  useEffect(() => {
    currentImageUri.current = imageUri;
    // console.log('🖼️ Image URI updated in GestureCoordinator:', imageUri.substring(0, 50));
  }, [imageUri]);

  // Set original image dimensions from props
  useEffect(() => {
    if (imageWidth && imageHeight) {
      setOriginalWidth(imageWidth);
      setOriginalHeight(imageHeight);
      // console.log('📐 Setting original image dimensions - Width:', imageWidth, 'Height:', imageHeight);
    }
  }, [imageWidth, imageHeight]);

  // Calculate ratios when both dimensions are available
  useEffect(() => {
    if (originalWidth && originalHeight && renderedWidth && renderedHeight) {
      const calcWidthRatio = originalWidth / renderedWidth;
      const calcHeightRatio = originalHeight / renderedHeight;

      // Store in refs for immediate access
      widthRatioRef.current = calcWidthRatio;
      heightRatioRef.current = calcHeightRatio;

      // Store in state for reactivity
      setWidthRatio(calcWidthRatio);
      setHeightRatio(calcHeightRatio);

      // console.log('📊 Coordinate conversion ratios - Width:', calcWidthRatio.toFixed(4), 'Height:', calcHeightRatio.toFixed(4));
      // console.log('📊 Calculation: ', originalWidth, '/', renderedWidth, '=', calcWidthRatio.toFixed(4), '|', originalHeight, '/', renderedHeight, '=', calcHeightRatio.toFixed(4));
    }
  }, [originalWidth, originalHeight, renderedWidth, renderedHeight]);

  // Log ratios when component mounts or when ratios change
  useEffect(() => {
    if (widthRatio !== null && heightRatio !== null) {
      // console.log('🎯 GestureCoordinator - Ratios Ready!');
      // console.log('   Width Ratio:', widthRatio.toFixed(4));
      // console.log('   Height Ratio:', heightRatio.toFixed(4));
    }
  }, [widthRatio, heightRatio]);

  const convertToOriginalCoordinates = (screenX: number, screenY: number) => {
    if (!widthRatioRef.current || !heightRatioRef.current) {
      console.log('❌ Ratios not calculated yet');
      return null;
    }

    const originalX = Math.round(screenX * widthRatioRef.current);
    const originalY = Math.round(screenY * heightRatioRef.current);

    return { x: originalX, y: originalY };
  };

  const segmentObject = async (tapX: number, tapY: number): Promise<string | null> => {

    try {
      console.log("🎯 Segmentation starting")
      console.log('📍 Screen tap coordinates (x, y):', tapX, tapY);

      const originalCoords = convertToOriginalCoordinates(tapX, tapY);
      // const originalCoords = { x: 504, y: 352 };

      if (!originalCoords) {
        console.log('❌ Cannot calculate coordinates - ratios not ready yet');
        return null;
      }

      console.log('📍 Sending to API coordinates (x, y):', originalCoords.x, originalCoords.y);

      // Use currentImageUri.current to get the latest image (after compose)
      console.log('📷 Using image URI for segmentation:', currentImageUri.current.substring(0, 50));
      const image_base64 = await uriToBase64(currentImageUri.current);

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
      // const sourceOriginal = { x: 504, y: 352};
      // const targetOriginal = { x:120, y: 379};

      const sourceOriginal = convertToOriginalCoordinates(sourceScreenX, sourceScreenY);
      const targetOriginal = convertToOriginalCoordinates(targetScreenX, targetScreenY);

      if (!sourceOriginal || !targetOriginal) {

        console.log('sourceOriginal', sourceOriginal);
        console.log('targetOriginal', targetOriginal);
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

      console.log('🎯 Hitting /api/dnd/relocate (GestureCoordinator)...');
      console.log('📊 Payload:', {
        image_base64_length: image_base64.length,
        old_coordinates: composePayload.old_coordinates,
        new_coordinates: composePayload.new_coordinates
      });

      const response = await axios.post<ComposeResponse>(
        COMPOSE_API,
        composePayload,
        { headers: { 'Content-Type': 'application/json' } }
      );

      console.log('✅ /api/dnd/relocate SUCCESS (GestureCoordinator)');
      console.log('📦 Response:', {
        image_base64_length: response.data.image_base64?.length || 0,
        processing_time: response.data.processing_time || 'N/A'
      });

      const composedImageUri = toDataUri(response.data.image_base64);
      console.log('✅ Composition complete');
      onComposeComplete(composedImageUri);
    } catch (error: any) {
      console.error('❌ /api/dnd/relocate ERROR (GestureCoordinator):', error.message);
      if (error?.response) {
        console.error('📋 Error Response:', {
          status: error.response.status,
          statusText: error.response.statusText,
          data: error.response.data
        });
      }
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

          console.log('👆 Single finger touch at (x, y):', locationX, locationY);

          // Show converted coordinates immediately
          const convertedCoords = convertToOriginalCoordinates(locationX, locationY);
          if (convertedCoords) {
            console.log('📍 Converted image coordinates (x, y):', convertedCoords.x, convertedCoords.y);
          }

          initialTouch.current = { x: locationX, y: locationY };
          initialTouch.current = { x: locationX, y: locationY };
          savedTouchCoords.current = { x: locationX, y: locationY }; // Save for async use

          // If DnD mode is active (pre-fetched masks available) then a tap should toggle selection
          if ((dndMode as boolean) && sam && sam.masks && sam.masks.length > 0) {
            try {
              tryToggleSelectionFromMasks(locationX, locationY).then((idx: any) => {
                if (idx !== null) {
                  console.log('🟢 Mask toggled at index', idx);
                }
              });
            } catch (err) {
              console.error('Error toggling mask selection:', err);
            }
            // Do not start long-press segmentation when in dndMode
            return;
          }

          // Start long-press timer (2.5 seconds)
          console.log('⏱️ Starting 2.5s timer...');
          longPressTimer.current = setTimeout(async () => {
            // Check if still only 1 finger
            if (currentTouchCount.current !== 1) {
              console.log('⚠️ Touch count changed, aborting drag-drop');
              return;
            }

            if (!savedTouchCoords.current) return;

            console.log('⏱️ 2.5 second long press completed!');

            const extractedUri = await segmentObject(
              savedTouchCoords.current.x,
              savedTouchCoords.current.y
            );

            if (extractedUri) {
              console.log('✅ Drag-drop mode ACTIVATED');

              segmentedObjectRef.current = extractedUri;
              sourceCoordsRef.current = { x: savedTouchCoords.current.x, y: savedTouchCoords.current.y };
              isDraggingRef.current = true;

              // Set initial position to the tap location (centered on the tap point)
              const baseX = savedTouchCoords.current.x - 75; // 75 is half of 150 (object width)
              const baseY = savedTouchCoords.current.y - 75; // 75 is half of 150 (object height)
              baseDragPosition.current = { x: baseX, y: baseY };
              dragPosition.setValue({ x: baseX, y: baseY });

              setSegmentedObject(extractedUri);
              setIsDragging(true);
            } else {
              console.log('❌ Segmentation failed');
              savedTouchCoords.current = null;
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
        } else if (touchCount === 1) {
          // If DnD mode and there are selected masks, support multi-mask dragging
          if ((dndMode as boolean) && sam && sam.selectedMasks && sam.selectedMasks.length > 0) {
            // Start dragging if movement exceeds threshold
            if (!isDraggingRef.current && (Math.abs(gestureState.dx) > 4 || Math.abs(gestureState.dy) > 4)) {
              isDraggingRef.current = true;
              setIsDragging(true);
              // store base positions
              baseDragPosition.current = { x: initialTouch.current?.x || 0, y: initialTouch.current?.y || 0 };
              dragPosition.setValue({ x: baseDragPosition.current.x, y: baseDragPosition.current.y });
            }

            if (isDraggingRef.current) {
              dragPosition.x.setValue(baseDragPosition.current.x + gestureState.dx);
              dragPosition.y.setValue(baseDragPosition.current.y + gestureState.dy);
            }
            return;
          }

          // ONE FINGER + single-object dragging fallback
          if (isDraggingRef.current) {
            dragPosition.x.setValue(baseDragPosition.current.x + gestureState.dx);
            dragPosition.y.setValue(baseDragPosition.current.y + gestureState.dy);
          }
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
          if ((dndMode as boolean) && sam && sam.selectedMasks && sam.selectedMasks.length > 0 && isDraggingRef.current) {
            // Multi-mask drag completed: compute delta in original image coordinates and update offsets
            const dx = gestureState.dx;
            const dy = gestureState.dy;
            const dxOriginal = widthRatioRef.current ? Math.round(dx * widthRatioRef.current) : 0;
            const dyOriginal = heightRatioRef.current ? Math.round(dy * heightRatioRef.current) : 0;

            sam.selectedMasks.forEach(m => {
              const newX = (m.offsetX || 0) + dxOriginal;
              const newY = (m.offsetY || 0) + dyOriginal;
              sam.updateMaskOffset(m.index, newX, newY);
            });

            // Reset drag state
            isDraggingRef.current = false;
            setIsDragging(false);
            dragPosition.setValue({ x: 0, y: 0 });
            initialTouch.current = null;
          } else if (isDraggingRef.current && sourceCoordsRef.current && segmentedObjectRef.current) {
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
    };
  }, []);

  return (
    <View
      style={styles.container}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        setRenderedWidth(width);
        setRenderedHeight(height);
        // console.log('📐 Rendered dimensions set:', width, 'x', height);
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

        {/* Selected mask overlay - show highlighted mask when in DND mode and masks are selected */}
        {dndMode && selectedMaskIndices.length > 0 && sam?.masks && (
          <View style={[styles.maskOverlayContainer, { width: canvasWidth, height: canvasHeight }]} pointerEvents="none">
            {selectedMaskIndices.map((maskIndex) => {
              const maskBase64 = sam.masks[maskIndex];
              if (!maskBase64) return null;

              const maskUri = maskBase64.startsWith('data:') ? maskBase64 : `data:image/png;base64,${maskBase64}`;

              return (
                <Image
                  key={maskIndex}
                  source={{ uri: maskUri }}
                  style={[styles.selectedMaskImage, { width: canvasWidth, height: canvasHeight }]}
                  resizeMode="contain"
                />
              );
            })}
          </View>
        )}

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
      {/* Active indicator */}
      {isDragging && !composing && (
        <View style={styles.activeOverlay} pointerEvents="none">
          <View style={styles.activeBox}>
            <Text style={styles.activeText}>Dragging - Release to place</Text>
          </View>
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
  maskOverlayContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    zIndex: 2,
    pointerEvents: 'none',
  },
  selectedMaskImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    opacity: 0.5,
    tintColor: '#31a8ff',
  },
});