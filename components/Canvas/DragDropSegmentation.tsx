import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Image,
  StyleSheet,
  PanResponder,
  Animated,
  ActivityIndicator,
  Text,
} from 'react-native';
import axios from 'axios';
import { readAsStringAsync } from 'expo-file-system/legacy';
import { ComposeService } from '../../services/Composeservice';

interface SegmentResponse {
  num_masks: number;
  mask_shape: number[];
  image_shape: number[];
  masks_base64: string[];
  overlays_base64: string[];
  message: string;
}

interface DragDropSegmentationProps {
  imageUri: string;
  canvasWidth: number;
  canvasHeight: number;
  imageWidth: number;
  imageHeight: number;
  onComposeComplete: (newImageUri: string) => void;
  enabled: boolean;
}

const API_BASE_URL = 'https://keshavsharan1234--sam3-fastapi-fastapi-app.modal.run';
const SEGMENT_URL = `${API_BASE_URL}/segment`;
const LONG_PRESS_DURATION = 2500; // 2.5 seconds

const isWithinThreshold = (
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  threshold: number = 10
) => Math.abs(x1 - x2) < threshold && Math.abs(y1 - y2) < threshold;

// Canvas coords -> original pixels (resizeMode="contain")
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

// Matrix multiplication for coordinate transformation
const applyTransformMatrix = (
  x: number,
  y: number,
  matrix: number[][]
): { x: number; y: number } => {
  // matrix should be 3x3 for 2D homogeneous coordinates
  // [a, b, tx]   [x]
  // [c, d, ty] * [y]
  // [0, 0, 1 ]   [1]
  
  const transformedX = matrix[0][0] * x + matrix[0][1] * y + matrix[0][2];
  const transformedY = matrix[1][0] * x + matrix[1][1] * y + matrix[1][2];
  
  return { x: transformedX, y: transformedY };
};

const toDataUri = (base64: string, mimeType: string = 'image/png'): string =>
  base64.startsWith('data:') ? base64 : `data:${mimeType};base64,${base64}`;

// Local URI -> raw base64 (no data: prefix)
const uriToBase64 = async (uri: string): Promise<string> => {
  if (uri.startsWith('data:')) {
    const parts = uri.split(',');
    if (parts.length > 1) return parts[1];
  }
  return readAsStringAsync(uri, { encoding: 'base64' });
};

