import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import Slider from '@react-native-community/slider';
import React, { useState } from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';

interface ColorPickerModalProps {
  visible: boolean;
  onClose: () => void;
  onColorSelect: (color: string) => void;
  selectedColor: string | null;
  onBrushSizeSelect?: (size: number) => void;
  selectedBrushSize?: number;
}

const colors = [
  { name: 'Black', value: '#000000' },
  { name: 'Grey', value: '#D3D3D3' },
];

export default function ColorPickerModal({
  visible,
  onClose,
  onColorSelect,
  selectedColor,
  onBrushSizeSelect,
  selectedBrushSize = 7,
}: ColorPickerModalProps) {
  const [localBrushSize, setLocalBrushSize] = useState(selectedBrushSize);

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={onClose}
    >
      <TouchableOpacity
        style={styles.overlay}
        activeOpacity={1}
        onPress={onClose}
      >
        <TouchableOpacity
          activeOpacity={1}
          onPress={(e) => e.stopPropagation()}
          style={styles.modalPosition}
        >
          <View style={styles.modalContent}>
            <Text style={styles.title}>Select Drawing Color</Text>
            <View style={styles.colorGrid}>
              {colors.map((color) => (
                <TouchableOpacity
                  key={color.value}
                  style={[
                    styles.colorOption,
                    { backgroundColor: color.value },
                    color.value === '#D3D3D3' && styles.greyBorder,
                    selectedColor === color.value && styles.selectedColor,
                  ]}
                  onPress={() => {
                    console.log('🎨 Color selected:', color.value);
                    onColorSelect(color.value);
                  }}
                  activeOpacity={0.7}
                >
                  {selectedColor === color.value && (
                    <MaterialIcons
                      name="check"
                      size={24}
                      color={color.value === '#000000' ? '#FFFFFF' : '#000000'}
                    />
                  )}
                </TouchableOpacity>
              ))}
            </View>

            {/* Brush Size Selector */}
            {onBrushSizeSelect && (
              <View style={styles.brushSizeContainer}>
                <Text style={styles.brushSizeLabel}>Brush Size: {localBrushSize}px</Text>
                <Slider
                  style={styles.slider}
                  minimumValue={1}
                  maximumValue={10}
                  step={1}
                  value={localBrushSize}
                  onValueChange={(value : any) => {
                    setLocalBrushSize(value);
                    onBrushSizeSelect(value);
                  }}
                  minimumTrackTintColor="#31a8ff"
                  maximumTrackTintColor="#666666"
                  thumbTintColor="#31a8ff"
                />
                <View style={styles.brushSizeRange}>
                  <Text style={styles.brushSizeRangeText}>1px</Text>
                  <Text style={styles.brushSizeRangeText}>10px</Text>
                </View>
              </View>
            )}

            <TouchableOpacity style={styles.closeButton} onPress={onClose}>
              <Text style={styles.closeButtonText}>Close</Text>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
} const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalPosition: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalContent: {
    backgroundColor: '#1a1a1a',
    borderRadius: 20,
    padding: 24,
    width: 300,
    maxWidth: 400,
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#ffffff',
    marginBottom: 20,
    textAlign: 'center',
  },
  colorGrid: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 20,
    marginBottom: 24,
  },
  colorOption: {
    width: 70,
    height: 70,
    borderRadius: 35,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
  },
  greyBorder: {
    borderWidth: 2,
    borderColor: '#666',
  },
  selectedColor: {
    borderWidth: 4,
    borderColor: '#31a8ff',
  },
  closeButton: {
    backgroundColor: '#31a8ff',
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 24,
    alignItems: 'center',
  },
  closeButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
  brushSizeContainer: {
    marginBottom: 20,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#333',
  },
  brushSizeLabel: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ffffff',
    marginBottom: 12,
    textAlign: 'center',
  },
  slider: {
    width: '100%',
    height: 40,
  },
  brushSizeRange: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: -5,
  },
  brushSizeRangeText: {
    fontSize: 12,
    color: '#999',
  },
});