import axios from 'axios';
import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Image,
  PanResponder,
  Platform,
  StyleSheet,
  Text,
  useWindowDimensions,
  Vibration,
  View
} from 'react-native';
import { appendImageToFormData, getFormDataAxiosConfig } from '../../utils/formDataUtils';
import { convertImageToBase64 } from '../../utils/imageUtils';
import SegmentationLoading from '../Loading Screens/SegmentationLoading';

// Animated dots component for DND processing
const AnimatedDots = () => {
  const [dot1Scale] = useState(new Animated.Value(1));
  const [dot2Scale] = useState(new Animated.Value(1));
  const [dot3Scale] = useState(new Animated.Value(1));

  useEffect(() => {
    const animateDots = () => {
      Animated.loop(
        Animated.sequence([
          // Dot 1 grows
          Animated.parallel([
            Animated.timing(dot1Scale, { toValue: 1.2, duration: 500, useNativeDriver: true }),
            Animated.timing(dot2Scale, { toValue: 1, duration: 500, useNativeDriver: true }),
            Animated.timing(dot3Scale, { toValue: 1, duration: 500, useNativeDriver: true }),
          ]),
          // Dot 2 grows
          Animated.parallel([
            Animated.timing(dot1Scale, { toValue: 1, duration: 500, useNativeDriver: true }),
            Animated.timing(dot2Scale, { toValue: 1.2, duration: 500, useNativeDriver: true }),
            Animated.timing(dot3Scale, { toValue: 1, duration: 500, useNativeDriver: true }),
          ]),
          // Dot 3 grows
          Animated.parallel([
            Animated.timing(dot1Scale, { toValue: 1, duration: 500, useNativeDriver: true }),
            Animated.timing(dot2Scale, { toValue: 1, duration: 500, useNativeDriver: true }),
            Animated.timing(dot3Scale, { toValue: 1.2, duration: 500, useNativeDriver: true }),
          ]),
        ]),
      ).start();
    };

    animateDots();
  }, []);

  return (
    <View style={styles.dotsContainer}>
      <Animated.View style={[styles.dot, { transform: [{ scale: dot1Scale }] }]} />
      <Animated.View style={[styles.dot, { transform: [{ scale: dot2Scale }] }]} />
      <Animated.View style={[styles.dot, { transform: [{ scale: dot3Scale }] }]} />
    </View>
  );
};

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
  onComposingChange?: (isComposing: boolean) => void;
  onDraggingChange?: (isDragging: boolean) => void;
  onActivateDragDropMode?: () => void; // Callback to activate drag-drop mode (for mobile long press)
  children: React.ReactNode;
  enabled: boolean;
  recentDrawingEndTimestamp?: number;
  isDragDropModeActive?: boolean; // When drag-drop button is pressed
}

const API_BASE = process.env.EXPO_PUBLIC_ADOBE_API_BASE;
// const SEGMENT_API = `${API_BASE}/api/v1/sam3/segment`;
const SEGMENT_API = `${API_BASE}/api/v1/sam3/segment`;
// const COMPOSE_API = `${API_BASE}/api/dnd/relocate`;
const COMPOSE_API = `${API_BASE}/api/v1/dnd/relocate`;
const LONG_PRESS_DURATION = 1000; // 1 second for small screens/mobile
const DOUBLE_CLICK_DELAY = 300; // Maximum delay between two clicks to count as double-click
const MAX_RETRIES = 3; // Maximum number of retry attempts
const INITIAL_RETRY_DELAY = 2000; // Initial retry delay: 2 seconds
const SMALL_SCREEN_THRESHOLD = 768; // Screen width threshold for small vs large screens

const toDataUri = (base64: string): string =>
  base64.startsWith('data:') ? base64 : `data:image/png;base64,${base64}`;

const uriToBase64 = async (uri: string): Promise<string> => {
  return convertImageToBase64(uri);
};

