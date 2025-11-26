import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import * as DocumentPicker from 'expo-document-picker';
import React, { useState } from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View, Alert } from 'react-native';
import { useCameraFlow } from '../../contexts/CameraFlowContext';
import { useCanvas } from '../../contexts/CanvasContext';
import { useRouter } from 'expo-router';

export default function FilePicker() {
  const { setCameraImage } = useCameraFlow();
  const { setCanvasData } = useCanvas();
  const router = useRouter();

  async function openFilePicker() {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'image/*', // Only allow image files
        copyToCacheDirectory: true,
      });

      if (result.canceled) {
        // User cancelled the picker
        return;
      }

      if (result.assets && result.assets.length > 0) {
        const file = result.assets[0];
        const uri = file.uri;

        // Check if it's a valid image file
        const isImage = file.mimeType?.startsWith('image/') || 
                       uri.match(/\.(jpg|jpeg|png|gif|webp|bmp)$/i);

        if (!isImage) {
          Alert.alert('Invalid File', 'Please select an image file.');
          return;
        }

        // Get the image's width and height
        Image.getSize(
          uri,
          (width, height) => {
            setCanvasData(file.name || 'Image', `${width} x ${height}`, 'ai');
            setCameraImage(uri); // Store image URI for the editor
            router.push('/canvas-editor');
          },
          (error) => {
            console.error('Error getting image size:', error);
            // Fallback: use default dimensions
            setCanvasData(file.name || 'Image', '1920 x 1080', 'ai');
            setCameraImage(uri);
            router.push('/canvas-editor');
          }
        );
      }
    } catch (error) {
      console.error('Error picking file:', error);
      Alert.alert('Error', 'Failed to pick file. Please try again.');
    }
  }

  return (
    <TouchableOpacity style={styles.actionButton} onPress={openFilePicker}>
      <View style={styles.iconCircle}>
        <MaterialIcons name="insert-drive-file" size={28} color="#ffffff" />
      </View>
      <Text style={styles.actionText}>From{'\n'}files</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  actionButton: {
    alignItems: 'center',
    flex: 1,
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#2a2a2a',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  actionText: {
    color: '#ffffff',
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 16,
  },
});
