import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import * as Clipboard from 'expo-clipboard';
import { openSettings } from 'expo-linking';
import * as MediaLibrary from 'expo-media-library';
import * as Sharing from 'expo-sharing';
import React from 'react';
import { Alert, Modal, Platform, StyleSheet, Text, TouchableOpacity, TouchableWithoutFeedback, View } from 'react-native';
import { saveImageLocally } from '../../utils/imageUtils';

interface ShareModalProps {
  visible: boolean;
  onClose: () => void;
  imageUri: string | null;
}

export default function ShareModal({ visible, onClose, imageUri }: ShareModalProps) {
  async function handleCopyImage() {
    if (!imageUri) {
      Alert.alert('No Image', 'No image available to copy.');
      return;
    }

    try {
      if (Platform.OS === 'web') {
        // For web, convert to blob and copy to clipboard
        const base64Data = imageUri.startsWith('data:') 
          ? imageUri.split(',')[1] 
          : imageUri;
        
        const byteCharacters = atob(base64Data);
        const byteNumbers = new Array(byteCharacters.length);
        for (let i = 0; i < byteCharacters.length; i++) {
          byteNumbers[i] = byteCharacters.charCodeAt(i);
        }
        const byteArray = new Uint8Array(byteNumbers);
        const blob = new Blob([byteArray], { type: 'image/png' });
        
        // Use Clipboard API for web
        if (navigator.clipboard && navigator.clipboard.write) {
          await navigator.clipboard.write([
            new ClipboardItem({ 'image/png': blob })
          ]);
          Alert.alert('Success', 'Image copied to clipboard!');
        } else {
          // Fallback: copy data URI as text
          await Clipboard.setStringAsync(imageUri);
          Alert.alert('Success', 'Image data copied to clipboard!');
        }
      } else {
        // For native, use expo-clipboard
        await Clipboard.setImageAsync(imageUri);
        Alert.alert('Success', 'Image copied to clipboard!');
      }
      onClose();
    } catch (error) {
      console.error('Error copying image:', error);
      Alert.alert('Error', 'Failed to copy image to clipboard.');
    }
  }

  async function handleDownload() {
    if (!imageUri) {
      Alert.alert('No Image', 'No image available to download.');
      return;
    }

    try {
      if (Platform.OS === 'web') {
        // Web download: create a download link
        const base64Data = imageUri.startsWith('data:') 
          ? imageUri.split(',')[1] 
          : imageUri;
        
        // Convert base64 to blob
        const byteCharacters = atob(base64Data);
        const byteNumbers = new Array(byteCharacters.length);
        for (let i = 0; i < byteCharacters.length; i++) {
          byteNumbers[i] = byteCharacters.charCodeAt(i);
        }
        const byteArray = new Uint8Array(byteNumbers);
        const blob = new Blob([byteArray], { type: 'image/png' });
        
        // Create download link
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `Photos2030_${Date.now()}.png`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        
        onClose();
        Alert.alert('Success', 'Image download started!');
      } else {
        // Native download
        // Request permission - only for photos, not audio (Android 13+ granular permissions)
        const { status } = await MediaLibrary.requestPermissionsAsync(true);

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

        // If it's a base64 data URI, save it to a local file first
        if (imageUri.startsWith('data:')) {
          const localUri = await saveImageLocally(imageUri, `Photos2030_${Date.now()}`);
          if (!localUri) {
            throw new Error('Failed to save image to local file');
          }
          fileUri = localUri;
        }

        // Save to gallery
        const asset = await MediaLibrary.createAssetAsync(fileUri);
        await MediaLibrary.createAlbumAsync('Photos2030', asset, false);

        onClose();
        Alert.alert('Success', 'Image saved to gallery!');
      }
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
      if (Platform.OS === 'web') {
        // Web sharing: use Web Share API
        if (!navigator.share) {
          // Web Share API not available, show alert
          Alert.alert(
            'Sharing Not Available',
            'Your browser does not support the Web Share API. Please use Copy or Download instead.',
            [{ text: 'OK' }]
          );
          return;
        }

        try {
          // Convert base64 to blob
          const base64Data = imageUri.startsWith('data:') 
            ? imageUri.split(',')[1] 
            : imageUri;
          
          const byteCharacters = atob(base64Data);
          const byteNumbers = new Array(byteCharacters.length);
          for (let i = 0; i < byteCharacters.length; i++) {
            byteNumbers[i] = byteCharacters.charCodeAt(i);
          }
          const byteArray = new Uint8Array(byteNumbers);
          const blob = new Blob([byteArray], { type: 'image/png' });
          
          const file = new File([blob], `Photos2030_${Date.now()}.png`, { type: 'image/png' });
          
          // Try to share with file
          if (navigator.canShare && navigator.canShare({ files: [file] })) {
            await navigator.share({
              title: 'Share Image',
              text: 'Check out this image!',
              files: [file],
            });
            onClose();
            return;
          }
        } catch {
          console.log('File sharing not supported, trying URL sharing...');
        }

        // Fallback: try sharing with URL (data URI as blob URL)
        try {
          const base64Data = imageUri.startsWith('data:') 
            ? imageUri.split(',')[1] 
            : imageUri;
          
          const byteCharacters = atob(base64Data);
          const byteNumbers = new Array(byteCharacters.length);
          for (let i = 0; i < byteCharacters.length; i++) {
            byteNumbers[i] = byteCharacters.charCodeAt(i);
          }
          const byteArray = new Uint8Array(byteNumbers);
          const blob = new Blob([byteArray], { type: 'image/png' });
          const blobUrl = URL.createObjectURL(blob);
          
          await navigator.share({
            title: 'Share Image',
            text: 'Check out this image!',
            url: blobUrl,
          });
          
          URL.revokeObjectURL(blobUrl);
          onClose();
        } catch (error: any) {
          // If URL sharing also fails, show error
          if (error.name !== 'AbortError' && error.message !== 'Share canceled') {
            console.log('URL sharing failed');
            Alert.alert(
              'Sharing Failed',
              'Unable to share the image. Please use Copy or Download instead.',
              [{ text: 'OK' }]
            );
          } else {
            // User cancelled
            onClose();
          }
        }
      } else {
        // Native sharing
        const isAvailable = await Sharing.isAvailableAsync();
        if (!isAvailable) {
          Alert.alert('Error', 'Sharing is not available on this device');
          return;
        }

        let fileUri = imageUri;

        // If it's a base64 data URI, we'll try to use it directly
        // For native, expo-sharing should handle data URIs
        if (imageUri.startsWith('data:')) {
          fileUri = imageUri;
        }

        await Sharing.shareAsync(fileUri, {
          mimeType: 'image/png',
          dialogTitle: 'Share your image',
          UTI: 'public.png',
        });

        onClose();
      }
    } catch (error: any) {
      console.error('Error sharing to apps:', error);
      // Don't show alert if user cancelled
      if (error.name !== 'AbortError' && error.message !== 'Share canceled') {
        Alert.alert('Error', 'Failed to share image.');
      } else {
        // User cancelled, just close the modal
        onClose();
      }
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
                onPress={handleCopyImage}
                activeOpacity={0.7}
                disabled={!imageUri}
              >
                <View style={styles.optionIconContainer}>
                  <MaterialIcons name="content-copy" size={24} color={imageUri ? "#ffffff" : "#666"} />
                </View>
                <View style={styles.optionTextContainer}>
                  <Text style={[styles.optionTitle, !imageUri && styles.optionTitleDisabled]}>Copy Image</Text>
                  <Text style={[styles.optionSubtitle, !imageUri && styles.optionSubtitleDisabled]}>Copy image to clipboard</Text>
                </View>
              </TouchableOpacity>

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

