import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import axios from 'axios';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import React, { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import {
  ActivityIndicator,
  Dimensions,
  GestureResponderEvent,
  Image,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  PanResponderGestureState,
  PanResponderInstance,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { appendImageToFormData, getFormDataAxiosConfig } from '../../utils/formDataUtils';
import PosterLoading from '../Loading Screens/PosterLoading';
import ReplicationLoadingAnimation from './ReplicationLoadingAnimation';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');
const MIN_REQUEST_INTERVAL = 2000; // 2 seconds between requests
const API_TIMEOUT = 3000000;
const API_BASE = process.env.EXPO_PUBLIC_ADOBE_API_BASE;

// Rate limiting tracker
let lastReplicationRequest = 0;

/**
 * Check if enough time has passed since last replication request
 */
function checkRateLimit(): void {
  const now = Date.now();
  const timeSinceLastRequest = now - lastReplicationRequest;

  if (timeSinceLastRequest < MIN_REQUEST_INTERVAL) {
    const waitTime = Math.ceil((MIN_REQUEST_INTERVAL - timeSinceLastRequest) / 1000);
  }

  lastReplicationRequest = now;
}

interface ReplicationModalProps {
  visible: boolean;
  onClose: () => void;
  targetImage: string | null;
  onReferenceImageSelected?: (imageUri: string) => void;
  onImageGenerated?: (imageBase64: string, refinedPrompt: string) => void;
  onReplicationStart?: () => void;
  onReplicationError?: () => void;
}

export default function ReplicationModal({ visible, onClose, targetImage, onReferenceImageSelected, onImageGenerated, onReplicationStart, onReplicationError }: ReplicationModalProps) {
  const [referenceImage, setReferenceImage] = useState<string | null>(null);
  const [tempImageUri, setTempImageUri] = useState<string | null>(null);
  const [showCropView, setShowCropView] = useState(false);
  const [imageSize, setImageSize] = useState({ width: 0, height: 0 });
  const [displaySize, setDisplaySize] = useState({ width: 0, height: 0 });
  const [parameters, setParameters] = useState('');
  const [loading, setLoading] = useState(false);
  const [hasEnteredText, setHasEnteredText] = useState(false);
  const [showLoadingAnimation, setShowLoadingAnimation] = useState(false);
  const [animationComplete, setAnimationComplete] = useState(false);
  const [apiResponseReceived, setApiResponseReceived] = useState(false);
  const [keyboardVisible, setKeyboardVisible] = useState(false);

  // SAM mask statespercentage_of_image: number }[]>([]);
  const [selectedMaskId, setSelectedMaskId] = useState<number | null>(null);
  const [showMaskSelection, setShowMaskSelection] = useState(false);

  // Crop rectangle state
  const [crop, setCrop] = useState({
    left: 10,
    top: 10,
    right: 300,
    bottom: 300,
  });

  // Listen to keyboard events
  useEffect(() => {
    const keyboardDidShowListener = Keyboard.addListener(
      'keyboardDidShow',
      () => setKeyboardVisible(true)
    );
    const keyboardDidHideListener = Keyboard.addListener(
      'keyboardDidHide',
      () => setKeyboardVisible(false)
    );

    return () => {
      keyboardDidShowListener.remove();
      keyboardDidHideListener.remove();
    };
  }, []);

  const handleSelectImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      toast.error('Sorry, we need camera roll permissions to upload images!');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: false,
      quality: 1,
    });

    if (!result.canceled) {
      const uri = result.assets[0].uri;

      // Get image dimensions
      Image.getSize(
        uri,
        (width, height) => {
          // Calculate display dimensions
          const maxWidth = SCREEN_WIDTH * 0.85;
          const maxHeight = SCREEN_HEIGHT * 0.6;
          const aspectRatio = width / height;

          let displayWidth = maxWidth;
          let displayHeight = displayWidth / aspectRatio;

          if (displayHeight > maxHeight) {
            displayHeight = maxHeight;
            displayWidth = displayHeight * aspectRatio;
          }

          setImageSize({ width, height });
          setDisplaySize({ width: displayWidth, height: displayHeight });

          // Initialize crop rectangle with padding
          setCrop({
            left: 10,
            top: 10,
            right: displayWidth - 10,
            bottom: displayHeight - 10,
          });

          setTempImageUri(uri);
          setShowCropView(true);
        },
        (error) => {
          console.error('Failed to get image size:', error);
          setReferenceImage(uri);
          // Notify parent component about reference image selection
          if (onReferenceImageSelected) {
            onReferenceImageSelected(uri);
          }
        }
      );
    }
  };

  const handleCropConfirm = async () => {
    if (tempImageUri) {
      try {
        // Calculate the crop region in original image coordinates
        const scaleX = imageSize.width / displaySize.width;
        const scaleY = imageSize.height / displaySize.height;

        const cropRegion = {
          originX: Math.round(crop.left * scaleX),
          originY: Math.round(crop.top * scaleY),
          width: Math.round((crop.right - crop.left) * scaleX),
          height: Math.round((crop.bottom - crop.top) * scaleY),
        };

        console.log('Cropping image:', cropRegion);

        // Crop the image
        const croppedImage = await manipulateAsync(
          tempImageUri,
          [{ crop: cropRegion }],
          { format: SaveFormat.PNG, compress: 1 }
        );

        setReferenceImage(croppedImage.uri);
        // Notify parent component about reference image selection
        if (onReferenceImageSelected) {
          onReferenceImageSelected(croppedImage.uri);
        }
        setShowCropView(false);
        setTempImageUri(null);
      } catch (error) {
        console.error('Crop failed:', error);
        // Fall back to using the original image
        setReferenceImage(tempImageUri);
        // Notify parent component about reference image selection
        if (onReferenceImageSelected) {
          onReferenceImageSelected(tempImageUri);
        }
        setShowCropView(false);
        setTempImageUri(null);
      }
    }
  };

  const handleCropCancel = () => {
    setShowCropView(false);
    setTempImageUri(null);
  };

  // Clamp crop values
  const clampCrop = (c: typeof crop) => {
    const minSize = 50;
    let { left, top, right, bottom } = c;

    // Keep inside canvas
    left = Math.max(0, Math.min(left, displaySize.width - minSize));
    right = Math.max(minSize, Math.min(right, displaySize.width));
    top = Math.max(0, Math.min(top, displaySize.height - minSize));
    bottom = Math.max(minSize, Math.min(bottom, displaySize.height));

    // Enforce minimum size
    if (right - left < minSize) {
      if (left + minSize <= displaySize.width) right = left + minSize;
      else left = right - minSize;
    }
    if (bottom - top < minSize) {
      if (top + minSize <= displaySize.height) bottom = top + minSize;
      else top = bottom - minSize;
    }

    return { left, top, right, bottom };
  };

  // Create pan responders for edges
  const createEdgePanResponder = (edge: 'left' | 'right' | 'top' | 'bottom'): PanResponderInstance => {
    let startCrop = { ...crop };

    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        startCrop = { ...crop };
      },
      onPanResponderMove: (_evt: GestureResponderEvent, gesture: PanResponderGestureState) => {
        const next = { ...startCrop };

        if (edge === 'left') {
          next.left = startCrop.left + gesture.dx;
        } else if (edge === 'right') {
          next.right = startCrop.right + gesture.dx;
        } else if (edge === 'top') {
          next.top = startCrop.top + gesture.dy;
        } else if (edge === 'bottom') {
          next.bottom = startCrop.bottom + gesture.dy;
        }

        setCrop(clampCrop(next));
      },
    });
  };

  // Create pan responders for corners
  const createCornerPanResponder = (corner: 'topLeft' | 'topRight' | 'bottomLeft' | 'bottomRight'): PanResponderInstance => {
    let startCrop = { ...crop };

    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        startCrop = { ...crop };
      },
      onPanResponderMove: (_evt: GestureResponderEvent, gesture: PanResponderGestureState) => {
        const next = { ...startCrop };

        if (corner === 'topLeft') {
          next.left = startCrop.left + gesture.dx;
          next.top = startCrop.top + gesture.dy;
        } else if (corner === 'topRight') {
          next.right = startCrop.right + gesture.dx;
          next.top = startCrop.top + gesture.dy;
        } else if (corner === 'bottomLeft') {
          next.left = startCrop.left + gesture.dx;
          next.bottom = startCrop.bottom + gesture.dy;
        } else if (corner === 'bottomRight') {
          next.right = startCrop.right + gesture.dx;
          next.bottom = startCrop.bottom + gesture.dy;
        }

        setCrop(clampCrop(next));
      },
    });
  };

  // Pan responder for dragging the entire rectangle
  const createDragPanResponder = (): PanResponderInstance => {
    let startCrop = { ...crop };

    return PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        startCrop = { ...crop };
      },
      onPanResponderMove: (_evt: GestureResponderEvent, gesture: PanResponderGestureState) => {
        const rectWidth = startCrop.right - startCrop.left;
        const rectHeight = startCrop.bottom - startCrop.top;

        let newLeft = startCrop.left + gesture.dx;
        let newTop = startCrop.top + gesture.dy;

        // Keep rectangle within canvas bounds
        if (newLeft < 0) newLeft = 0;
        if (newTop < 0) newTop = 0;
        if (newLeft + rectWidth > displaySize.width) newLeft = displaySize.width - rectWidth;
        if (newTop + rectHeight > displaySize.height) newTop = displaySize.height - rectHeight;

        setCrop({
          left: newLeft,
          top: newTop,
          right: newLeft + rectWidth,
          bottom: newTop + rectHeight,
        });
      },
    });
  };

  const leftEdgePan = createEdgePanResponder('left');
  const rightEdgePan = createEdgePanResponder('right');
  const topEdgePan = createEdgePanResponder('top');
  const bottomEdgePan = createEdgePanResponder('bottom');

  const topLeftCornerPan = createCornerPanResponder('topLeft');
  const topRightCornerPan = createCornerPanResponder('topRight');
  const bottomLeftCornerPan = createCornerPanResponder('bottomLeft');
  const bottomRightCornerPan = createCornerPanResponder('bottomRight');

  const dragPanResponder = createDragPanResponder();

  const rectWidth = crop.right - crop.left;
  const rectHeight = crop.bottom - crop.top;

  const canvasLeft = (SCREEN_WIDTH - displaySize.width) / 2;
  const canvasTop = (SCREEN_HEIGHT - displaySize.height) / 2 - 40;

  const handleReplicate = async () => {
    if (!targetImage) {
      toast.error('Select 1 layer');
      return;
    }

    if (!referenceImage) {
      toast.error('Please select a reference image');
      return;
    }

    if (!parameters.trim()) {
      toast.error('Please enter at least one character in the parameters field');
      return;
    }

    // Validate API base URL
    if (!API_BASE) {
      console.error('❌ API_BASE is not configured. Set EXPO_PUBLIC_ADOBE_API_BASE environment variable.');
      toast.error('API configuration error. Please check your environment variables.');
      return;
    }

    // Close modal immediately and notify parent to show loading
    onClose();
    if (onReplicationStart) {
      onReplicationStart();
    }

    setLoading(true);
    setShowLoadingAnimation(true);
    setAnimationComplete(false);
    setApiResponseReceived(false);

    try {
      // Check rate limit
      checkRateLimit();

      console.log('🎨 Starting replication...');
      console.log('📝 User prompt:', parameters.trim() || 'No prompt provided');
      console.log('🌐 API Base:', API_BASE);
      console.log('📸 Target image URI:', targetImage.substring(0, 50) + '...');
      console.log('📸 Reference image URI:', referenceImage.substring(0, 50) + '...');

      // Create FormData for multipart/form-data
      const formData = new FormData();

      // Add user_prompt (text field)
      if (parameters.trim()) {
        formData.append('user_prompt', parameters.trim());
      }

      // Validate images exist
      if (!targetImage || targetImage.trim() === '') {
        throw new Error('Target image is required');
      }
      if (!referenceImage || referenceImage.trim() === '') {
        throw new Error('Reference image is required');
      }

      // Add original_image (file field) - use utility for web/native compatibility
      console.log('📤 Preparing original_image for FormData...');
      console.log('📸 Target image URI type:', targetImage.substring(0, 20));
      try {
        await appendImageToFormData(formData, 'original_image', targetImage, {
          type: 'image/jpeg',
          name: 'original_image.jpg',
        });
        console.log('✅ original_image prepared successfully');
      } catch (imgError: any) {
        console.error('❌ Failed to prepare original_image:', imgError);
        throw new Error(`Failed to prepare target image: ${imgError.message}`);
      }

      // Add reference_image (file field) - use utility for web/native compatibility
      console.log('📤 Preparing reference_image for FormData...');
      console.log('📸 Reference image URI type:', referenceImage.substring(0, 20));
      try {
        await appendImageToFormData(formData, 'reference_image', referenceImage, {
          type: 'image/jpeg',
          name: 'reference_image.jpg',
        });
        console.log('✅ reference_image prepared successfully');
      } catch (imgError: any) {
        console.error('❌ Failed to prepare reference_image:', imgError);
        throw new Error(`Failed to prepare reference image: ${imgError.message}`);
      }

      // Ensure API_BASE doesn't have trailing slash and construct proper URL
      const apiBase = API_BASE?.replace(/\/+$/, ''); // Remove trailing slashes
      const apiUrl = `${apiBase}/api/v1/replicate`;

      console.log('📤 Sending multipart form with:', {
        user_prompt: parameters.trim() || 'none',
        original_image: 'attached',
        reference_image: 'attached',
        endpoint: apiUrl,
      });

      // Call the replication API with multipart/form-data
      // Use utility config to avoid manual Content-Type header (causes 422 errors)
      const response = await axios.post(
        apiUrl,
        formData,
        {
          timeout: API_TIMEOUT,
          ...getFormDataAxiosConfig(),
          // Add error handling for CORS and network issues
          validateStatus: (status) => {
            // Don't throw on 4xx/5xx, handle them in response
            return status >= 200 && status < 600;
          },
        }
      );

      // Check response status
      if (response.status >= 200 && response.status < 300) {
        console.log('✅ Replication response:', response.data);
        setApiResponseReceived(true);

        // Hide animation
        setShowLoadingAnimation(false);

        // Handle the new response schema for /api/v1/replicate:
        // {
        //   "full_attributes": { ... },      // Object with attribute keys (mostly null)
        //   "selected_attributes": {},       // Object with selected attributes
        //   "flux_prompt": "",               // Generated prompt string
        //   "edited_image_base64": "/9j..."  // Base64 encoded image (JPEG/PNG)
        // }
        // Note: Web-compatible implementation - no file system or cache used
        console.log('📦 Full response structure:', {
          hasFullAttributes: !!response.data?.full_attributes,
          hasSelectedAttributes: !!response.data?.selected_attributes,
          hasFluxPrompt: !!response.data?.flux_prompt,
          hasEditedImage: !!response.data?.edited_image_base64,
          responseKeys: Object.keys(response.data || {}),
        });

        let imageBase64: string | null = null;
        let fluxPrompt: string = '';

        // Handle new response schema - edited_image_base64 is directly in response.data
        if (response.data?.edited_image_base64) {
          imageBase64 = response.data.edited_image_base64;
          fluxPrompt = response.data.flux_prompt || '';

          console.log('✅ Found edited_image_base64 in response');
          console.log('📝 Flux prompt:', fluxPrompt || 'Not provided');
          console.log('📐 Image base64 length:', imageBase64?.length || 0);

          // Log attributes if available (for debugging)
          if (response.data.full_attributes) {
            console.log('🎨 Full attributes available:', Object.keys(response.data.full_attributes || {}));
          }
          if (response.data.selected_attributes) {
            console.log('✅ Selected attributes:', response.data.selected_attributes);
          }
        } else if (response.data?.success && response.data?.data?.edited_image_base64) {
          // Wrapped in success/data structure (backward compatibility)
          imageBase64 = response.data.data.edited_image_base64;
          fluxPrompt = response.data.data?.flux_prompt || response.data?.flux_prompt || '';
        } else if (response.data?.result_image) {
          // Alternative field name (backward compatibility)
          imageBase64 = response.data.result_image;
        } else if (response.data?.image) {
          // Generic image field (backward compatibility)
          imageBase64 = response.data.image;
        } else if (typeof response.data === 'string') {
          // Direct string response (backward compatibility)
          imageBase64 = response.data;
        }

        if (imageBase64) {
          console.log('🖼️ Replicated image received');

          // Clean the base64 string - remove any whitespace, newlines, or data URI prefix
          let cleanBase64 = imageBase64.trim().replace(/\s/g, '');

          // Remove data URI prefix if present
          if (cleanBase64.startsWith('data:')) {
            const commaIndex = cleanBase64.indexOf(',');
            if (commaIndex !== -1) {
              cleanBase64 = cleanBase64.substring(commaIndex + 1);
            }
          }

          // Determine image type from base64 signature
          // JPEG base64 starts with /9j/4AAQ or i/9j/
          // PNG base64 starts with iVBORw0KGgo
          // WebP base64 starts with UklGR
          let imageType = 'image/jpeg'; // Default to JPEG since user's example shows JPEG
          if (cleanBase64.startsWith('/9j/') || cleanBase64.startsWith('i/9j/') || cleanBase64.startsWith('/9j')) {
            imageType = 'image/jpeg';
          } else if (cleanBase64.startsWith('iVBORw0KGgo') || cleanBase64.startsWith('iVBOR')) {
            imageType = 'image/png';
          } else if (cleanBase64.startsWith('UklGR')) {
            imageType = 'image/webp';
          }

          console.log('🖼️ Detected image type:', imageType);
          console.log('📏 Clean base64 length:', cleanBase64.length);
          console.log('🔍 Base64 signature (first 20 chars):', cleanBase64.substring(0, 20));

          // Create data URI - always create fresh data URI for web (no cache)
          const finalImageUri = `data:${imageType};base64,${cleanBase64}`;

          console.log('✅ Final image URI format:', finalImageUri.substring(0, 50) + '...');
          console.log('📏 Image URI length:', finalImageUri.length);

          // Call the callback with the generated image and flux prompt
          if (onImageGenerated) {
            onImageGenerated(finalImageUri, fluxPrompt);
          }

          // Close the modal
          handleClose();
          onClose();
        } else {
          console.error('❌ No image found in response.');
          console.error('📦 Response data:', JSON.stringify(response.data, null, 2).substring(0, 500));
          console.error('🔑 Response keys:', Object.keys(response.data || {}));
          toast.error(`Replication failed: No image data in response. ${response.data?.error || 'Unknown error'}`);
          // Hide loading screen on error
          if (onReplicationError) {
            onReplicationError();
          }
        }
      } else {
        // HTTP error status
        console.error('❌ Replication HTTP error:', response.status, response.statusText);
        const errorMsg = response.data?.error || response.data?.message || `HTTP ${response.status}: ${response.statusText}`;
        toast.error(`Replication failed: ${errorMsg}`);
        setShowLoadingAnimation(false);
        // Hide loading screen on error
        if (onReplicationError) {
          onReplicationError();
        }
      }
    } catch (error: any) {
      console.error('❌ Replication error:', error);
      console.error('❌ Error details:', {
        message: error.message,
        code: error.code,
        response: error.response?.data,
        status: error.response?.status,
        statusText: error.response?.statusText,
      });

      setShowLoadingAnimation(false);
      // Hide loading screen on error
      if (onReplicationError) {
        onReplicationError();
      }

      // Extract detailed error message
      let errorMessage = 'Unknown error occurred';

      // Check for specific error types
      if (error.code === 'ECONNABORTED' || error.message?.includes('timeout')) {
        // Timeout error handling
        errorMessage = 'Request timed out. The server took too long to respond. Please try again.';
      } else if (error.message?.includes('Network Error') || error.code === 'ERR_NETWORK') {
        // Network error could be CORS, connection refused, or endpoint not found
        if (!error.response) {
          // No response means request never reached server (CORS, network down, wrong URL)
          errorMessage = `Network error: Cannot reach server. Please check:
- The API endpoint is correct
- CORS is enabled on the server
- Your internet connection is working
- The server is running`;
        } else {
          errorMessage = 'Network error. Please check your internet connection and try again.';
        }
      } else if (error.response?.status === 404) {
        errorMessage = 'API endpoint not found. Please verify the endpoint URL is correct.';
      } else if (error.response?.status === 403 || error.response?.status === 401) {
        errorMessage = 'Access denied. Please check your API credentials.';
      } else if (error.response?.status >= 500) {
        errorMessage = 'Server error. Please try again later.';
      } else if (error.response?.data?.error) {
        errorMessage = error.response.data.error;
      } else if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      } else if (error.response?.data?.detail) {
        errorMessage = typeof error.response.data.detail === 'string'
          ? error.response.data.detail
          : JSON.stringify(error.response.data.detail);
      } else if (error.message) {
        errorMessage = error.message;
      }

      console.error('❌ Final error message:', errorMessage);
      toast.error(`Replication failed: ${errorMessage}`);
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setReferenceImage(null);
    setTempImageUri(null);
    setShowCropView(false);
    setParameters('');
    setHasEnteredText(false);
    setSelectedMaskId(null);
    setShowMaskSelection(false);
    setShowLoadingAnimation(false);
    setAnimationComplete(false);
    setApiResponseReceived(false);
    onClose();
  };

  const handleParametersChange = (text: string) => {
    setParameters(text);
    setHasEnteredText(text.trim().length > 0);
  };

  // Calculate display dimensions maintaining aspect ratio
  const getDisplayDimensions = () => {
    const maxWidth = SCREEN_WIDTH - 40;
    const maxHeight = 300;

    if (!imageSize.width || !imageSize.height) {
      return { width: maxWidth, height: maxHeight };
    }

    const aspectRatio = imageSize.width / imageSize.height;

    let width = maxWidth;
    let height = width / aspectRatio;

    if (height > maxHeight) {
      height = maxHeight;
      width = height * aspectRatio;
    }

    return { width, height };
  };

  const displayDimensions = getDisplayDimensions();

  return (
    <>
      <Modal
        visible={visible && !showCropView}
        animationType="slide"
        transparent={true}
        onRequestClose={handleClose}
        presentationStyle="overFullScreen"
      >
        <TouchableWithoutFeedback onPress={!referenceImage ? handleClose : undefined}>
          <KeyboardAvoidingView
            style={styles.overlay}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            enabled={false}
          >
            <TouchableWithoutFeedback>
              <View style={[styles.modalContainer, keyboardVisible && styles.modalContainerKeyboardOpen]}>
                {/* Header */}
                <View style={styles.header}>
                  <Text style={styles.headerTitle}>Replication</Text>
                  <TouchableOpacity onPress={handleClose} style={styles.closeButton}>
                    <MaterialIcons name="close" size={24} color="#ffffff" />
                  </TouchableOpacity>
                </View>

                {/* Content - Scrollable */}
                <ScrollView
                  style={styles.scrollView}
                  contentContainerStyle={styles.contentContainer}
                  showsVerticalScrollIndicator={true}
                  keyboardShouldPersistTaps="handled"
                >
                  {!referenceImage ? (
                    // Upload Area
                    <TouchableOpacity
                      style={styles.uploadArea}
                      onPress={handleSelectImage}
                      activeOpacity={0.7}
                    >
                      <MaterialIcons name="file-upload" size={48} color="#888" />
                      <Text style={styles.uploadText}>Reference Image</Text>
                    </TouchableOpacity>
                  ) : (
                    // Reference Image Display
                    <View style={styles.imageContainer}>
                      {/* Parameters Input - Moved to top */}
                      <Text style={styles.questionText}>
                        Which parameters do you want to influence the target image? (Optional)
                      </Text>
                      <TextInput
                        style={styles.parametersInput}
                        placeholder="e.g., extract colors and textures, clothing style, etc."
                        placeholderTextColor="#666"
                        value={parameters}
                        onChangeText={handleParametersChange}
                        multiline
                        editable={!loading}
                      />

                      {/* Reference Image Display - Moved below input */}
                      <View style={styles.imageWrapper}>
                        <Image
                          source={{ uri: referenceImage }}
                          style={styles.referenceImage}
                          resizeMode="cover"
                        />
                        <View style={styles.imageLabel}>
                          <Text style={styles.imageLabelText}>Reference Image</Text>
                        </View>

                        {/* Remove Image Button - only show if user hasn't entered text */}
                        {!hasEnteredText && (
                          <TouchableOpacity
                            style={styles.removeImageButton}
                            onPress={() => {
                              setReferenceImage(null);
                              setTempImageUri(null);
                            }}
                          >
                            <MaterialIcons name="close" size={20} color="#ffffff" />
                          </TouchableOpacity>
                        )}
                      </View>

                      {/* Replicate Button */}
                      <TouchableOpacity
                        style={[
                          styles.replicateButton,
                          (!referenceImage || loading || !parameters.trim()) && styles.replicateButtonDisabled,
                        ]}
                        onPress={handleReplicate}
                        disabled={!referenceImage || loading || !parameters.trim()}
                      >
                        {loading ? (
                          <ActivityIndicator size="small" color="#ffffff" />
                        ) : (
                          <Text style={styles.replicateButtonText}>Replicate</Text>
                        )}
                      </TouchableOpacity>
                    </View>
                  )}
                </ScrollView>
              </View>
            </TouchableWithoutFeedback>
          </KeyboardAvoidingView>
        </TouchableWithoutFeedback>
      </Modal>

      {/* Crop View Modal */}
      <Modal
        visible={showCropView && tempImageUri !== null}
        animationType="fade"
        transparent={false}
        onRequestClose={handleCropCancel}
      >
        <SafeAreaView style={styles.cropContainer} edges={['top', 'bottom']}>
          {/* Crop Header */}
          <View style={styles.cropHeader}>
            <TouchableOpacity onPress={handleCropCancel} style={styles.cropHeaderButton}>
              <MaterialIcons name="close" size={24} color="#ffffff" />
            </TouchableOpacity>
            <Text style={styles.cropHeaderTitle}>Adjust Image</Text>
            <TouchableOpacity onPress={handleCropConfirm} style={styles.cropHeaderButton}>
              <MaterialIcons name="check" size={24} color="#31a8ff" />
            </TouchableOpacity>
          </View>

          {/* Interactive Crop Canvas */}
          <View style={styles.cropImageContainer}>
            {tempImageUri && (
              <>
                {/* Base Image */}
                <Image
                  source={{ uri: tempImageUri }}
                  style={[
                    styles.cropImage,
                    {
                      width: displaySize.width,
                      height: displaySize.height,
                      position: 'absolute',
                      left: canvasLeft,
                      top: canvasTop,
                    },
                  ]}
                  resizeMode="contain"
                />

                {/* Dark Overlays - Top */}
                <View
                  style={{
                    position: 'absolute',
                    left: canvasLeft,
                    top: canvasTop,
                    width: displaySize.width,
                    height: crop.top,
                    backgroundColor: 'rgba(0, 0, 0, 0.6)',
                  }}
                />

                {/* Dark Overlays - Bottom */}
                <View
                  style={{
                    position: 'absolute',
                    left: canvasLeft,
                    top: canvasTop + crop.bottom,
                    width: displaySize.width,
                    height: displaySize.height - crop.bottom,
                    backgroundColor: 'rgba(0, 0, 0, 0.6)',
                  }}
                />

                {/* Dark Overlays - Left */}
                <View
                  style={{
                    position: 'absolute',
                    left: canvasLeft,
                    top: canvasTop + crop.top,
                    width: crop.left,
                    height: rectHeight,
                    backgroundColor: 'rgba(0, 0, 0, 0.6)',
                  }}
                />

                {/* Dark Overlays - Right */}
                <View
                  style={{
                    position: 'absolute',
                    left: canvasLeft + crop.right,
                    top: canvasTop + crop.top,
                    width: displaySize.width - crop.right,
                    height: rectHeight,
                    backgroundColor: 'rgba(0, 0, 0, 0.6)',
                  }}
                />

                {/* Crop Rectangle Border */}
                <View
                  style={{
                    position: 'absolute',
                    left: canvasLeft + crop.left,
                    top: canvasTop + crop.top,
                    width: rectWidth,
                    height: rectHeight,
                    borderWidth: 2,
                    borderColor: '#31a8ff',
                  }}
                >
                  {/* Center Drag Area */}
                  <View
                    style={{
                      flex: 1,
                      justifyContent: 'center',
                      alignItems: 'center',
                    }}
                    {...dragPanResponder.panHandlers}
                  >
                    <View style={styles.dragIndicator} />
                  </View>
                </View>

                {/* Corner Handles */}
                <View
                  style={[
                    styles.cornerHandle,
                    {
                      left: canvasLeft + crop.left - 15,
                      top: canvasTop + crop.top - 15,
                    },
                  ]}
                  {...topLeftCornerPan.panHandlers}
                />
                <View
                  style={[
                    styles.cornerHandle,
                    {
                      left: canvasLeft + crop.right - 15,
                      top: canvasTop + crop.top - 15,
                    },
                  ]}
                  {...topRightCornerPan.panHandlers}
                />
                <View
                  style={[
                    styles.cornerHandle,
                    {
                      left: canvasLeft + crop.left - 15,
                      top: canvasTop + crop.bottom - 15,
                    },
                  ]}
                  {...bottomLeftCornerPan.panHandlers}
                />
                <View
                  style={[
                    styles.cornerHandle,
                    {
                      left: canvasLeft + crop.right - 15,
                      top: canvasTop + crop.bottom - 15,
                    },
                  ]}
                  {...bottomRightCornerPan.panHandlers}
                />

                {/* Edge Handles */}
                <View
                  style={[
                    styles.edgeHandleVertical,
                    {
                      left: canvasLeft + crop.left - 10,
                      top: canvasTop + crop.top,
                      height: rectHeight,
                    },
                  ]}
                  {...leftEdgePan.panHandlers}
                />
                <View
                  style={[
                    styles.edgeHandleVertical,
                    {
                      left: canvasLeft + crop.right - 10,
                      top: canvasTop + crop.top,
                      height: rectHeight,
                    },
                  ]}
                  {...rightEdgePan.panHandlers}
                />
                <View
                  style={[
                    styles.edgeHandleHorizontal,
                    {
                      left: canvasLeft + crop.left,
                      top: canvasTop + crop.top - 10,
                      width: rectWidth,
                    },
                  ]}
                  {...topEdgePan.panHandlers}
                />
                <View
                  style={[
                    styles.edgeHandleHorizontal,
                    {
                      left: canvasLeft + crop.left,
                      top: canvasTop + crop.bottom - 10,
                      width: rectWidth,
                    },
                  ]}
                  {...bottomEdgePan.panHandlers}
                />
              </>
            )}
          </View>

          {/* Info Text */}
          <View style={styles.cropInfoContainer}>
            <Text style={styles.cropInfoText}>
              Drag corners or edges to adjust the crop area
            </Text>
          </View>
        </SafeAreaView>
      </Modal>

      {/* Mask Selection Modal */}
      <Modal
        visible={showMaskSelection}
        animationType="slide"
        transparent={true}
        onRequestClose={() => {
          setShowMaskSelection(false);
        }}
      >
        <View style={styles.overlay}>
          <View style={[styles.modalContainer, { maxHeight: '80%' }]}>
            {/* Header */}
            <View style={styles.header}>
              <Text style={styles.headerTitle}>Select Mask Region</Text>
              <TouchableOpacity
                onPress={() => {
                  setShowMaskSelection(false);
                }}
                style={styles.closeButton}
              >
                <MaterialIcons name="close" size={24} color="#ffffff" />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Loading Animation */}
      <ReplicationLoadingAnimation
        visible={showLoadingAnimation}
        onComplete={() => setAnimationComplete(true)}
      />

      {/* Replication Processing Overlay with Sequential Messages */}
      <PosterLoading visible={loading} />
    </>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    backgroundColor: '#1a1a1a',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '90%',
    flexDirection: 'column',
  },
  modalContainerKeyboardOpen: {
    maxHeight: '95%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
    flexShrink: 0,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  closeButton: {
    padding: 4,
  },
  scrollView: {
    flex: 1,
  },
  contentContainer: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 20,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  uploadArea: {
    backgroundColor: '#2a2a2c',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#3a3a3c',
    borderStyle: 'dashed',
    paddingVertical: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadText: {
    color: '#888',
    fontSize: 16,
    marginTop: 12,
    fontWeight: '500',
  },
  imageContainer: {
    gap: 16,
  },
  imageWrapper: {
    position: 'relative',
    borderRadius: 12,
    overflow: 'hidden',
  },
  referenceImage: {
    width: '100%',
    height: 200,
    borderRadius: 12,
  },
  imageLabel: {
    position: 'absolute',
    top: 12,
    left: 12,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  imageLabelText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '600',
  },
  removeImageButton: {
    position: 'absolute',
    top: 12,
    right: 12,
    backgroundColor: 'rgba(255, 59, 48, 0.9)',
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  questionText: {
    color: '#aaa',
    fontSize: 14,
    marginBottom: 8,
  },
  parametersInput: {
    backgroundColor: '#2a2a2c',
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    color: '#ffffff',
    fontSize: 15,
    minHeight: 50,
    maxHeight: 100,
    borderWidth: 1,
    borderColor: '#3a3a3c',
    ...(Platform.OS === 'web' && {
      outlineStyle: 'none' as any,
      outlineWidth: 0,
    }),
  },
  replicateButton: {
    backgroundColor: '#31a8ff',
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  replicateButtonDisabled: {
    backgroundColor: '#444',
    opacity: 0.5,
  },
  replicateButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  cropContainer: {
    flex: 1,
    backgroundColor: '#000000',
  },
  cropHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#1a1a1a',
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  cropHeaderButton: {
    padding: 8,
    minWidth: 40,
  },
  cropHeaderTitle: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '600',
  },
  cropImageContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#000000',
  },
  cropImage: {
    backgroundColor: '#1a1a1a',
  },
  cropInfoContainer: {
    padding: 20,
    backgroundColor: '#1a1a1a',
    borderTopWidth: 1,
    borderTopColor: '#333',
  },
  cropInfoText: {
    color: '#888',
    fontSize: 14,
    textAlign: 'center',
  },
  cornerHandle: {
    position: 'absolute',
    width: 30,
    height: 30,
    backgroundColor: '#31a8ff',
    borderRadius: 15,
    borderWidth: 3,
    borderColor: '#ffffff',
    zIndex: 10,
  },
  edgeHandleVertical: {
    position: 'absolute',
    width: 20,
    backgroundColor: 'transparent',
    zIndex: 9,
  },
  edgeHandleHorizontal: {
    position: 'absolute',
    height: 20,
    backgroundColor: 'transparent',
    zIndex: 9,
  },
  dragIndicator: {
    width: 40,
    height: 40,
    backgroundColor: 'rgba(49, 168, 255, 0.3)',
    borderRadius: 20,
    borderWidth: 2,
    borderColor: '#31a8ff',
  },
  maskGridContainer: {
    padding: 20,
    maxHeight: '100%',
  },
  loadingContainer: {
    paddingVertical: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    color: '#888',
    fontSize: 14,
    marginTop: 12,
  },
  maskGridTitle: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 16,
  },
  maskGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  maskItem: {
    width: (SCREEN_WIDTH - 64) / 2,
    aspectRatio: 1,
    backgroundColor: '#2a2a2c',
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: '#3a3a3c',
    position: 'relative',
  },
  maskItemSelected: {
    borderColor: '#31a8ff',
    borderWidth: 3,
  },
  maskPreview: {
    width: '100%',
    height: '100%',
  },
  maskInfo: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    paddingVertical: 8,
    paddingHorizontal: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  maskIdText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '600',
  },
  maskPercentText: {
    color: '#31a8ff',
    fontSize: 11,
    fontWeight: '500',
  },
  maskSelectedBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: '#31a8ff',
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#ffffff',
  },
});