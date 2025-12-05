import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import Slider from '@react-native-community/slider';
import axios from 'axios';
import React, { useState } from 'react';
import {
  Dimensions,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';

const { width: screenWidth } = Dimensions.get('window');

interface ControlAIModalProps {
  visible: boolean;
  onClose: () => void;
  targetImage: string | null;
}

interface SliderControl {
  id: string;
  label: string;
  description: string;
  value: number;
  min: number;
  max: number;
}

export default function ControlAIModal({ visible, onClose, targetImage }: ControlAIModalProps) {
  // Hardcoded controls - will be fetched from API
  const [controls] = useState<SliderControl[]>([
    { id: 'smile', label: 'Smile', description: 'Facial expression intensity', value: 50, min: 0, max: 100 },
    { id: 'vintage', label: 'Vintage', description: 'Overall film-grain + tone', value: 30, min: 0, max: 100 },
    { id: 'blur', label: 'Background Blur', description: 'Depth separation', value: 40, min: 0, max: 100 },
  ]);

  const [masterStrength, setMasterStrength] = useState(60);
  const [sliderValues, setSliderValues] = useState<{ [key: string]: number }>({
    smile: 50,
    vintage: 30,
    blur: 40,
  });

  // Function to fetch control settings from API
  const fetchControlSettings = async () => {
    try {
      // TODO: Replace with actual API endpoint
      const response = await axios.get('https://api.example.com/control-ai/settings', {
        params: {
          imageId: targetImage,
        },
        timeout: 180000, // 3 minutes timeout
      });
      
      console.log('📊 Control settings fetched:', response.data);
      // Update state with fetched data
      // setControlGroups(response.data.controlGroups);
      // setMasterStrength(response.data.masterStrength);
    } catch (error) {
      console.error('❌ Error fetching control settings:', error);
    }
  };

  const handleSliderChange = (sliderId: string, value: number) => {
    setSliderValues(prev => ({
      ...prev,
      [sliderId]: value
    }));
  };

  const handleReset = () => {
    setMasterStrength(60);
    setSliderValues({
      smile: 50,
      vintage: 30,
      blur: 40,
    });
  };

  const handleApply = () => {
    console.log('✅ Applying AI controls:', {
      masterStrength,
      controls: sliderValues
    });
    // TODO: Send to API and apply changes
    onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent={true}
      onRequestClose={onClose}
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.overlay}>
          <TouchableWithoutFeedback>
            <View style={styles.modalContainer}>
              {/* Header */}
              <View style={styles.header}>
                <Text style={styles.headerTitle}>Control AI</Text>
                <View style={styles.headerActions}>
                  <TouchableOpacity onPress={handleReset} style={styles.headerButton}>
                    <MaterialIcons name="refresh" size={20} color="#ffffff" />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={handleApply} style={styles.headerButton}>
                    <MaterialIcons name="check" size={20} color="#31a8ff" />
                  </TouchableOpacity>
                  <TouchableOpacity onPress={onClose} style={styles.headerButton}>
                    <MaterialIcons name="menu" size={20} color="#ffffff" />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Master Strength Control */}
              <View style={styles.masterControl}>
                <View style={styles.controlHeader}>
                  <Text style={styles.controlLabel}>Master Strength</Text>
                  <Text style={styles.controlValue}>{Math.round(masterStrength)}</Text>
                </View>
                <Slider
                  style={styles.slider}
                  minimumValue={0}
                  maximumValue={100}
                  value={masterStrength}
                  onValueChange={setMasterStrength}
                  minimumTrackTintColor="#ffffff"
                  maximumTrackTintColor="#ffffff"
                  thumbTintColor="#31a8ff"
                />
              </View>

              {/* Horizontal Scrolling Sliders */}
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.controlsContainer}
                contentContainerStyle={styles.controlsScrollContent}
                nestedScrollEnabled={true}
              >
                {controls.map((control) => (
                  <View key={control.id} style={styles.controlItem}>
                    <View style={styles.controlItemHeader}>
                      <Text style={styles.controlItemLabel}>{control.label}</Text>
                    </View>
                    <Slider
                      style={styles.controlSlider}
                      minimumValue={control.min}
                      maximumValue={control.max}
                      value={sliderValues[control.id] || control.value}
                      onValueChange={(value) => handleSliderChange(control.id, value)}
                      minimumTrackTintColor="#ffffff"
                      maximumTrackTintColor="#ffffff"
                      thumbTintColor="#31a8ff"
                    />
                    <Text style={styles.controlDescription}>{control.description}</Text>
                  </View>
                ))}
              </ScrollView>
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
    backgroundColor: 'rgba(0, 0, 0, 0.70)',
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 80,
  },
  modalContainer: {
    backgroundColor: '#1e1e1e',
    borderRadius: 16,
    width: '100%',
    maxWidth: 500,
    maxHeight: '65%',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#2a2a2a',
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#ffffff',
  },
  headerActions: {
    flexDirection: 'row',
    gap: 16,
  },
  headerButton: {
    padding: 4,
  },
  masterControl: {
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#2a2a2a',
  },
  controlHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  controlLabel: {
    fontSize: 14,
    color: '#ffffff',
    fontWeight: '500',
  },
  controlValue: {
    fontSize: 14,
    color: '#31a8ff',
    fontWeight: '600',
  },
  slider: {
    width: '100%',
    height: 40,
  },
  controlsContainer: {
    paddingVertical: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#2a2a2a',
  },
  controlsScrollContent: {
    paddingHorizontal: 20,
    gap: 16,
  },
  controlItem: {
    width: (screenWidth - 80) / 2.5, // Show ~2.5 items to indicate more content
    marginRight: 0,
  },
  controlItemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  controlItemLabel: {
    fontSize: 14,
    color: '#ffffff',
    fontWeight: '500',
  },
  controlSlider: {
    width: '100%',
    height: 40,
  },
  controlDescription: {
    fontSize: 11,
    color: '#666',
    marginTop: 6,
    lineHeight: 14,
  },
});

