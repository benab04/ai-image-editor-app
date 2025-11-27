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

interface DragDropSegmentationProps {
  imageUri: string;
  canvasWidth: number;
  canvasHeight: number;
  imageWidth: number;
  imageHeight: number;
  onComposeComplete: (newImageUri: string) => void;
  enabled: boolean;
}

const SEGMENT_API = 'https://keshavsharan1234--sam3-fastapi-fastapi-app.modal.run/segment';
const COMPOSE_API = 'https://vjsreekar--drag-drop-simple-fastapi-app.modal.run/compose';
const LONG_PRESS_DURATION = 2500; // 2.5 seconds as requested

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
  const [segmentedObject, setSegmentedObject] = useState<string | null>(null);
  const [sourceCoords, setSourceCoords] = useState<{ x: number; y: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [showHint, setShowHint] = useState(true); // Show hint initially

  const position = useRef(new Animated.ValueXY()).current;
  const initialTouch = useRef<{ x: number; y: number } | null>(null);
  const longPressTimer = useRef<number | null>(null);
  const isDraggingRef = useRef(false);
  const segmentedObjectRef = useRef<string | null>(null);
  const sourceCoordsRef = useRef<{ x: number; y: number } | null>(null);

  const segmentObject = async (tapX: number, tapY: number): Promise<string | null> => {
    try {
      console.log('🎯 Segmenting at:', tapX, tapY);

      const actual = toActualCoords(tapX, tapY, canvasWidth, canvasHeight, imageWidth, imageHeight);
      if (!actual) {
        console.log('❌ Tap outside image bounds');
        return null;
      }

      const image_base64 = await uriToBase64(imageUri);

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
      onMoveShouldSetPanResponder: () => enabled && !composing && isDraggingRef.current,

      onPanResponderGrant: (evt) => {
        if (!enabled || composing) return;

        const { locationX, locationY } = evt.nativeEvent;
        console.log('👆 Touch started at:', locationX, locationY);

        initialTouch.current = { x: locationX, y: locationY };

        // Hide hint when user starts touching
        setShowHint(false);

        // Start long press timer (2.5 seconds)
        longPressTimer.current = setTimeout(async () => {
          if (!initialTouch.current) return;

          console.log('⏱️ 2.5 second long press completed, segmenting...');

          const extractedUri = await segmentObject(
            initialTouch.current.x,
            initialTouch.current.y
          );

          if (extractedUri) {
            console.log('✅ Segmentation done, drag-drop ACTIVATED');
            
            // Store in refs first for immediate access
            segmentedObjectRef.current = extractedUri;
            sourceCoordsRef.current = { x: initialTouch.current.x, y: initialTouch.current.y };
            isDraggingRef.current = true;
            
            // Update state for UI
            setSegmentedObject(extractedUri);
            setSourceCoords({ x: initialTouch.current.x, y: initialTouch.current.y });
            setIsDragging(true);
            
            console.log('🎯 Drag-drop mode ACTIVE - user can now drag');
          } else {
            console.log('❌ Segmentation failed, resetting');
            initialTouch.current = null;
          }
        }, LONG_PRESS_DURATION) as unknown as number;
      },

      onPanResponderMove: Animated.event(
        [
          null,
          {
            dx: position.x,
            dy: position.y,
          },
        ],
        { 
          useNativeDriver: false,
          listener: (evt) => {
            if (isDraggingRef.current) {
              console.log('🖐️ Dragging object...');
            }
          }
        }
      ),

      onPanResponderRelease: async (evt) => {
        console.log('👇 Touch released');

        // Clear timer first
        if (longPressTimer.current) {
          clearTimeout(longPressTimer.current);
          longPressTimer.current = null;
        }

        // Check if we were actually dragging
        if (!isDraggingRef.current || !sourceCoordsRef.current || !segmentedObjectRef.current) {
          console.log('⚠️ Not in drag mode, reset (user released before 2.5s)');
          initialTouch.current = null;
          isDraggingRef.current = false;
          segmentedObjectRef.current = null;
          sourceCoordsRef.current = null;
          setIsDragging(false);
          setSegmentedObject(null);
          setSourceCoords(null);
          position.setValue({ x: 0, y: 0 });
          setShowHint(true); // Show hint again
          return;
        }

        // Capture from refs before resetting
        const capturedSource = sourceCoordsRef.current;
        const capturedObject = segmentedObjectRef.current;
        
        console.log('📍 Composing at release position');
        
        // Reset state immediately
        isDraggingRef.current = false;
        segmentedObjectRef.current = null;
        sourceCoordsRef.current = null;
        setIsDragging(false);
        setSegmentedObject(null);
        setSourceCoords(null);
        position.setValue({ x: 0, y: 0 });
        initialTouch.current = null;

        const { locationX, locationY } = evt.nativeEvent;

        // Convert to actual image coordinates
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
          console.log('⚠️ Invalid coordinates');
          onComposeComplete(imageUri);
        }

        setShowHint(true); // Show hint again after composition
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
        setSourceCoords(null);
        position.setValue({ x: 0, y: 0 });
        initialTouch.current = null;
        setShowHint(true);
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
    <View style={[styles.container, { width: canvasWidth, height: canvasHeight }]}>
      <View style={styles.imageContainer} {...panResponder.panHandlers}>
        <Image
          source={{ uri: imageUri }}
          style={[styles.image, { width: canvasWidth, height: canvasHeight }]}
          resizeMode="contain"
        />

        {/* Dragged object */}
        {isDragging && segmentedObject && (
          <Animated.View
            style={[
              styles.draggedObject,
              {
                transform: position.getTranslateTransform(),
                opacity: 0.8,
              },
            ]}
          >
            <Image
              source={{ uri: segmentedObject }}
              style={styles.objectImage}
              resizeMode="contain"
            />
          </Animated.View>
        )}
      </View>

      {/* Hint overlay - shown when not dragging and not composing */}
      {showHint && !isDragging && !composing && (
        <View style={styles.hintOverlay} pointerEvents="none">
          <View style={styles.hintBox}>
            <Text style={styles.hintText}>Hold for 2.5s to activate drag & drop</Text>
          </View>
        </View>
      )}

      {/* Active indicator - shown when dragging */}
      {isDragging && !composing && (
        <View style={styles.activeOverlay} pointerEvents="none">
          <View style={styles.activeBox}>
            <Text style={styles.activeText}>Drag & Drop Active - Release to place</Text>
          </View>
        </View>
      )}

      {/* Composing overlay */}
      {composing && (
        <View style={styles.loadingOverlay} pointerEvents="none">
          <ActivityIndicator size="large" color="#1a73e8" />
          <Text style={styles.loadingText}>Composing image...</Text>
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
  draggedObject: {
    position: 'absolute',
    width: 150,
    height: 150,
    left: 0,
    top: 0,
  },
  objectImage: {
    width: '100%',
    height: '100%',
  },
  hintOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingTop: 20,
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
    top: 0,
    left: 0,
    right: 0,
    alignItems: 'center',
    paddingTop: 20,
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
    ...StyleSheet.absoluteFillObject,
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