import Ionicons from '@expo/vector-icons/Ionicons';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useCameraFlow } from '../../contexts/CameraFlowContext';
import { useCanvas } from '../../contexts/CanvasContext';
import { useFetchOriginalCoordinates } from '../../contexts/FetchOriginalCoordinatesContext';
import PermissionModal from '../PermissionModal';

export default function PhotoPicker() {
  const [showPermissionModal, setShowPermissionModal] = useState(false);
  const { setCameraImage } = useCameraFlow();
  const { setCanvasData } = useCanvas();
  const { setOriginalDimensions } = useFetchOriginalCoordinates();
  const router = useRouter();

  async function checkPermissionAndOpen() {
    const { status } = await ImagePicker.getMediaLibraryPermissionsAsync();
    if (status === 'granted') {
      openImagePicker();
    } else if (status === 'undetermined') {
      setShowPermissionModal(true);
    } else {
      setShowPermissionModal(true);
    }
  }

  async function handleAllow() {
    setShowPermissionModal(false);
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status === 'granted') {
      openImagePicker();
    }
  }

  function handleDeny() {
    setShowPermissionModal(false);
  }

  async function openImagePicker() {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsEditing: false,
      quality: 1,
    });

    if (!result.canceled) {
      const uri = result.assets[0].uri;
      // Get the image's width and height
      Image.getSize(uri, (width, height) => {
        console.log('📸 PhotoPicker - Actual image dimensions:', width, 'x', height);

        // Set original image dimensions in the coordinate context
        setOriginalDimensions(width, height);
        setCanvasData('Image', `${width} x ${height}`, 'ai'); // mode could also be 'manual' if desired
        setCameraImage(uri); // Store image URI for the editor
        router.push('/canvas-editor');
      });
    }
  }

  return (
    <>
      <TouchableOpacity
        style={styles.actionButton}
        onPress={checkPermissionAndOpen}
      >
        <View style={styles.iconCircle}>
          <Ionicons name="image-outline" size={28} color="#ffffff" />
        </View>
        <Text style={styles.actionText}>From your{'\n'}photos</Text>
      </TouchableOpacity>
      <PermissionModal
        visible={showPermissionModal}
        onAllow={handleAllow}
        onDeny={handleDeny}
        title="Photos2030 needs permissions for accessing camera. You've already granted permission to another Expo experience. Allow Photos2030 to also use it?"
        message=""
      />
    </>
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
