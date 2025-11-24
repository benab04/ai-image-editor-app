import React from 'react';
import { Modal, View, Text, StyleSheet, TouchableOpacity, useColorScheme } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

interface CreateOptionsModalProps {
  visible: boolean;
  onClose: () => void;
  onSelectOption: (option: string) => void;
}

const options = [
  {
    id: 'canvas',
    icon: <MaterialIcons name="add" size={24} color="#ffffff" />,
    title: 'Create a new canvas',
    subtitle: 'Start with a blank canvas',
    mode: 'manual', // Manual mode
  },
  {
    id: 'photos',
    icon: <MaterialIcons name="photo-library" size={24} color="#ffffff" />,
    title: 'Add from Photos',
    subtitle: 'Start with an image from your camera roll',
    mode: 'manual', // Manual mode
  },
  {
    id: 'camera',
    icon: <MaterialIcons name="camera-alt" size={24} color="#ffffff" />,
    title: 'Camera',
    subtitle: 'Capture a new photo with your camera',
    mode: 'manual', // Manual mode
  },
  {
    id: 'generate',
    icon: <MaterialIcons name="auto-fix-high" size={24} color="#ffffff" />,
    title: 'Generate image',
    subtitle: 'Use a prompt to start with a generated image',
    mode: 'ai', // AI mode
  },
  {
    id: 'files',
    icon: <MaterialIcons name="insert-drive-file" size={24} color="#ffffff" />,
    title: 'Add from files',
    subtitle: 'Start with a file from your device',
    mode: 'manual', // Manual mode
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
        
        <View style={[
          styles.modalContainer,
          isDarkMode ? styles.modalContainerDark : styles.modalContainerLight
        ]}>
          {/* Header */}
          <View style={styles.header}>
            <Text style={[styles.title, isDarkMode ? styles.textDark : styles.textLight]}>
              Create new
            </Text>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <MaterialIcons name="close" size={24} color={isDarkMode ? '#ffffff' : '#1a1a1a'} />
            </TouchableOpacity>
          </View>

          {/* Options List */}
          <View style={styles.optionsList}>
            {options.map((option, index) => (
              <TouchableOpacity
                key={option.id}
                style={[
                  styles.optionItem,
                  isDarkMode ? styles.optionItemDark : styles.optionItemLight,
                ]}
                onPress={() => {
                  onSelectOption(option.id);
                  onClose();
                }}
                activeOpacity={0.7}
              >
                <View style={[
                  styles.iconContainer,
                  isDarkMode ? styles.iconContainerDark : styles.iconContainerLight
                ]}>
                  {option.icon}
                </View>
                <View style={styles.textContainer}>
                  <Text style={[styles.optionTitle, isDarkMode ? styles.textDark : styles.textLight]}>
                    {option.title}
                  </Text>
                  <Text style={[styles.optionSubtitle, isDarkMode ? styles.textSecondaryDark : styles.textSecondaryLight]}>
                    {option.subtitle}
                  </Text>
                </View>
                <MaterialIcons name="chevron-right" size={24} color={isDarkMode ? '#666' : '#999'} />
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'transparent',
  },
  backdropTouchable: {
    flex: 1,
  },
  modalContainer: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingBottom: 30,
  },
  modalContainerLight: {
    backgroundColor: '#ffffff',
  },
  modalContainerDark: {
    backgroundColor: '#1a1a1a',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(128, 128, 128, 0.2)',
  },
  title: {
    fontSize: 18,
    fontWeight: '600',
  },
  closeButton: {
    padding: 4,
  },
  optionsList: {
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  optionItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderRadius: 12,
    marginBottom: 10,
  },
  optionItemLight: {
    backgroundColor: '#f5f5f5',
  },
  optionItemDark: {
    backgroundColor: '#2a2a2a',
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  iconContainerLight: {
    backgroundColor: '#1a73e8',
  },
  iconContainerDark: {
    backgroundColor: '#1a73e8',
  },
  textContainer: {
    flex: 1,
  },
  optionTitle: {
    fontSize: 15,
    fontWeight: '500',
    marginBottom: 2,
  },
  optionSubtitle: {
    fontSize: 12,
  },
  textLight: {
    color: '#1a1a1a',
  },
  textDark: {
    color: '#ffffff',
  },
  textSecondaryLight: {
    color: '#666666',
  },
  textSecondaryDark: {
    color: '#999999',
  },
});
