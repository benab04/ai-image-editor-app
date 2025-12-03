import React from 'react';
import { Modal, View, Text, StyleSheet, TouchableOpacity, useColorScheme, ScrollView, Dimensions } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import Ionicons from '@expo/vector-icons/Ionicons';

interface CreateOptionsModalProps {
  visible: boolean;
  onClose: () => void;
  onSelectOption: (option: string) => void;
}

const { height: screenHeight } = Dimensions.get('window');

const options = [
  {
    id: 'canvas',
    icon: <MaterialIcons name="add" size={24} color="#ffffff" />,
    title: 'Create a new canvas',
    subtitle: 'Start with a blank canvas',
    mode: 'manual',
  },
  {
    id: 'photos',
    icon: <MaterialIcons name="photo-library" size={24} color="#ffffff" />,
    title: 'Add from Photos',
    subtitle: 'Start with an image from your camera roll',
    mode: 'manual',
  },
  {
    id: 'camera',
    icon: <MaterialIcons name="camera-alt" size={24} color="#ffffff" />,
    title: 'Camera',
    subtitle: 'Capture a new photo with your camera',
    mode: 'manual',
  },
  {
    id: 'generate',
    icon: <MaterialIcons name="flare" size={28} color="#ffffff" />,
    title: 'Generate image',
    subtitle: 'Use a prompt to start with a generated image',
    mode: 'ai',
    showChevron: true,
  },
  {
    id: 'files',
    icon: <MaterialIcons name="insert-drive-file" size={24} color="#ffffff" />,
    title: 'Add from files',
    subtitle: 'Start with a file from your device',
    mode: 'manual',
  },
  {
    id: 'stock',
    icon: <Ionicons name="aperture-outline" size={28} color="#ffffff" />,
    title: 'Add from Adobe Stock',
    subtitle: 'Start with an image from Adobe Stock',
    mode: 'manual',
  },
];

export default function CreateOptionsModal({ visible, onClose, onSelectOption }: CreateOptionsModalProps) {
  const colorScheme = useColorScheme();
  const isDarkMode = colorScheme === 'dark';

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <TouchableOpacity 
          style={styles.backdropTouchable} 
          activeOpacity={1} 
          onPress={onClose}
        />
        
        <View style={styles.modalContainer}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.title}>
              Create new
            </Text>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <MaterialIcons name="close" size={24} color="#ffffff" />
            </TouchableOpacity>
          </View>

          {/* Options List with ScrollView */}
          <ScrollView 
            style={styles.optionsScrollView}
            showsVerticalScrollIndicator={true}
            bounces={true}
          >
            <View style={styles.optionsList}>
              {options.map((option, index) => (
                <TouchableOpacity
                  key={option.id}
                  style={styles.optionItem}
                  onPress={() => {
                    onSelectOption(option.id);
                    onClose();
                  }}
                  activeOpacity={0.7}
                >
                  <View style={styles.iconContainer}>
                    {option.icon}
                  </View>
                  <View style={styles.textContainer}>
                    <Text style={styles.optionTitle}>
                      {option.title}
                    </Text>
                    <Text style={styles.optionSubtitle}>
                      {option.subtitle}
                    </Text>
                  </View>
                  {option.showChevron && (
                    <MaterialIcons name="chevron-right" size={24} color="#666666" />
                  )}
                </TouchableOpacity>
              ))}
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
  },
  backdropTouchable: {
    flex: 1,
  },
  modalContainer: {
    backgroundColor: '#1c1c1e',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingBottom: 30,
    maxHeight: screenHeight * 0.5, // ⭐ Limit to 50% of screen height
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 18,
    borderBottomWidth: 0,
  },
  title: {
    fontSize: 20,
    fontWeight: '600',
    color: '#ffffff',
  },
  closeButton: {
    padding: 4,
  },
  optionsScrollView: {
    // ⭐ ScrollView wrapper for scrolling when content exceeds 50%
  },
  optionsList: {
    paddingTop: 8,
    paddingBottom: 8, // ⭐ Added padding for better scrolling experience
  },
  optionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 20,
    backgroundColor: '#1c1c1e',
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
    backgroundColor: '#2c2c2e',
  },
  textContainer: {
    flex: 1,
  },
  optionTitle: {
    fontSize: 16,
    fontWeight: '500',
    marginBottom: 3,
    color: '#ffffff',
  },
  optionSubtitle: {
    fontSize: 13,
    lineHeight: 17,
    color: '#8e8e93',
  },
});