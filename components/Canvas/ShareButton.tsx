import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { cacheDirectory, deleteAsync, EncodingType, writeAsStringAsync } from 'expo-file-system/legacy';
import { openSettings } from 'expo-linking';
import * as MediaLibrary from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import React, { useState } from 'react';
import { Alert, Modal, StyleSheet, Text, TouchableOpacity, TouchableWithoutFeedback, View } from 'react-native';
import { useEditor } from '../../contexts/EditorContext';

interface ShareButtonProps {
  canvasRef?: React.RefObject<any>; // Make it optional since we're using context
  isDarkMode?: boolean;
}

export default function ShareButton({ canvasRef, isDarkMode = false }: ShareButtonProps) {
  const [showShareModal, setShowShareModal] = useState(false);
  const { canvasImage } = useEditor(); // Get current image from context

  async function handleSharePress() {
    try {
      // Check if we have an image
      if (!canvasImage) {
        Alert.alert('No Image', 'Please generate or upload an image first.');
        return;
      }

      // Check if sharing is available
      const isAvailable = await Sharing.isAvailableAsync();

      if (!isAvailable) {
        Alert.alert('Error', 'Sharing is not available on this device');
        return;
      }

      // Open share modal directly with the current image
      setShowShareModal(true);

    } catch (error) {
      console.error('Error preparing share:', error);
      Alert.alert('Error', 'Failed to prepare image for sharing. Please try again.');
    }
  }

  async function handleDownload() {
    if (!canvasImage) {
      Alert.alert('No Image', 'No image available to download.');
      return;
    }

    try {
      // Request permission - only for photos, not audio (Android 13+ granular permissions)
      const { status, canAskAgain } = await MediaLibrary.requestPermissionsAsync(true);

      if (status !== 'granted') {
        // Show alert with option to open settings
        Alert.alert(
          'Permission Required',
          'We need permission to save images to your gallery. Would you like to open settings to grant permission?',
          [
            {
              text: 'Cancel',
              style: 'cancel'
            },
            {
              text: 'Open Settings',
              onPress: () => openSettings()
            }
          ]
        );
        return;
      }

      let fileUri = canvasImage;

      // If it's a base64 data URI, save to a temp file first
      if (canvasImage.startsWith('data:')) {
        const base64Data = canvasImage.split(',')[1];
        const filename = `Photos2030_${Date.now()}.png`;
        fileUri = `${cacheDirectory}${filename}`;
        await writeAsStringAsync(fileUri, base64Data, {
          encoding: EncodingType.Base64,
        });
      }

      // Save to gallery
      const asset = await MediaLibrary.createAssetAsync(fileUri);
      await MediaLibrary.createAlbumAsync('Photos2030', asset, false);

      // Clean up temp file if we created one
      if (canvasImage.startsWith('data:')) {
        await deleteAsync(fileUri, { idempotent: true });
      }

      setShowShareModal(false);
      Alert.alert('Success', 'Image saved to gallery!');
    } catch (error) {
      console.error('Error downloading:', error);
      Alert.alert('Error', 'Failed to save image to gallery.');
    }
  }

  async function handleShareToApps() {
    if (!canvasImage) {
      Alert.alert('No Image', 'No image available to share.');
      return;
    }

    try {
      let fileUri = canvasImage;

      // If it's a base64 data URI, save to a temp file first
      if (canvasImage.startsWith('data:')) {
        const base64Data = canvasImage.split(',')[1];
        const filename = `Photos2030_share_${Date.now()}.png`;
        fileUri = `${cacheDirectory}${filename}`;
        await writeAsStringAsync(fileUri, base64Data, {
          encoding: EncodingType.Base64,
        });
      }

      await Sharing.shareAsync(fileUri, {
        mimeType: 'image/png',
        dialogTitle: 'Share your image',
        UTI: 'public.png',
      });

      // Clean up temp file if we created one
      if (canvasImage.startsWith('data:')) {
        await deleteAsync(fileUri, { idempotent: true });
      }

      setShowShareModal(false);
    } catch (error) {
      console.error('Error sharing to apps:', error);
      Alert.alert('Error', 'Failed to share image.');
    }
  }

  return (
    <>
      <TouchableOpacity
        style={styles.iconButton}
        onPress={handleSharePress}
        disabled={!canvasImage} // Disable if no image
      >
        <MaterialIcons
          name="share"
          size={24}
          color={canvasImage ? (isDarkMode ? '#ffffff' : '#000000') : '#666'}
        />
      </TouchableOpacity>

      <Modal
        visible={showShareModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowShareModal(false)}
      >
        <TouchableWithoutFeedback onPress={() => setShowShareModal(false)}>
          <View style={styles.modalOverlay}>
            <TouchableWithoutFeedback>
              <View style={styles.modalContainer}>
                <Text style={styles.modalTitle}>Share</Text>

                <TouchableOpacity
                  style={styles.optionButton}
                  onPress={handleDownload}
                  activeOpacity={0.7}
                >
                  <View style={styles.optionIconContainer}>
                    <MaterialIcons name="file-download" size={24} color="#ffffff" />
                  </View>
                  <View style={styles.optionTextContainer}>
                    <Text style={styles.optionTitle}>Download</Text>
                    <Text style={styles.optionSubtitle}>Instantly save your image to gallery</Text>
                  </View>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.optionButton}
                  onPress={handleShareToApps}
                  activeOpacity={0.7}
                >
                  <View style={styles.optionIconContainer}>
                    <MaterialIcons name="share" size={24} color="#ffffff" />
                  </View>
                  <View style={styles.optionTextContainer}>
                    <Text style={styles.optionTitle}>Share</Text>
                    <Text style={styles.optionSubtitle}>Instantly share your image as a PNG file</Text>
                  </View>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.closeButton}
                  onPress={() => setShowShareModal(false)}
                >
                  <MaterialIcons name="close" size={24} color="#ffffff" />
                </TouchableOpacity>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  iconButton: {
    padding: 8,
    borderRadius: 8,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContainer: {
    backgroundColor: '#2a2a2a',
    borderRadius: 16,
    padding: 24,
    width: '85%',
    maxWidth: 400,
    position: 'relative',
  },
  modalTitle: {
    fontSize: 22,
    fontWeight: '600',
    color: '#ffffff',
    marginBottom: 20,
    textAlign: 'center',
  },
  optionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#3a3a3a',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
  },
  optionIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#4a4a4a',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  optionTextContainer: {
    flex: 1,
  },
  optionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ffffff',
    marginBottom: 4,
  },
  optionSubtitle: {
    fontSize: 13,
    color: '#b0b0b0',
    lineHeight: 18,
  },
  closeButton: {
    position: 'absolute',
    top: 16,
    right: 16,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#3a3a3a',
    justifyContent: 'center',
    alignItems: 'center',
  },
});
