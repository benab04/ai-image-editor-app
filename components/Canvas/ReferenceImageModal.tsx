import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import React, { useEffect, useState } from 'react';
import {
  Dimensions,
  GestureResponderEvent,
  Image,
  Modal,
  PanResponder,
  PanResponderGestureState,
  PanResponderInstance,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import CatalogueSourceModal from '../HomePage/CatalogueSourceModal';
import AdobeStockModal from '../HomePage/AdobeStockModal';

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

interface ReferenceImageModalProps {
  visible: boolean;
  onClose: () => void;
  onImageSelected: (imageUri: string) => void;
  initialImageUri?: string | null;
}

export default function ReferenceImageModal({ visible, onClose, onImageSelected, initialImageUri }: ReferenceImageModalProps) {
  const [tempImageUri, setTempImageUri] = useState<string | null>(null);
  const [showCropView, setShowCropView] = useState(false);
  const [imageSize, setImageSize] = useState({ width: 0, height: 0 });
  const [displaySize, setDisplaySize] = useState({ width: 0, height: 0 });
  const [showSourceModal, setShowSourceModal] = useState(false);
  const [showAdobeStockModal, setShowAdobeStockModal] = useState(false);

  // Crop rectangle state
  const [crop, setCrop] = useState({
    left: 10,
    top: 10,
    right: 300,
    bottom: 300,
  });

  // When initialImageUri is provided, show crop view directly
  useEffect(() => {
    if (initialImageUri && visible) {
      const uri = initialImageUri;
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
          // Fallback: use image directly without crop
          onImageSelected(uri);
          handleClose();
        }
      );
    }
  }, [initialImageUri, visible]);

  const handleSelectImage = async () => {
    setShowSourceModal(true);
  };

  const handleSelectFromGallery = async () => {
    setShowSourceModal(false);
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      alert('Sorry, we need camera roll permissions to upload images!');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: false,
      quality: 1,
    });

    if (!result.canceled) {
      const uri = result.assets[0].uri;
      processSelectedImage(uri);
    }
  };

  const processSelectedImage = (uri: string) => {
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
        // Fallback: use image directly without crop
        onImageSelected(uri);
        handleClose();
      }
    );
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

        console.log('Cropping reference image:', cropRegion);

        // Crop the image
        const croppedImage = await manipulateAsync(
          tempImageUri,
          [{ crop: cropRegion }],
          { format: SaveFormat.PNG, compress: 1 }
        );

        onImageSelected(croppedImage.uri);
        handleClose();
      } catch (error) {
        console.error('Crop failed:', error);
        // Fall back to using the original image
        onImageSelected(tempImageUri);
        handleClose();
      }
    }
  };

  const handleCropCancel = () => {
    setShowCropView(false);
    setTempImageUri(null);
    handleClose();
  };

  const handleClose = () => {
    setTempImageUri(null);
    setShowCropView(false);
    setImageSize({ width: 0, height: 0 });
    setDisplaySize({ width: 0, height: 0 });
    onClose();
  };

  // Reset when modal closes
  useEffect(() => {
    if (!visible) {
      setTempImageUri(null);
      setShowCropView(false);
      setImageSize({ width: 0, height: 0 });
      setDisplaySize({ width: 0, height: 0 });
    }
  }, [visible]);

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

  return (
    <>
      <Modal
        visible={visible && !showCropView}
        animationType="slide"
        transparent={true}
        onRequestClose={handleClose}
      >
        <View style={styles.overlay}>
          <View style={styles.modalContainer}>
            {/* Header */}
            <View style={styles.header}>
              <Text style={styles.headerTitle}>Select Reference Image</Text>
              <TouchableOpacity onPress={handleClose} style={styles.closeButton}>
                <MaterialIcons name="close" size={24} color="#ffffff" />
              </TouchableOpacity>
            </View>

            {/* Content */}
            <View style={styles.content}>
              <TouchableOpacity
                style={styles.uploadArea}
                onPress={handleSelectImage}
                activeOpacity={0.7}
              >
                <MaterialIcons name="file-upload" size={48} color="#888" />
                <Text style={styles.uploadText}>Select Reference Image</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Crop View Modal */}
      <Modal
        visible={showCropView && tempImageUri !== null}
        animationType="fade"
        transparent={false}
        onRequestClose={handleCropCancel}
      >
        <View style={styles.cropContainer}>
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
        </View>
      </Modal>

      {/* Source Selection Modal (Gallery or Adobe Stock) */}
      <CatalogueSourceModal
        visible={showSourceModal}
        onClose={() => setShowSourceModal(false)}
        onSelectGallery={handleSelectFromGallery}
        onSelectAdobeStock={() => {
          setShowSourceModal(false);
          setShowAdobeStockModal(true);
        }}
      />

      {/* Adobe Stock Modal */}
      <AdobeStockModal
        visible={showAdobeStockModal}
        onClose={() => setShowAdobeStockModal(false)}
        onImageSelect={(imageUrl) => {
          processSelectedImage(imageUrl);
          setShowAdobeStockModal(false);
        }}
      />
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
    paddingBottom: 20,
    maxHeight: '70%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  closeButton: {
    padding: 4,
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
});

