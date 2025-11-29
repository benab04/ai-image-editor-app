import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import Slider from '@react-native-community/slider';
import React, { useCallback, useEffect, useState } from 'react';
import {
  Dimensions,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const PANEL_HEIGHT = 169;

export interface ColorAdjustments {
  brightness: number;
  contrast: number;
  saturation: number;
  hue: number;
  temperature: number;
  exposure: number;
  vibrance: number;
  highlights: number;
  shadows: number;
}

interface ColorAdjustmentPanelProps {
  visible: boolean;
  onClose: () => void;
  onApply: (adjustments: ColorAdjustments) => void;
  imageUri: string | null;
  onPreview?: (adjustments: ColorAdjustments) => void;
}

export const defaultAdjustments: ColorAdjustments = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  hue: 0,
  temperature: 0,
  exposure: 0,
  vibrance: 0,
  highlights: 0,
  shadows: 0,
};

const adjustmentConfigs = [
  { key: 'exposure', label: 'Exposure', icon: 'exposure', min: -100, max: 100, color: '#FFD93D' },
  { key: 'brightness', label: 'Bright', icon: 'wb-sunny', min: -100, max: 100, color: '#FF9F1C' },
  { key: 'contrast', label: 'Contrast', icon: 'tonality', min: -100, max: 100, color: '#6BCB77' },
  { key: 'saturation', label: 'Saturate', icon: 'water-drop', min: -100, max: 100, color: '#4D96FF' },
  { key: 'hue', label: 'Hue', icon: 'palette', min: -180, max: 180, color: '#9B59B6' },
  { key: 'temperature', label: 'Temp', icon: 'thermostat', min: -100, max: 100, color: '#E74C3C' },
  { key: 'vibrance', label: 'Vibrance', icon: 'auto-awesome', min: -100, max: 100, color: '#FF6B9D' },
  { key: 'highlights', label: 'Highlights', icon: 'brightness-7', min: -100, max: 100, color: '#F8F9FA' },
  { key: 'shadows', label: 'Shadows', icon: 'brightness-3', min: -100, max: 100, color: '#6C757D' },
];

