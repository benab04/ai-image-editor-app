import React, { useState } from 'react';
import { StyleSheet, TouchableOpacity, View, Animated } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import CreateOptionsModal from './CreateOptionsModal';
import CanvasSizeModal from './CanvasSizeModal';
import { useRouter } from 'expo-router';
import CameraModal from './CameraModal';
import { useCameraFlow } from '../../contexts/CameraFlowContext';

export default function FloatingPlusButton() {
  const [showCamera, setShowCamera] = useState(false);
  const { setCameraImage } = useCameraFlow();
  const [showOptionsModal, setShowOptionsModal] = useState(false);
  const [showCanvasSizeModal, setShowCanvasSizeModal] = useState(false);
  const [canvasModalMode, setCanvasModalMode] = useState<'manual' | 'ai'>('manual');
  const router = useRouter();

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
      // Handle photos option - AI mode
      setCanvasModalMode('ai');
      // You can add photo picker logic here
    } else if (option === 'camera') {
      // Handle camera option - AI mode
      setShowCamera(true);
      setCanvasModalMode('ai');
    } else if (option === 'files') {
      // Handle files option - AI mode
      setCanvasModalMode('ai');
      // You can add file picker logic here
    }
  };

  return (
    <>
      <TouchableOpacity
        style={styles.floatingButton}
        onPress={() => setShowOptionsModal(true)}
        activeOpacity={0.8}
      >
        <MaterialIcons name="add" size={32} color="#ffffff" />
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

    </>
  );
}

const styles = StyleSheet.create({
  floatingButton: {
    position: 'absolute',
    bottom: 30,
    right: 30,
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#1a73e8',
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
});
