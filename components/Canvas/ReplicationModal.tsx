import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Modal,
  Image,
  TextInput,
  ActivityIndicator,
  TouchableWithoutFeedback,
} from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import * as ImagePicker from 'expo-image-picker';
import axios from 'axios';

interface ReplicationModalProps {
  visible: boolean;
  onClose: () => void;
  targetImage: string | null;
}

export default function ReplicationModal({ visible, onClose, targetImage }: ReplicationModalProps) {
  const [referenceImage, setReferenceImage] = useState<string | null>(null);
  const [parameters, setParameters] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSelectImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      alert('Sorry, we need camera roll permissions to upload images!');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 1,
    });

    if (!result.canceled) {
      setReferenceImage(result.assets[0].uri);
    }
  };

  const handleReplicate = async () => {
    if (!parameters.trim()) return;

    setLoading(true);
    try {
      // Demo API call - replace with your actual API endpoint
      const response = await axios.post('https://api.example.com/replicate', {
        targetImage,
        referenceImage,
        parameters: parameters.trim(),
      });

      console.log('Replication response:', response.data);
      
      // Handle success
      // You can add a callback prop to handle the result
      
    } catch (error) {
      console.error('Replication error:', error);
      alert('Replication failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setReferenceImage(null);
    setParameters('');
    onClose();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={true}
      onRequestClose={handleClose}
    >
      <TouchableWithoutFeedback onPress={!referenceImage ? handleClose : undefined}>
        <View style={styles.overlay}>
          <TouchableWithoutFeedback>
            <View style={styles.modalContainer}>
              {/* Header */}
              <View style={styles.header}>
                <Text style={styles.headerTitle}>Replication</Text>
                <TouchableOpacity onPress={handleClose} style={styles.closeButton}>
                  <MaterialIcons name="close" size={24} color="#ffffff" />
                </TouchableOpacity>
              </View>

              {/* Content */}
              <View style={styles.content}>
                {!referenceImage ? (
                  // Upload Area
                  <TouchableOpacity
                    style={styles.uploadArea}
                    onPress={handleSelectImage}
                    activeOpacity={0.7}
                  >
                    <MaterialIcons name="file-upload" size={48} color="#888" />
                    <Text style={styles.uploadText}>Reference Image</Text>
                  </TouchableOpacity>
                ) : (
                  // Reference Image Display
                  <View style={styles.imageContainer}>
                    <View style={styles.imageWrapper}>
                      <Image
                        source={{ uri: referenceImage }}
                        style={styles.referenceImage}
                        resizeMode="cover"
                      />
                      <View style={styles.imageLabel}>
                        <Text style={styles.imageLabelText}>Reference Image</Text>
                      </View>
                    </View>

                    {/* Parameters Input */}
                    <Text style={styles.questionText}>
                      Which parameters do you want to influence the target image?
                    </Text>
                    <TextInput
                      style={styles.parametersInput}
                      placeholder="e.g., texture, saturation, contrast"
                      placeholderTextColor="#666"
                      value={parameters}
                      onChangeText={setParameters}
                      multiline
                      editable={!loading}
                    />

                    {/* Replicate Button */}
                    <TouchableOpacity
                      style={[
                        styles.replicateButton,
                        (!parameters.trim() || loading) && styles.replicateButtonDisabled,
                      ]}
                      onPress={handleReplicate}
                      disabled={!parameters.trim() || loading}
                    >
                      {loading ? (
                        <ActivityIndicator size="small" color="#ffffff" />
                      ) : (
                        <Text style={styles.replicateButtonText}>Replicate</Text>
                      )}
                    </TouchableOpacity>
                  </View>
                )}
              </View>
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
    justifyContent: 'flex-end',
  },
  modalContainer: {
    backgroundColor: '#1a1a1a',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingBottom: 20,
    maxHeight: '70%',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  closeButton: {
    padding: 4,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 20,
  },
  uploadArea: {
    backgroundColor: '#2a2a2c',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#3a3a3c',
    borderStyle: 'dashed',
    paddingVertical: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  uploadText: {
    color: '#888',
    fontSize: 16,
    marginTop: 12,
    fontWeight: '500',
  },
  imageContainer: {
    gap: 16,
  },
  imageWrapper: {
    position: 'relative',
    borderRadius: 12,
    overflow: 'hidden',
  },
  referenceImage: {
    width: '100%',
    height: 200,
    borderRadius: 12,
  },
  imageLabel: {
    position: 'absolute',
    top: 12,
    left: 12,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  imageLabelText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '600',
  },
  questionText: {
    color: '#aaa',
    fontSize: 14,
    marginBottom: 8,
  },
  parametersInput: {
    backgroundColor: '#2a2a2c',
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    color: '#ffffff',
    fontSize: 15,
    minHeight: 50,
    maxHeight: 100,
    borderWidth: 1,
    borderColor: '#3a3a3c',
  },
  replicateButton: {
    backgroundColor: '#1a73e8',
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  replicateButtonDisabled: {
    backgroundColor: '#444',
    opacity: 0.5,
  },
  replicateButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});