import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React, { useState } from 'react';
import {
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';

interface SketchColorModalProps {
  visible: boolean;
  onClose: () => void;
  onColorSelect: (color: string) => void;
}

const SKETCH_COLORS = [
  { id: 'black', color: '#000000', label: 'Black' },
  { id: 'grey', color: '#808080', label: 'Grey' },
];

export default function SketchColorModal({
  visible,
  onClose,
  onColorSelect,
}: SketchColorModalProps) {
  const [selectedColor, setSelectedColor] = useState<string>('#000000');

  const handleColorPress = (color: string) => {
    setSelectedColor(color);
  };

  const handleConfirm = () => {
    onColorSelect(selectedColor);
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.overlay}>
          <TouchableWithoutFeedback>
            <View style={styles.modalContent}>
              {/* Header */}
              <View style={styles.header}>
                <Text style={styles.title}>Choose Sketch Color</Text>
                <TouchableOpacity
                  style={styles.closeButton}
                  onPress={onClose}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <MaterialIcons name="close" size={24} color="#ffffff" />
                </TouchableOpacity>
              </View>

              {/* Color Options */}
              <View style={styles.colorGrid}>
                {SKETCH_COLORS.map((item) => (
                  <TouchableOpacity
                    key={item.id}
                    style={[
                      styles.colorOption,
                      selectedColor === item.color && styles.colorOptionSelected,
                    ]}
                    onPress={() => handleColorPress(item.color)}
                    activeOpacity={0.7}
                  >
                    <View
                      style={[
                        styles.colorCircle,
                        { backgroundColor: item.color },
                        item.color === '#000000' && styles.colorCircleBorder,
                      ]}
                    />
                    <Text style={styles.colorLabel}>{item.label}</Text>
                    
                    {selectedColor === item.color && (
                      <View style={styles.checkmarkContainer}>
                        <MaterialIcons name="check-circle" size={24} color="#31a8ff" />
                      </View>
                    )}
                  </TouchableOpacity>
                ))}
              </View>

              {/* Confirm Button */}
              <TouchableOpacity
                style={styles.confirmButton}
                onPress={handleConfirm}
                activeOpacity={0.8}
              >
                <Text style={styles.confirmButtonText}>Start Sketching</Text>
              </TouchableOpacity>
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
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: '#1a1a1a',
    borderRadius: 20,
    padding: 24,
    width: '85%',
    maxWidth: 400,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  closeButton: {
    padding: 4,
  },
  colorGrid: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 24,
    justifyContent: 'center',
  },
  colorOption: {
    alignItems: 'center',
    padding: 16,
    borderRadius: 16,
    backgroundColor: '#2a2a2a',
    flex: 1,
    position: 'relative',
  },
  colorOptionSelected: {
    backgroundColor: '#2d3748',
    borderWidth: 2,
    borderColor: '#31a8ff',
  },
  colorCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
  },
  colorCircleBorder: {
    borderWidth: 2,
    borderColor: '#666',
  },
  colorLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#ffffff',
    textAlign: 'center',
  },
  checkmarkContainer: {
    position: 'absolute',
    top: 12,
    right: 12,
  },
  confirmButton: {
    backgroundColor: '#31a8ff',
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 12,
    alignItems: 'center',
  },
  confirmButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
});

