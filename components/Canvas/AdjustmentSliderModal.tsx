import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  TouchableWithoutFeedback,
  ActivityIndicator,
} from 'react-native';
import Slider from '@react-native-community/slider';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

interface AdjustmentSliderModalProps {
  visible: boolean;
  onClose: () => void;
  adjustmentType: 'brightness' | 'contrast' | 'saturation' | 'sharpen' | 'blur' | null;
  onAdjust: (value: number) => void;
  loading?: boolean;
}

const adjustmentConfig = {
  brightness: {
    title: 'Brightness',
    icon: 'wb-sunny' as const,
    description: 'Adjust image brightness',
    min: 0,
    max: 1,
    default: 0.5,
  },
  contrast: {
    title: 'Contrast',
    icon: 'filter-b-and-w' as const,
    description: 'Adjust image contrast',
    min: 0,
    max: 1,
    default: 0.5,
  },
  saturation: {
    title: 'Saturation',
    icon: 'water-drop' as const,
    description: 'Adjust color saturation',
    min: 0,
    max: 1,
    default: 0.5,
  },
  sharpen: {
    title: 'Sharpen',
    icon: 'auto-fix-high' as const,
    description: 'Sharpen the image',
    min: 0,
    max: 1,
    default: 0,
  },
  blur: {
    title: 'Blur',
    icon: 'blur-on' as const,
    description: 'Apply blur effect',
    min: 0,
    max: 1,
    default: 0,
  },
};

export default function AdjustmentSliderModal({
  visible,
  onClose,
  adjustmentType,
  onAdjust,
  loading = false,
}: AdjustmentSliderModalProps) {
  const config = adjustmentType ? adjustmentConfig[adjustmentType] : null;
  const [sliderValue, setSliderValue] = useState(config?.default || 0.5);
  const debounceTimer = useRef<number | null>(null);

  // Reset slider when adjustment type changes
  useEffect(() => {
    if (config) {
      setSliderValue(config.default);
    }
  }, [adjustmentType]);

  if (!visible || !config || !adjustmentType) return null;

  // Handle slider change with debounce (1 second delay before API call)
  const handleSliderChange = (value: number) => {
    // Don't allow changes while loading
    if (loading) return;

    setSliderValue(value);

    // Clear existing timer
    if (debounceTimer.current !== null) {
      clearTimeout(debounceTimer.current as any);
    }

    // Set new timer to apply after 1 second of no changes
    debounceTimer.current = setTimeout(() => {
      console.log('⏱️ 1 second passed, calling API...');
      onAdjust(value);
    }, 1000) as any;
  };

  // Apply immediately when user stops sliding
  const handleSliderComplete = (value: number) => {
    if (loading) return;

    if (debounceTimer.current !== null) {
      clearTimeout(debounceTimer.current as any);
    }

    // Call API immediately on release
    console.log('✋ User stopped sliding, calling API...');
    onAdjust(value);
  };

  const percentage = Math.round(sliderValue * 100);

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={loading ? undefined : onClose}
    >
      <TouchableWithoutFeedback onPress={loading ? undefined : onClose}>
        <View style={styles.overlay}>
          <TouchableWithoutFeedback>
            <View style={styles.modalContainer}>
              {/* Header */}
              <View style={styles.header}>
                <View style={styles.titleContainer}>
                  <MaterialIcons name={config.icon} size={24} color="#31a8ff" />
                  <Text style={styles.title}>{config.title}</Text>
                </View>
                <TouchableOpacity
                  onPress={onClose}
                  style={styles.closeButton}
                  disabled={loading}
                >
                  <MaterialIcons name="close" size={24} color={loading ? "#666" : "#ffffff"} />
                </TouchableOpacity>
              </View>

              {/* Description */}
              <Text style={styles.description}>{config.description}</Text>

              {/* Strength Label and Percentage */}
              <View style={styles.strengthContainer}>
                <Text style={styles.strengthLabel}>Strength</Text>
                <Text style={styles.percentageValue}>{percentage}%</Text>
              </View>

              {/* Slider */}
              <View style={styles.sliderContainer}>
                <Text style={styles.sliderLabel}>0%</Text>
                <Slider
                  style={styles.slider}
                  minimumValue={config.min}
                  maximumValue={config.max}
                  value={sliderValue}
                  onValueChange={handleSliderChange}
                  onSlidingComplete={handleSliderComplete}
                  minimumTrackTintColor="#31a8ff"
                  maximumTrackTintColor="#4a4a4a"
                  thumbTintColor={loading ? "#666" : "#31a8ff"}
                  disabled={loading}
                />
                <Text style={styles.sliderLabel}>100%</Text>
              </View>

              {/* Loading indicator */}
              {loading && (
                <View style={styles.loadingContainer}>
                  <ActivityIndicator size="small" color="#31a8ff" />
                  <Text style={styles.loadingText}>Processing...</Text>
                </View>
              )}
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-start',
    alignItems: 'center',
    paddingTop: '135%',
  },
  modalContainer: {
    backgroundColor: '#1a1a1a',
    borderRadius: 16,
    padding: 24,
    width: '85%',
    maxWidth: 400,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  titleContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  closeButton: {
    padding: 4,
  },
  description: {
    fontSize: 14,
    color: '#999',
    marginBottom: 24,
  },
  strengthContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
    paddingHorizontal: 8,
  },
  strengthLabel: {
    fontSize: 14,
    color: '#ccc',
    fontWeight: '600',
  },
  percentageValue: {
    fontSize: 24,
    color: '#31a8ff',
    fontWeight: 'bold',
  },
  sliderContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 8,
  },
  sliderLabel: {
    fontSize: 12,
    color: '#999',
    width: 32,
    textAlign: 'center',
  },
  slider: {
    flex: 1,
    height: 40,
  },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 16,
  },
  loadingText: {
    fontSize: 14,
    color: '#31a8ff',
  },
});