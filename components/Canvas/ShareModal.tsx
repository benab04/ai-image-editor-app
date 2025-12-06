import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { openSettings } from 'expo-linking';
import * as MediaLibrary from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import React from 'react';
import { Alert, Modal, StyleSheet, Text, TouchableOpacity, TouchableWithoutFeedback, View } from 'react-native';

interface ShareModalProps {
  visible: boolean;
  onClose: () => void;
  imageUri: string | null;
}

export default function ShareModal({ visible, onClose, imageUri }: ShareModalProps) {
  async function handleDownload() {
    if (!imageUri) {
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

      let fileUri = imageUri;

      // If it's a base64 data URI, save to a temp file first
      if (imageUri.startsWith('data:')) {
        const base64Data = imageUri.split(',')[1];
        const filename = `Photos2030_${Date.now()}.png`;
        // Note: In a real implementation, you'd need to save the base64 to a file
        // For now, we'll use the URI directly if possible
      }

      // Save to gallery
      const asset = await MediaLibrary.createAssetAsync(fileUri);
      await MediaLibrary.createAlbumAsync('Photos2030', asset, false);

      onClose();
      Alert.alert('Success', 'Image saved to gallery!');
    } catch (error) {
      console.error('Error downloading:', error);
      Alert.alert('Error', 'Failed to save image to gallery.');
    }
  }

  async function handleShareToApps() {
    if (!imageUri) {
      Alert.alert('No Image', 'No image available to share.');
      return;
    }

    try {
      let fileUri = imageUri;

      // If it's a base64 data URI, save to a temp file first
      if (imageUri.startsWith('data:')) {
        const base64Data = imageUri.split(',')[1];
        const filename = `Photos2030_share_${Date.now()}.png`;
        // Note: In a real implementation, you'd need to save the base64 to a file
        // For now, we'll use the URI directly if possible
      }

      await Sharing.shareAsync(fileUri, {
        mimeType: 'image/png',
        dialogTitle: 'Share your image',
        UTI: 'public.png',
      });

      onClose();
    } catch (error) {
      console.error('Error sharing to apps:', error);
      Alert.alert('Error', 'Failed to share image.');
    }
  }

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={onClose}
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.modalOverlay}>
          <TouchableWithoutFeedback>
            <View style={styles.modalContainer}>
              <Text style={styles.modalTitle}>Share</Text>

              <TouchableOpacity
                style={styles.optionButton}
                onPress={handleDownload}
                activeOpacity={0.7}
                disabled={!imageUri}
              >
                <View style={styles.optionIconContainer}>
                  <MaterialIcons name="file-download" size={24} color={imageUri ? "#ffffff" : "#666"} />
                </View>
                <View style={styles.optionTextContainer}>
                  <Text style={[styles.optionTitle, !imageUri && styles.optionTitleDisabled]}>Download</Text>
                  <Text style={[styles.optionSubtitle, !imageUri && styles.optionSubtitleDisabled]}>Instantly save your image to gallery</Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.optionButton}
                onPress={handleShareToApps}
                activeOpacity={0.7}
                disabled={!imageUri}
              >
                <View style={styles.optionIconContainer}>
                  <MaterialIcons name="share" size={24} color={imageUri ? "#ffffff" : "#666"} />
                </View>
                <View style={styles.optionTextContainer}>
                  <Text style={[styles.optionTitle, !imageUri && styles.optionTitleDisabled]}>Share</Text>
                  <Text style={[styles.optionSubtitle, !imageUri && styles.optionSubtitleDisabled]}>Instantly share your image as a PNG file</Text>
                </View>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.closeButton}
                onPress={onClose}
              >
                <MaterialIcons name="close" size={24} color="#ffffff" />
              </TouchableOpacity>
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
}

const styles = StyleSheet.create({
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
  optionTitleDisabled: {
    color: '#666',
  },
  optionSubtitle: {
    fontSize: 13,
    color: '#b0b0b0',
    lineHeight: 18,
  },
  optionSubtitleDisabled: {
    color: '#444',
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

