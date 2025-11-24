import React from 'react';
import { Modal, View, Text, StyleSheet, TouchableOpacity, useColorScheme } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import * as ImagePicker from 'expo-image-picker';

interface ReplicationModalProps {
  visible: boolean;
  onClose: () => void;
  onImageSelected: (imageUri: string) => void;
}

export default function ReplicationModal({ visible, onClose, onImageSelected }: ReplicationModalProps) {
  const colorScheme = useColorScheme();
  const isDarkMode = colorScheme === 'dark';

  async function handleUploadImage() {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    
    if (status === 'granted') {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: false,
        quality: 1,
      });
      
      if (!result.canceled) {
        onImageSelected(result.assets[0].uri);
        onClose();
      }
    } else {
      alert('Permission required to access photos');
    }
  }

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
              Replication
            </Text>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <MaterialIcons name="close" size={24} color={isDarkMode ? '#ffffff' : '#1a1a1a'} />
            </TouchableOpacity>
          </View>

          {/* Content */}
          <View style={styles.content}>
            <Text style={[styles.subtitle, isDarkMode ? styles.textSecondaryDark : styles.textSecondaryLight]}>
              Upload the reference image from which you want to replicate.
            </Text>

            <TouchableOpacity 
              style={[styles.uploadArea, isDarkMode ? styles.uploadAreaDark : styles.uploadAreaLight]}
              onPress={handleUploadImage}
              activeOpacity={0.7}
            >
              <MaterialIcons name="upload" size={48} color={isDarkMode ? '#666' : '#999'} />
              <Text style={[styles.uploadText, isDarkMode ? styles.textSecondaryDark : styles.textSecondaryLight]}>
                Reference Image
              </Text>
            </TouchableOpacity>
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
  content: {
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  subtitle: {
    fontSize: 14,
    marginBottom: 16,
  },
  uploadArea: {
    height: 200,
    borderRadius: 12,
    borderWidth: 2,
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  uploadAreaLight: {
    backgroundColor: '#f5f5f5',
    borderColor: '#d0d0d0',
  },
  uploadAreaDark: {
    backgroundColor: '#2a2a2a',
    borderColor: '#404040',
  },
  uploadText: {
    fontSize: 14,
    marginTop: 12,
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