export default function DragDropSegmentation({
  imageUri,
  canvasWidth,
  canvasHeight,
  imageWidth,
  imageHeight,
  onComposeComplete,
  enabled,
}: DragDropSegmentationProps) {
  const [composing, setComposing] = useState(false);
  const [segmenting, setSegmenting] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [extractedObject, setExtractedObject] = useState<string | null>(null);
  const [sourceCoords, setSourceCoords] = useState<{ x: number; y: number } | null>(null);
  const [objectSize, setObjectSize] = useState<{ width: number; height: number } | null>(null);
  const [longPressProgress, setLongPressProgress] = useState(0);

  const longPressTimer = useRef<number | null>(null);
  const progressInterval = useRef<number | null>(null);
  const dragPosition = useRef(new Animated.ValueXY({ x: 0, y: 0 })).current;
  const initialTouch = useRef<{ x: number; y: number } | null>(null);
  const transformMatrix = useRef<number[][]>([
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1]
  ]);

  // Call /segment with JSON and base64 image
  const segmentObject = async (tapX: number, tapY: number): Promise<string | null> => {
    try {
      setSegmenting(true);

      const actual = toActualCoords(
        tapX,
        tapY,
        canvasWidth,
        canvasHeight,
        imageWidth,
        imageHeight
      );

      if (!actual) {
        console.log('❌ Tap outside drawn image, skip');
        return null;
      }

      const { x: actualX, y: actualY } = actual;
      console.log('🎯 Segmenting at display:', tapX, tapY, 'actual:', actualX, actualY);

      const image_base64 = await uriToBase64(imageUri);

      const payload = {
        image_base64,
        points: [[actualX, actualY]],
        labels: [1],
      };

      const response = await axios.post<SegmentResponse>(SEGMENT_URL, payload, {
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      });

      console.log('✅ Segmentation response status:', response.status);

      const data = response.data;
      if (!data.masks_base64 || data.masks_base64.length === 0) {
        console.log('❌ No masks returned from /segment');
        return null;
      }

      // Use the middle mask from the array
      const idx = Math.floor(data.masks_base64.length / 2);
      const maskBase64 = data.masks_base64[idx];
      console.log('🎨 Using mask index:', idx);

      const extractedObjectUri = toDataUri(maskBase64);
      console.log('✅ Object extracted successfully');

      // Calculate object size from image_shape
      if (data.image_shape && data.image_shape.length >= 2) {
        const [origH, origW] = data.image_shape;
        const widthScale = canvasWidth / origW;
        const heightScale = canvasHeight / origH;
        setObjectSize({
          width: (origW * widthScale) / 4,
          height: (origH * heightScale) / 4,
        });
      } else {
        setObjectSize({ width: 100, height: 100 });
      }

      return extractedObjectUri;
    } catch (error: any) {
      if (error.response) {
        console.log('❌ /segment error status:', error.response.status);
        console.log('❌ /segment error body:', JSON.stringify(error.response.data));
      } else {
        console.error('❌ Segmentation error:', error.message || error);
      }
      return null;
    } finally {
      setSegmenting(false);
    }
  };

  // Compose the dragged object to new position using ComposeService
  const composeObject = async (
    sourceX: number,
    sourceY: number,
    targetX: number,
    targetY: number
  ) => {
    try {
      setComposing(true);
      console.log('🎨 Starting composition...');
      console.log('  Source:', sourceX, sourceY);
      console.log('  Target:', targetX, targetY);

      // Apply transformation matrix for final coordinates
      const transformedTarget = applyTransformMatrix(targetX, targetY, transformMatrix.current);
      
      const result = await ComposeService.processCompose(
        imageUri,
        sourceX,
        sourceY,
        transformedTarget.x,
        transformedTarget.y
      );

      if (result.success && result.imageUri) {
        console.log('✅ Composition successful');
        onComposeComplete(result.imageUri);
      } else {
        console.log('❌ Composition failed:', result.errorMessage);
        // Fallback to original image
        onComposeComplete(imageUri);
      }
    } catch (error: any) {
      console.error('❌ Composition error:', error.message || error);
      // Fallback to original image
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

        const { locationX, locationY } = evt.nativeEvent;
        console.log('👆 Touch started at:', locationX, locationY);

        initialTouch.current = { x: locationX, y: locationY };
        setLongPressProgress(0);

        // Start progress animation
        const startTime = Date.now();
        progressInterval.current = setInterval(() => {
          const elapsed = Date.now() - startTime;
          const progress = Math.min(elapsed / LONG_PRESS_DURATION, 1);
          setLongPressProgress(progress);
        }, 50) as unknown as number;

        // Start long press timer (2.5 seconds)
        longPressTimer.current = setTimeout(async () => {
          const latest = initialTouch.current;
          if (!latest) return;

          if (isWithinThreshold(locationX, locationY, latest.x, latest.y, 15)) {
            console.log('⏱️ Long press detected (2.5s) - starting segmentation');
            
            const extractedUri = await segmentObject(latest.x, latest.y);

            if (extractedUri) {
              setExtractedObject(extractedUri);
              setSourceCoords({ x: latest.x, y: latest.y });
              setDragging(true);
              dragPosition.setValue({ x: latest.x, y: latest.y });
              
              // Initialize identity transformation matrix
              transformMatrix.current = [
                [1, 0, 0],
                [0, 1, 0],
                [0, 0, 1]
              ];
            }
          } else {
            console.log('❌ Finger moved too far; not a long press');
          }
          
          setLongPressProgress(0);
        }, LONG_PRESS_DURATION) as unknown as number;
      },

      onPanResponderMove: (evt, gestureState) => {
        const { locationX, locationY } = evt.nativeEvent;

        // Cancel long press if finger moves too much before timer completes
        if (
          longPressTimer.current &&
          initialTouch.current &&
          !dragging &&
          !isWithinThreshold(
            locationX,
            locationY,
            initialTouch.current.x,
            initialTouch.current.y,
            15
          )
        ) {
          console.log('❌ Movement detected, cancelling long press');
          clearTimeout(longPressTimer.current);
          longPressTimer.current = null;
          
          if (progressInterval.current) {
            clearInterval(progressInterval.current);
            progressInterval.current = null;
          }
          setLongPressProgress(0);
        }

        // If dragging, update position using matrix transformation
        if (dragging && sourceCoords) {
          // Calculate translation
          const dx = locationX - sourceCoords.x;
          const dy = locationY - sourceCoords.y;
          
          // Update transformation matrix with translation
          transformMatrix.current = [
            [1, 0, dx],
            [0, 1, dy],
            [0, 0, 1]
          ];
          
          dragPosition.setValue({ x: locationX, y: locationY });
        }
      },

      onPanResponderRelease: async (evt, gestureState) => {
        // Clean up timers
        if (longPressTimer.current) {
          clearTimeout(longPressTimer.current);
          longPressTimer.current = null;
        }
        
        if (progressInterval.current) {
          clearInterval(progressInterval.current);
          progressInterval.current = null;
        }
        
        setLongPressProgress(0);

        if (!dragging || !sourceCoords) {
          initialTouch.current = null;
          return;
        }

        const { locationX, locationY } = evt.nativeEvent;
        console.log('👇 Touch released at:', locationX, locationY);

        // Convert source and target to actual image coordinates
        const actualSource = toActualCoords(
          sourceCoords.x,
          sourceCoords.y,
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
          // Call compose service with transformed coordinates
          await composeObject(
            actualSource.x,
            actualSource.y,
            actualTarget.x,
            actualTarget.y
          );
        } else {
          console.log('⚠️ Invalid coordinates, returning original');
          onComposeComplete(imageUri);
        }

        // Reset state
        setDragging(false);
        setExtractedObject(null);
        setSourceCoords(null);
        setObjectSize(null);
        dragPosition.setValue({ x: 0, y: 0 });
        initialTouch.current = null;
        transformMatrix.current = [
          [1, 0, 0],
          [0, 1, 0],
          [0, 0, 1]
        ];
      },

      onPanResponderTerminate: () => {
        if (longPressTimer.current) {
          clearTimeout(longPressTimer.current);
          longPressTimer.current = null;
        }
        
        if (progressInterval.current) {
          clearInterval(progressInterval.current);
          progressInterval.current = null;
        }
        
        setLongPressProgress(0);
        setDragging(false);
        setExtractedObject(null);
        setSourceCoords(null);
        setObjectSize(null);
        initialTouch.current = null;
      },
    })
  ).current;

  useEffect(() => {
    return () => {
      if (longPressTimer.current) {
        clearTimeout(longPressTimer.current);
      }
      if (progressInterval.current) {
        clearInterval(progressInterval.current);
      }
    };
  }, []);

  return (
    <View style={[styles.container, { width: canvasWidth, height: canvasHeight }]}>
      <View style={styles.imageContainer} {...panResponder.panHandlers}>
        <Image
          source={{ uri: imageUri }}
          style={[styles.image, { width: canvasWidth, height: canvasHeight }]}
          resizeMode="contain"
        />

        {/* Long press progress indicator */}
        {longPressProgress > 0 && !dragging && initialTouch.current && (
          <View
            style={[
              styles.progressIndicator,
              {
                left: initialTouch.current.x - 30,
                top: initialTouch.current.y - 30,
              },
            ]}
          >
            <View style={styles.progressCircle}>
              <View
                style={[
                  styles.progressFill,
                  {
                    transform: [{ scale: longPressProgress }],
                  },
                ]}
              />
            </View>
          </View>
        )}

        {/* Source indicator when dragging */}
        {sourceCoords && dragging && (
          <View
            style={[
              styles.sourceIndicator,
              {
                left: sourceCoords.x - 15,
                top: sourceCoords.y - 15,
              },
            ]}
          />
        )}

        {/* Dragged object */}
        {dragging && extractedObject && (
          <Animated.View
            style={[
              styles.draggedObject,
              {
                width: objectSize?.width ?? 100,
                height: objectSize?.height ?? 100,
                marginLeft: -(objectSize?.width ?? 100) / 2,
                marginTop: -(objectSize?.height ?? 100) / 2,
                transform: [
                  { translateX: dragPosition.x },
                  { translateY: dragPosition.y },
                ],
              },
            ]}
          >
            <Image
              source={{ uri: extractedObject }}
              style={styles.objectImage}
              resizeMode="contain"
            />
          </Animated.View>
        )}
      </View>

      {/* Loading overlay */}
      {(composing || segmenting) && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="large" color="#1a73e8" />
          <Text style={styles.loadingText}>
            {segmenting ? 'Extracting object...' : 'Composing image...'}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'relative',
  },
  imageContainer: {
    width: '100%',
    height: '100%',
  },
  image: {
    width: '100%',
    height: '100%',
  },
  progressIndicator: {
    position: 'absolute',
    width: 60,
    height: 60,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 5,
  },
  progressCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(26, 115, 232, 0.2)',
    borderWidth: 3,
    borderColor: '#1a73e8',
    justifyContent: 'center',
    alignItems: 'center',
  },
  progressFill: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: 'rgba(26, 115, 232, 0.5)',
  },
  sourceIndicator: {
    position: 'absolute',
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(26, 115, 232, 0.6)',
    borderWidth: 3,
    borderColor: '#ffffff',
    zIndex: 4,
  },
  draggedObject: {
    position: 'absolute',
    zIndex: 10,
  },
  objectImage: {
    width: '100%',
    height: '100%',
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 20,
  },
  loadingText: {
    color: '#ffffff',
    fontSize: 14,
    marginTop: 12,
    fontWeight: '600',
  },
});