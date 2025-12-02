import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { BlurView } from 'expo-blur';
import * as DocumentPicker from 'expo-document-picker';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Image, StyleSheet, TouchableOpacity, View } from 'react-native';
import { useCameraFlow } from '../../contexts/CameraFlowContext';
import { useCanvas } from '../../contexts/CanvasContext';
import PermissionModal from '../PermissionModal';
import AdobeStockModal from './AdobeStockModal';
import CameraModal from './CameraModal';
import CanvasSizeModal from './CanvasSizeModal';
import CreateOptionsModal from './CreateOptionsModal';

export default function FloatingPlusButton() {
  const [showCamera, setShowCamera] = useState(false);
  const { setCameraImage } = useCameraFlow();
  const { setCanvasData } = useCanvas();
  const [showOptionsModal, setShowOptionsModal] = useState(false);
  const [showCanvasSizeModal, setShowCanvasSizeModal] = useState(false);
  const [canvasModalMode, setCanvasModalMode] = useState<'manual' | 'ai'>('manual');
  const [showPermissionModal, setShowPermissionModal] = useState(false);
  const [showAdobeStockModal, setShowAdobeStockModal] = useState(false);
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
        setCanvasData('Image', `${width} x ${height}`, 'ai');
        setCameraImage(uri); // Store image URI for the editor
        router.push('/canvas-editor');
      });
    }
  }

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

  const handleOptionSelect = (option: string) => {
    if (option === 'canvas') {
      // New blank canvas → Manual mode
      setCanvasModalMode('manual');
      setShowCanvasSizeModal(true);
    } else if (option === 'generate') {
      // Generate image → AI mode
      setCanvasModalMode('ai');
      setShowCanvasSizeModal(true);
    } else if (option === 'photos') {
      // Handle photos option - Use same logic as PhotoPicker component
      checkPermissionAndOpen();
    } else if (option === 'camera') {
      // Handle camera option - AI mode
      setShowCamera(true);
      setCanvasModalMode('ai');
    } else if (option === 'files') {
      // Handle files option - Open file picker
      openFilePicker();
    } else if (option === 'stock') {
      // Handle Adobe Stock option
      setShowAdobeStockModal(true);
    }
  };

  return (
    <>
      <TouchableOpacity
        style={styles.floatingButton}
        onPress={() => setShowOptionsModal(true)}
        activeOpacity={0.9}
      >
        <BlurView intensity={60} tint="dark" style={styles.blurView} />
        <View style={styles.iconCircle}>
          <MaterialIcons name="add" size={32} color="#ffffff" />
        </View>
      </TouchableOpacity>

      <CreateOptionsModal
        visible={showOptionsModal}
        onClose={() => setShowOptionsModal(false)}
        onSelectOption={handleOptionSelect}
      />

      <CanvasSizeModal
        visible={showCanvasSizeModal}
        onClose={() => setShowCanvasSizeModal(false)}
        mode={canvasModalMode}
      />

      <CameraModal
        visible={showCamera}
        onClose={() => setShowCamera(false)}
        onSelect={(uri) => {
          setCameraImage(uri);
          setShowCamera(false);
          // Redirect to AI editor
          router.push('/canvas-editor');
        }}
      />

      <PermissionModal
        visible={showPermissionModal}
        onAllow={handleAllow}
        onDeny={handleDeny}
        title="Photos2030 needs permissions for accessing camera. You've already granted permission to another Expo experience. Allow Photos2030 to also use it?"
        message=""
      />

      <AdobeStockModal
        visible={showAdobeStockModal}
        onClose={() => setShowAdobeStockModal(false)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  floatingButton: {
    position: 'absolute',
    bottom: 30,
    right: 30,
    width: 78,
    height: 78,
    borderRadius: 39,
    backgroundColor: 'transparent',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 8,
  },
  iconCircle: {
    width: 76,
    height: 76,
    borderRadius: 36,
    justifyContent: 'center',
    alignItems: 'center',

    // Glassy ring
    borderWidth: 1.5,
    borderColor: 'rgba(255,255,255,0.75)',

    // Glassy translucent center
    backgroundColor: 'rgba(0,0,0,0.35)',

    // Subtle glow
    shadowColor: '#000',
    shadowOpacity: 0.7,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 12,
  },
});