export default function ColorAdjustmentPanel({
  visible,
  onClose,
  onApply,
  imageUri,
  onPreview,
}: ColorAdjustmentPanelProps) {
  const [adjustments, setAdjustments] = useState<ColorAdjustments>({ ...defaultAdjustments });
  const [selectedAdjustment, setSelectedAdjustment] = useState<string>('exposure');

  const translateY = useSharedValue(PANEL_HEIGHT);

  useEffect(() => {
    if (visible) {
      translateY.value = withSpring(0, { damping: 20, stiffness: 90 });
    } else {
      translateY.value = withTiming(PANEL_HEIGHT, { duration: 200 });
    }
  }, [visible]);

  useEffect(() => {
    if (visible) {
      setAdjustments({ ...defaultAdjustments });
      setSelectedAdjustment('exposure');
    }
  }, [visible]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: translateY.value }],
  }));

  const handleSliderChange = useCallback((key: string, value: number) => {
    const newAdjustments = { ...adjustments, [key]: Math.round(value) };
    setAdjustments(newAdjustments);

    if (onPreview) {
      onPreview(newAdjustments);
    }
  }, [adjustments, onPreview]);

  const handleReset = () => {
    setAdjustments({ ...defaultAdjustments });
    if (onPreview) {
      onPreview({ ...defaultAdjustments });
    }
  };

  const handleApply = () => {
    onApply(adjustments);
  };

  const handleCancel = () => {
    if (onPreview) {
      onPreview({ ...defaultAdjustments });
    }
    onClose();
  };

  const selectedConfig = adjustmentConfigs.find(c => c.key === selectedAdjustment);
  const selectedValue = adjustments[selectedAdjustment as keyof ColorAdjustments];
  const hasAnyChanges = Object.values(adjustments).some(v => v !== 0);

  if (!visible) return null;

  return (
    <>
      {/* Transparent overlay backdrop */}
      <TouchableWithoutFeedback onPress={handleCancel}>
        <View style={styles.overlay} />
      </TouchableWithoutFeedback>

      {/* Panel content */}
      <Animated.View style={[styles.container, animatedStyle]}>
        {/* Header with slider */}
        <View style={styles.sliderSection}>
          <View style={styles.sliderHeader}>
            <Text style={[styles.selectedLabel, { color: selectedConfig?.color || '#fff' }]}>
              {selectedConfig?.label}
            </Text>
            <Text style={[
              styles.valueText,
              selectedValue !== 0 && { color: selectedConfig?.color }
            ]}>
              {selectedValue > 0 ? '+' : ''}{selectedValue}
            </Text>
          </View>

          <View style={styles.sliderRow}>
            <TouchableOpacity
              onPress={handleCancel}
              style={styles.actionButton}
            >
              <MaterialIcons name="close" size={22} color="#ff6b6b" />
            </TouchableOpacity>

            <View style={styles.sliderWrapper}>
              <View style={styles.sliderTrack}>
                <View
                  style={[
                    styles.sliderFill,
                    {
                      backgroundColor: selectedConfig?.color || '#4D96FF',
                      left: selectedValue >= 0
                        ? '50%'
                        : `${50 + (selectedValue / (selectedConfig?.max || 100)) * 50}%`,
                      width: `${Math.abs(selectedValue) / (selectedConfig?.max || 100) * 50}%`,
                    }
                  ]}
                />
                <View style={styles.centerLine} />
              </View>
              <Slider
                style={styles.slider}
                minimumValue={selectedConfig?.min || -100}
                maximumValue={selectedConfig?.max || 100}
                value={selectedValue}
                onValueChange={(v) => handleSliderChange(selectedAdjustment, v)}
                minimumTrackTintColor="transparent"
                maximumTrackTintColor="transparent"
                thumbTintColor={selectedConfig?.color || '#4D96FF'}
              />
            </View>

            <View style={styles.actionButtons}>
              {hasAnyChanges && (
                <TouchableOpacity
                  onPress={handleReset}
                  style={styles.actionButton}
                >
                  <MaterialIcons name="refresh" size={22} color="#888" />
                </TouchableOpacity>
              )}
              <TouchableOpacity
                onPress={handleApply}
                style={[styles.actionButton, styles.applyButton]}
              >
                <MaterialIcons name="check" size={22} color="#1a1a1a" />
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Horizontal adjustment buttons */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.buttonsContainer}
        >
          {adjustmentConfigs.map((config) => {
            const value = adjustments[config.key as keyof ColorAdjustments];
            const isSelected = selectedAdjustment === config.key;
            const isModified = value !== 0;

            return (
              <TouchableOpacity
                key={config.key}
                style={[
                  styles.adjustmentButton,
                  isSelected && styles.adjustmentButtonSelected,
                  isModified && !isSelected && styles.adjustmentButtonModified,
                ]}
                onPress={() => setSelectedAdjustment(config.key)}
              >
                <View style={[
                  styles.iconWrapper,
                  isSelected && { backgroundColor: `${config.color}30` },
                  isModified && !isSelected && { backgroundColor: `${config.color}15` },
                ]}>
                  <MaterialIcons
                    name={config.icon as any}
                    size={18}
                    color={isSelected ? config.color : isModified ? config.color : '#888'}
                  />
                  {isModified && (
                    <View style={[styles.modifiedDot, { backgroundColor: config.color }]} />
                  )}
                </View>
                <Text style={[
                  styles.buttonLabel,
                  isSelected && { color: '#fff', fontWeight: '600' },
                  isModified && !isSelected && { color: config.color },
                ]}>
                  {config.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'transparent',
    zIndex: 999,
  },
  container: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: PANEL_HEIGHT,
    backgroundColor: '#1a1a1a',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 8,
    paddingBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 16,
    zIndex: 1000,
  },
  sliderSection: {
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  sliderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  selectedLabel: {
    fontSize: 14,
    fontWeight: '700',
    color: '#fff',
  },
  valueText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#666',
  },
  sliderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  actionButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#2a2a2a',
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionButtons: {
    flexDirection: 'row',
    gap: 6,
  },
  applyButton: {
    backgroundColor: '#4ecdc4',
  },
  sliderWrapper: {
    flex: 1,
    height: 36,
    justifyContent: 'center',
    position: 'relative',
  },
  sliderTrack: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 4,
    backgroundColor: '#333',
    borderRadius: 2,
    overflow: 'hidden',
  },
  sliderFill: {
    position: 'absolute',
    top: 0,
    height: '100%',
    borderRadius: 2,
  },
  centerLine: {
    position: 'absolute',
    left: '50%',
    top: -2,
    width: 2,
    height: 8,
    backgroundColor: '#555',
    marginLeft: -1,
  },
  slider: {
    width: '100%',
    height: 36,
  },
  buttonsContainer: {
    paddingHorizontal: 12,
    gap: 6,
  },
  adjustmentButton: {
    alignItems: 'center',
    paddingVertical: 7.5,
    paddingHorizontal: 10,
    borderRadius: 12,
    minWidth: 60,
  },
  adjustmentButtonSelected: {
    backgroundColor: '#2a2a2a',
  },
  adjustmentButtonModified: {
    backgroundColor: 'transparent',
  },
  iconWrapper: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#252525',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 4,
    position: 'relative',
  },
  modifiedDot: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: '#1a1a1a',
  },
  buttonLabel: {
    fontSize: 10,
    color: '#888',
    textAlign: 'center',
  },
});