// Helper function to wait for a specified time
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export default function GestureCoordinator({
  imageUri,
  canvasWidth,
  canvasHeight,
  imageWidth,
  imageHeight,
  onComposeComplete,
  onComposingChange,
  onDraggingChange,
  onActivateDragDropMode,
  children,
  enabled,
  recentDrawingEndTimestamp,
  isDragDropModeActive = false,
}: GestureCoordinatorProps) {
  // Screen size detection for responsive behavior
  const { width: screenWidth } = useWindowDimensions();
  const isSmallScreen = screenWidth < SMALL_SCREEN_THRESHOLD;
  const useDoubleClick = !isSmallScreen || Platform.OS === 'web'; // Use double-click on large screens/web
  const useLongPress = isSmallScreen && Platform.OS !== 'web'; // Use long-press on small screens/mobile

  // Use 0.5s timer when drag-drop mode is active, otherwise use normal duration
  const longPressDuration = isDragDropModeActive ? 500 : LONG_PRESS_DURATION;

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
  const [, setZoomLevel] = useState(100); // Setter used for zoom tracking
  const scale = useRef(new Animated.Value(1));
  const translateX = useRef(new Animated.Value(0));
  const translateY = useRef(new Animated.Value(0));

  // Drag-drop states
  const [composing, setComposing] = useState(false);
  const [segmentedObject, setSegmentedObject] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isSegmenting, setIsSegmenting] = useState(false);
  const [processingMessage, setProcessingMessage] = useState<string>('Processing');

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
  const isDragDropModeActiveRef = useRef(isDragDropModeActive); // Track drag-drop mode state in ref

  // Double-click detection refs (for large screens/web)
  const lastClickTime = useRef<number>(0);
  const lastClickCoords = useRef<{ x: number; y: number } | null>(null);
  const doubleClickTimer = useRef<number | null>(null);

  const getDistance = (touches: any[]) => {
    if (touches.length < 2) return 0;
    const [touch1, touch2] = touches;
    const dx = touch1.pageX - touch2.pageX;
    const dy = touch1.pageY - touch2.pageY;
    return Math.sqrt(dx * dx + dy * dy);
  };

  // Update current image URI ref when prop changes
  useEffect(() => {
    currentImageUri.current = imageUri;
    // console.log('🖼️ Image URI updated in GestureCoordinator:', imageUri.substring(0, 50));
  }, [imageUri]);

  // Update drag-drop mode ref when prop changes
  useEffect(() => {
    isDragDropModeActiveRef.current = isDragDropModeActive;
    console.log('🔄 Drag-drop mode state updated:', isDragDropModeActive);
  }, [isDragDropModeActive]);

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

      console.log('📊 Coordinate conversion ratios - Width:', calcWidthRatio.toFixed(4), 'Height:', calcHeightRatio.toFixed(4));
      console.log('📊 Calculation: ', originalWidth, '/', renderedWidth, '=', calcWidthRatio.toFixed(4), '|', originalHeight, '/', renderedHeight, '=', calcHeightRatio.toFixed(4));
    }
  }, [originalWidth, originalHeight, renderedWidth, renderedHeight]);

  // Log ratios when component mounts or when ratios change
  useEffect(() => {
    if (widthRatio !== null && heightRatio !== null) {
      console.log('🎯 GestureCoordinator - Ratios Ready!');
      console.log('   Width Ratio:', widthRatio.toFixed(4));
      console.log('   Height Ratio:', heightRatio.toFixed(4));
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
      console.log("🎯 Segmentation starting");
      setIsSegmenting(true);
      setProcessingMessage('Lifting the subject and reconstructing the background context...');

      console.log('📍 Screen tap coordinates (x, y):', tapX, tapY);

      // Check if image URI is valid
      if (!currentImageUri.current) {
        console.error('❌ Segmentation failed: No image URI available');
        setIsSegmenting(false);
        return null;
      }

      const originalCoords = convertToOriginalCoordinates(tapX, tapY);

      if (!originalCoords) {
        console.error('❌ Segmentation failed: Cannot calculate coordinates - ratios not ready yet');
        console.log('   Width ratio:', widthRatioRef.current, 'Height ratio:', heightRatioRef.current);
        console.log('   Original dimensions:', originalWidth, 'x', originalHeight);
        console.log('   Rendered dimensions:', renderedWidth, 'x', renderedHeight);
        setIsSegmenting(false);
        return null;
      }

      console.log('📍 Sending to API coordinates (x, y):', originalCoords.x, originalCoords.y);

      // Use currentImageUri.current to get the latest image (after compose)
      // console.log('📷 Using image URI for segmentation:', currentImageUri.current.substring(0, 50));
      const image_base64 = await uriToBase64(currentImageUri.current);

      if (!image_base64) {
        console.error('❌ Segmentation failed: Could not convert image to base64');
        setIsSegmenting(false);
        return null;
      }
      console.log('📤 Segment API payload - points:', [[originalCoords.x, originalCoords.y]]);

      // Retry logic with exponential backoff
      let lastError: any = null;
      let response: any = null;

      for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
        try {
          if (attempt > 0) {
            const retryDelay = INITIAL_RETRY_DELAY * Math.pow(2, attempt - 1);
            console.log(`⏳ Retry attempt ${attempt}/${MAX_RETRIES} after ${retryDelay}ms...`);
            await wait(retryDelay);
          }

          // Create fresh FormData for each attempt (FormData can only be used once)
          const formData = new FormData();
          await appendImageToFormData(formData, 'file', currentImageUri.current, {
            type: 'image/jpeg',
            name: 'image.jpg',
          });
          formData.append('points', JSON.stringify([[originalCoords.x, originalCoords.y]]));

          response = await axios.post<SegmentResponse>(
            SEGMENT_API,
            formData,
            {
              timeout: 300000, // 5 minute timeout
              validateStatus: (status) => status < 500, // Don't throw on 4xx errors
              ...getFormDataAxiosConfig(),
            }
          );

          // Success - break out of retry loop
          console.log('✅ Segmentation API call succeeded');
          break;
        } catch (err: any) {
          lastError = err;

          // Check for various network error types (including network changes)
          const isNetworkError = 
            err.code === 'ERR_NETWORK' || 
            err.code === 'ERR_NETWORK_CHANGED' ||
            err.message?.includes('Network Error') ||
            err.message?.includes('ERR_NETWORK_CHANGED') ||
            err.message?.includes('net::ERR_NETWORK_CHANGED');

          // Only retry on network errors
          if (isNetworkError) {
            if (attempt < MAX_RETRIES) {
              const retryDelay = INITIAL_RETRY_DELAY * (attempt + 1); // Exponential backoff
              console.log(`⚠️ Network error on attempt ${attempt + 1}/${MAX_RETRIES + 1}, retrying after ${retryDelay}ms...`);
              console.log(`   Error: ${err.code || err.message}`);
              await new Promise(resolve => setTimeout(resolve, retryDelay)); // Wait before retry
              continue; // Retry
            } else {
              // Final network error attempt - don't throw, let it fall through
              console.log(`⚠️ Network error on final attempt ${attempt + 1}/${MAX_RETRIES + 1}`);
            }
          } else {
            // For non-network errors, throw immediately
            throw err;
          }
        }
      }

      if (!response) {
        throw lastError || new Error('Failed to get response after retries');
      }

      const data = response.data;
      if (!data || !data.image_base64) {
        console.error('❌ Segmentation failed: No image returned from API');
        console.log('   Response status:', response.status);
        console.log('   Response data:', data ? 'Present but no image_base64' : 'No data');
        setIsSegmenting(false);
        return null;
      }

      console.log('✅ Object segmented successfully');
      setIsSegmenting(false);

      // Keep blue waves showing at touch position (don't stop or change color yet)

      return toDataUri(data.image_base64);
    } catch (error: any) {
      // Handle different types of errors (only shown after all retries fail)
      if (error.code === 'ECONNABORTED' || error.message?.includes('timeout')) {
        console.error('❌ Segmentation failed: Request timeout (5 minutes exceeded)');
        console.error('   The API took too long to respond. Please try again.');
      } else if (
        error.code === 'ERR_NETWORK' || 
        error.code === 'ERR_NETWORK_CHANGED' ||
        error.message?.includes('Network Error') ||
        error.message?.includes('ERR_NETWORK_CHANGED') ||
        error.message?.includes('net::ERR_NETWORK_CHANGED')
      ) {
        console.error('❌ Segmentation failed: Network error (after retries)');
        console.error('   Network connection changed or lost. Please check your internet connection and try again.');
      } else if (error.response) {
        // Server responded with error status
        console.error('❌ Segmentation failed: API returned error');
        console.error('   Status:', error.response.status);
        console.error('   Data:', error.response.data);
      } else if (error.request) {
        // Request was made but no response received
        console.error('❌ Segmentation failed: No response from API');
        console.error('   The server may be down or unreachable. Please try again later.');
      } else {
        // Something else happened
        console.error('❌ Segmentation failed:', error.message || error);
      }
      setIsSegmenting(false);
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

        // console.log('sourceOriginal', sourceOriginal);
        // console.log('targetOriginal', targetOriginal);
        // console.log('❌ Cannot calculate coordinates - ratios not ready yet');
        onComposeComplete(currentImageUri.current);
        return;
      }

      console.log('🔄 Composing from screen (x, y):', sourceScreenX, sourceScreenY, 'to screen (x, y):', targetScreenX, targetScreenY);
      console.log('🔄 Composing from image (x, y):', sourceOriginal.x, sourceOriginal.y, 'to image (x, y):', targetOriginal.x, targetOriginal.y);

      setComposing(true);
      onComposingChange?.(true);
      setProcessingMessage('Analyzing lighting and depth at the new position...');

      // Update to final message after 2 seconds
      setTimeout(() => {
        setProcessingMessage('Seamlessly blending the object for a natural fit...');
      }, 2000);

      // Use currentImageUri.current to get the latest image (including previous composition results)
      const image_base64 = await uriToBase64(currentImageUri.current);

      // console.log('📤 Compose API payload - old_coordinates:', [sourceOriginal.x, sourceOriginal.y], 'new_coordinates:', [targetOriginal.x, targetOriginal.y]);

      // Retry logic with exponential backoff
      let lastError: any = null;
      let response: any = null;

      for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
        try {
          if (attempt > 0) {
            const retryDelay = INITIAL_RETRY_DELAY * Math.pow(2, attempt - 1);
            console.log(`⏳ Retry attempt ${attempt}/${MAX_RETRIES} after ${retryDelay}ms...`);
            await wait(retryDelay);
          }

          // Create fresh FormData for each attempt (FormData can only be used once)
          const formData = new FormData();
          await appendImageToFormData(formData, 'file', currentImageUri.current, {
            type: 'image/jpeg',
            name: 'image.jpg',
          });
          formData.append('old_coordinates', JSON.stringify([sourceOriginal.x, sourceOriginal.y]));
          formData.append('new_coordinates', JSON.stringify([targetOriginal.x, targetOriginal.y]));

          response = await axios.post<ComposeResponse>(
            COMPOSE_API,
            formData,
            {
              timeout: 300000, // 5 minute timeout
              ...getFormDataAxiosConfig(),
            }
          );

          // Success - break out of retry loop
          console.log('✅ Composition API call succeeded');
          break;
        } catch (err: any) {
          lastError = err;

          // Check for various network error types (including network changes)
          const isNetworkError = 
            err.code === 'ERR_NETWORK' || 
            err.code === 'ERR_NETWORK_CHANGED' ||
            err.message?.includes('Network Error') ||
            err.message?.includes('ERR_NETWORK_CHANGED') ||
            err.message?.includes('net::ERR_NETWORK_CHANGED');

          // Only retry on network errors
          if (isNetworkError) {
            if (attempt < MAX_RETRIES) {
              const retryDelay = INITIAL_RETRY_DELAY * (attempt + 1); // Exponential backoff
              console.log(`⚠️ Network error on attempt ${attempt + 1}/${MAX_RETRIES + 1}, retrying after ${retryDelay}ms...`);
              console.log(`   Error: ${err.code || err.message}`);
              await new Promise(resolve => setTimeout(resolve, retryDelay)); // Wait before retry
              continue; // Retry
            } else {
              // Final network error attempt - don't throw, let it fall through
              console.log(`⚠️ Network error on final attempt ${attempt + 1}/${MAX_RETRIES + 1}`);
            }
          } else {
            // For non-network errors, throw immediately
            throw err;
          }
        }
      }
      if (!response) {
        throw lastError || new Error('Failed to get response after retries');
      }

      console.log(response.data, '******************')

      const composedImageUri = toDataUri(response.data.image_base64);
      // console.log('✅ Composition complete');
      onComposeComplete(composedImageUri);
    } catch (error: any) {
      // Handle different types of errors (only shown after all retries fail)
      if (error.code === 'ECONNABORTED' || error.message?.includes('timeout')) {
        console.error('❌ Composition failed: Request timeout (5 minutes exceeded)');
        console.error('   The API took too long to respond. Please try again.');
      } else if (
        error.code === 'ERR_NETWORK' || 
        error.code === 'ERR_NETWORK_CHANGED' ||
        error.message?.includes('Network Error') ||
        error.message?.includes('ERR_NETWORK_CHANGED') ||
        error.message?.includes('net::ERR_NETWORK_CHANGED')
      ) {
        console.error('❌ Composition failed: Network error (after retries)');
        console.error('   Network connection changed or lost. Please check your internet connection and try again.');
      } else if (error.response) {
        // Server responded with error status
        console.error('❌ Composition failed: API returned error');
        console.error('   Status:', error.response.status);
        console.error('   Data:', error.response.data);
      } else if (error.request) {
        // Request was made but no response received
        console.error('❌ Composition failed: No response from API');
        console.error('   The server may be down or unreachable. Please try again later.');
      } else {
        // Something else happened
        console.error('❌ Composition failed:', error.message || error);
      }
      onComposeComplete(currentImageUri.current);
    } finally {
      setComposing(false);
      onComposingChange?.(false);
    }
  };

  // Helper function to activate drag-drop mode after segmentation
  const activateDragDrop = async (x: number, y: number) => {
    if (!savedTouchCoords.current) return;

    const extractedUri = await segmentObject(x, y);

    if (extractedUri) {
      console.log('✅ Drag-drop mode ACTIVATED');

      segmentedObjectRef.current = extractedUri;
      sourceCoordsRef.current = { x, y };
      isDraggingRef.current = true;

      // Set initial position to the tap location (centered on the tap point)
      const baseX = x - 75; // 75 is half of 150 (object width)
      const baseY = y - 100; // 100 is half of 200 (object height)
      baseDragPosition.current = { x: baseX, y: baseY };
      dragPosition.setValue({ x: baseX, y: baseY });

      setSegmentedObject(extractedUri);
      setIsDragging(true);
      onDraggingChange?.(true);
    } else {
      savedTouchCoords.current = null;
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

        // console.log(`👆 Touch started - ${touchCount} finger(s)`);

        if (touchCount === 2) {
          // TWO FINGERS - Zoom mode
          // console.log('🔍 Zoom mode activated (2 fingers)');

          // CLEAR LONG-PRESS TIMER IMMEDIATELY
          if (longPressTimer.current) {
            console.log('⏹️ Cancelling long-press timer due to 2nd finger');
            clearTimeout(longPressTimer.current);
            longPressTimer.current = null;
          }

          // Stop vibration if 2nd finger added
          Vibration.cancel();

          // Clear any drag-drop state
          initialTouch.current = null;

          const distance = getDistance(evt.nativeEvent.touches);
          initialPinchDistance.current = distance;
          lastPinchDistance.current = distance;

          // Get current scale value
          scale.current.stopAnimation((value) => {
            initialScale.current = value;
          });
          translateX.current.stopAnimation((value) => {
            initialTranslate.current.x = value;
          });
          translateY.current.stopAnimation((value) => {
            initialTranslate.current.y = value;
          });
        } else if (touchCount === 1) {
          // ONE FINGER - Potential drag-drop mode
          const { locationX, locationY } = evt.nativeEvent;

          // console.log('👆 Single finger touch at (x, y):', locationX, locationY);

          // Show converted coordinates immediately
          const convertedCoords = convertToOriginalCoordinates(locationX, locationY);
          if (convertedCoords) {
            // console.log('📍 Converted image coordinates (x, y):', convertedCoords.x, convertedCoords.y);
          }

          initialTouch.current = { x: locationX, y: locationY };
          savedTouchCoords.current = { x: locationX, y: locationY }; // Save for async use

          // For small screens/mobile: Start long-press timer
          // For large screens/web: Double-click will be handled in onPanResponderRelease
          if (useLongPress) {
            // On mobile, long press activates drag-drop mode first, then triggers segmentation
            // console.log(`⏱️ Starting ${longPressDuration}ms long-press timer...`);
            longPressTimer.current = setTimeout(async () => {
              // If a drawing just ended recently, skip segmentation to avoid accidental triggers
              if (recentDrawingEndTimestamp && Date.now() - recentDrawingEndTimestamp < 500) {
                // console.log('⚠️ Skipping segmentation because a drawing just finished');
                return;
              }
              // Check if still only 1 finger
              if (currentTouchCount.current !== 1) {
                // console.log('⚠️ Touch count changed, aborting drag-drop');
                return;
              }

              if (!savedTouchCoords.current) return;

              console.log('⏱️ Long press completed on mobile!');

              // On mobile: Activate drag-drop mode first (if not already active)
              let shouldProceed = isDragDropModeActive;
              if (!isDragDropModeActive && onActivateDragDropMode) {
                console.log('📱 Activating drag-drop mode via long press');
                onActivateDragDropMode();
                // After activating, proceed with segmentation (state will update asynchronously)
                shouldProceed = true;
                // Wait a bit for state to propagate
                await wait(100);
              }

              // Only proceed if drag-drop mode is active (either was already active or just activated via callback)
              if (shouldProceed) {
                // Vibrate for 0.75s at the beginning of segmentation
                if (Platform.OS !== 'web') {
                  Vibration.vibrate(750);
                }

                await activateDragDrop(savedTouchCoords.current.x, savedTouchCoords.current.y);
              }
            }, longPressDuration) as unknown as number;
          } else if (isDragDropModeActive) {
            // On desktop/web: Only start timer if drag-drop mode is already active
            // (Double-click will be handled in onPanResponderRelease)
          }
        }
      },

      onPanResponderMove: (evt, gestureState) => {
        if (!enabled || composing) return;

        const touchCount = evt.nativeEvent.touches.length;

        // Update current touch count
        if (touchCount !== currentTouchCount.current) {
          // console.log(`🔄 Touch count changed: ${currentTouchCount.current} → ${touchCount}`);
          currentTouchCount.current = touchCount;

          // If 2nd finger added, cancel drag-drop timer and switch to zoom
          if (touchCount === 2 && initialTouchCount.current === 1) {
            // console.log('🔍 Switching to zoom mode (2nd finger added)');

            // Cancel long-press timer
            if (longPressTimer.current) {
              // console.log('⏹️ Cancelling long-press timer');
              clearTimeout(longPressTimer.current);
              longPressTimer.current = null;
            }

            // Stop vibration when 2nd finger added during long press
            Vibration.cancel();            // Clear drag-drop state
            initialTouch.current = null;

            // Initialize zoom
            const distance = getDistance(evt.nativeEvent.touches);
            initialPinchDistance.current = distance;
            lastPinchDistance.current = distance;

            scale.current.stopAnimation((value) => {
              initialScale.current = value;
            });
            translateX.current.stopAnimation((value) => {
              initialTranslate.current.x = value;
            });
            translateY.current.stopAnimation((value) => {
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

            scale.current.setValue(newScale);
            setZoomLevel(Math.round(newScale * 100));

            // Handle panning when zoomed
            if (newScale > 1.01) {
              translateX.current.setValue(initialTranslate.current.x + gestureState.dx);
              translateY.current.setValue(initialTranslate.current.y + gestureState.dy);
            } else {
              translateX.current.setValue(0);
              translateY.current.setValue(0);
            }
          }
        } else if (touchCount === 1 && isDraggingRef.current) {
          // ONE FINGER + DRAGGING - Handle drag
          dragPosition.x.setValue(baseDragPosition.current.x + gestureState.dx);
          dragPosition.y.setValue(baseDragPosition.current.y + gestureState.dy);
        }
      },

      onPanResponderRelease: async (evt, gestureState) => {
        // console.log('👇 Touch released');

        // Clear long-press timer
        if (longPressTimer.current) {
          clearTimeout(longPressTimer.current);
          longPressTimer.current = null;
          // Stop vibration if released before long press completes
          if (Platform.OS !== 'web') {
            Vibration.cancel();
          }
        }

        const touchCount = currentTouchCount.current;

        if (touchCount === 2 || initialTouchCount.current === 2) {
          // TWO FINGERS - Finalize zoom
          // console.log('🔍 Zoom gesture ended');
          initialPinchDistance.current = null;
          lastPinchDistance.current = null;
        } else if (touchCount === 1 || initialTouchCount.current === 1) {
          // ONE FINGER - Check if we were dragging
          if (isDraggingRef.current && sourceCoordsRef.current && segmentedObjectRef.current) {
            console.log('📍 Drag-drop completed, composing...');

            const capturedSource = sourceCoordsRef.current;
            const { locationX, locationY } = evt.nativeEvent;

            // DON'T reset drag state yet - keep object visible during composition
            // Object will be hidden when composition completes

            await composeObject(
              capturedSource.x,
              capturedSource.y,
              locationX,
              locationY
            );

            // NOW reset drag state after composition completes
            isDraggingRef.current = false;
            segmentedObjectRef.current = null;
            sourceCoordsRef.current = null;
            setIsDragging(false);
            setSegmentedObject(null);
            dragPosition.setValue({ x: 0, y: 0 });
            initialTouch.current = null;
            onDraggingChange?.(false);
          } else if (useDoubleClick && initialTouch.current) {
            // Double-click detection for large screens/web
            // Use ref to get current state (avoids closure issues)
            const dragDropActive = isDragDropModeActiveRef.current;

            const { locationX, locationY } = evt.nativeEvent;
            const currentTime = Date.now();
            const timeSinceLastClick = currentTime - lastClickTime.current;

            // Check if this is a double-click (within DOUBLE_CLICK_DELAY and similar coordinates)
            const isDoubleClick = timeSinceLastClick < DOUBLE_CLICK_DELAY &&
              lastClickCoords.current &&
              Math.abs(locationX - lastClickCoords.current.x) < 10 &&
              Math.abs(locationY - lastClickCoords.current.y) < 10;

            if (isDoubleClick) {
              // Double-click detected - only proceed if drag-drop mode is active
              if (!dragDropActive) {
                console.log('⚠️ Double-click detected but drag-drop mode not active - ignoring');
                // Reset tracking
                lastClickTime.current = 0;
                lastClickCoords.current = null;
                if (doubleClickTimer.current) {
                  clearTimeout(doubleClickTimer.current);
                  doubleClickTimer.current = null;
                }
                initialTouch.current = null;
                return;
              }

              console.log('🖱️ Double-click detected! Activating drag-drop...');
              // Clear any pending single-click timer
              if (doubleClickTimer.current) {
                clearTimeout(doubleClickTimer.current);
                doubleClickTimer.current = null;
              }
              // Reset double-click tracking
              lastClickTime.current = 0;
              lastClickCoords.current = null;

              // Activate drag-drop
              await activateDragDrop(locationX, locationY);
            } else {
              // First click - wait to see if there's a second click
              // Only track if drag-drop mode is active
              if (dragDropActive) {
                console.log('👆 First click tracked (drag-drop mode active)');
                lastClickTime.current = currentTime;
                lastClickCoords.current = { x: locationX, y: locationY };

                // Clear any existing timer
                if (doubleClickTimer.current) {
                  clearTimeout(doubleClickTimer.current);
                }

                // Set timer to clear double-click tracking if no second click
                doubleClickTimer.current = setTimeout(() => {
                  lastClickTime.current = 0;
                  lastClickCoords.current = null;
                  doubleClickTimer.current = null;
                }, DOUBLE_CLICK_DELAY) as unknown as number;
              } else {
                console.log('⚠️ First click ignored - drag-drop mode not active');
                initialTouch.current = null;
              }
            }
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
        // console.log('⚠️ Gesture terminated');

        if (longPressTimer.current) {
          clearTimeout(longPressTimer.current);
          longPressTimer.current = null;
        }

        // Stop vibration on gesture termination
        Vibration.cancel(); isDraggingRef.current = false;
        segmentedObjectRef.current = null;
        sourceCoordsRef.current = null;
        setIsDragging(false);
        setSegmentedObject(null);
        dragPosition.setValue({ x: 0, y: 0 });
        initialTouch.current = null;
        currentTouchCount.current = 0;
        initialTouchCount.current = 0;
        onDraggingChange?.(false);
      },
    })
  ).current;

  // Clear timers when drag-drop mode is deactivated
  useEffect(() => {
    if (!isDragDropModeActive) {
      // Clear long-press timer
      if (longPressTimer.current) {
        clearTimeout(longPressTimer.current);
        longPressTimer.current = null;
      }
      // Clear double-click timer and reset tracking
      if (doubleClickTimer.current) {
        clearTimeout(doubleClickTimer.current);
        doubleClickTimer.current = null;
      }
      lastClickTime.current = 0;
      lastClickCoords.current = null;
    }
  }, [isDragDropModeActive]);

  useEffect(() => {
    return () => {
      if (longPressTimer.current) {
        clearTimeout(longPressTimer.current);
      }
      if (doubleClickTimer.current) {
        clearTimeout(doubleClickTimer.current);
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
              { translateX: translateX.current },
              { translateY: translateY.current },
              { scale: scale.current },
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
      {/* Segmenting overlay - simple transparent overlay */}
      {/* Segmentation Loading Modal */}
      <SegmentationLoading visible={isSegmenting} />

      {isSegmenting && (
        <View style={styles.segmentingOverlay} pointerEvents="none" />
      )}
      {/* Active indicator */}
      {isDragging && !composing && !isSegmenting && (
        <View style={styles.activeOverlay} pointerEvents="none">
          <View style={styles.activeBox}>
            <Text style={styles.activeText}>Dragging - Release to place</Text>
          </View>
        </View>
      )}
      {/* Processing overlay with animated dots */}
      {composing && (
        <View style={styles.processingOverlay} pointerEvents="none">
          <View style={styles.processingBox}>
            <Text style={styles.processingText}>{processingMessage}</Text>
            <AnimatedDots />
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
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000,
  },
  loadingText: {
    color: '#ffffff',
    fontSize: 18,
    marginTop: 16,
    fontWeight: '600',
  },
  loadingSubtext: {
    color: '#999999',
    fontSize: 14,
    marginTop: 8,
  },
  segmentingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.2)',
    zIndex: 1000,
  },
  processingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000,
  },
  processingBox: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    paddingHorizontal: 30,
    paddingVertical: 20,
    borderRadius: 16,
    alignItems: 'center',
  },
  processingText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 15,
    textAlign: 'center',
    paddingHorizontal: 10,
  },
  dotsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#58a6ff',
  },
});