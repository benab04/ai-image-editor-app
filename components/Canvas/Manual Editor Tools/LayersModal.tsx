import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import * as Clipboard from 'expo-clipboard';
import * as ImagePicker from 'expo-image-picker';
import React, { useState } from 'react';
import {
  Alert,
  Image,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  TouchableWithoutFeedback,
  useColorScheme,
  View
} from 'react-native';

interface Layer {
  id: string;
  uri: string;
  maskUri?: string;  // Base64 mask image for this layer
  name: string;
  visible: boolean;
  opacity: number;
}

interface LayersModalProps {
  visible: boolean;
  onClose: () => void;
  layers: Layer[];
  onLayersChange: (layers: Layer[]) => void;
  onLayerSelect?: (layer: Layer) => void;  // Callback when layer is selected for editing
  selectedLayerId?: string | null;          // Currently selected layer
}

export default function LayersModal({
  visible,
  onClose,
  layers,
  onLayersChange,
  onLayerSelect,
  selectedLayerId: externalSelectedLayerId,
}: LayersModalProps) {
  const colorScheme = useColorScheme();
  const isDarkMode = colorScheme === 'dark';
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(externalSelectedLayerId || null);

  const handleAddLayer = async () => {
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
      const newLayer: Layer = {
        id: Date.now().toString(),
        uri: result.assets[0].uri,
        name: `Layer ${layers.length + 1}`,
        visible: true,
        opacity: 100,
      };
      onLayersChange([...layers, newLayer]);
    }
  };

  const handleDeleteLayer = (layerId: string) => {
    const updatedLayers = layers.filter((layer) => layer.id !== layerId);
    onLayersChange(updatedLayers);
  };

  const handleOpacityChange = (layerId: string, opacity: number) => {
    const updatedLayers = layers.map((layer) =>
      layer.id === layerId ? { ...layer, opacity } : layer
    );
    onLayersChange(updatedLayers);
  };

  const handleCopyLayer = async (layer: Layer) => {
    try {
      let uriToCopy = layer.uri;
      
      // On web, Clipboard.setImageAsync expects a base64 data URI
      // Convert the URI to a proper base64 data URI if needed
      if (Platform.OS === 'web') {
        uriToCopy = await convertUriToDataUriForClipboard(uriToCopy);
      }
      
      // Copy the image to clipboard
      await Clipboard.setImageAsync(uriToCopy);
      Alert.alert('Layer Copied', `"${layer.name}" image has been copied to clipboard`);
    } catch (error) {
      console.error('Failed to copy layer:', error);
      const errorMessage = error instanceof Error ? error.message : 'Failed to copy layer image to clipboard';
      Alert.alert('Error', errorMessage);
    }
  };

  // Helper function to convert any URI to a base64 data URI for clipboard (web-safe)
  const convertUriToDataUriForClipboard = async (uri: string): Promise<string> => {
    if (Platform.OS !== 'web') {
      return uri; // On native, return as is
    }

    try {
      // If already a valid data URI, validate and return it
      if (uri.startsWith('data:')) {
        const parts = uri.split(',');
        if (parts.length === 2) {
          const base64Part = parts[1];
          // Validate base64 encoding
          try {
            // Try to decode a small sample to validate
            if (base64Part.length > 0) {
              const sample = base64Part.substring(0, Math.min(100, base64Part.length));
              atob(sample);
              // Valid base64, return the data URI as is
              return uri;
            }
          } catch {
            // Invalid base64 in data URI, need to reconvert
            console.warn('Invalid base64 in data URI, reconverting...');
          }
        }
      }

      // Fetch the image as a blob
      let blob: Blob;
      
      if (uri.startsWith('blob:')) {
        // Blob URI - fetch it
        const response = await fetch(uri);
        if (!response.ok) {
          throw new Error(`Failed to fetch blob: HTTP ${response.status}`);
        }
        blob = await response.blob();
      } else if (uri.startsWith('http://') || uri.startsWith('https://')) {
        // Remote URL - fetch it
        const response = await fetch(uri);
        if (!response.ok) {
          throw new Error(`Failed to fetch image: HTTP ${response.status}`);
        }
        blob = await response.blob();
      } else if (uri.startsWith('file://')) {
        // File URI - on web, we can't access file:// directly
        throw new Error('File URIs are not accessible on web. Please use a different image format.');
      } else {
        // Try to fetch as a generic URI (might be a relative path or other format)
        try {
          const response = await fetch(uri);
          if (!response.ok) {
            throw new Error(`Failed to fetch image: HTTP ${response.status}`);
          }
          blob = await response.blob();
        } catch (fetchError) {
          throw new Error(`Unsupported URI format for clipboard: ${uri.substring(0, 50)}`);
        }
      }

      // Convert blob to base64 data URI using FileReader
      const dataUri = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          const result = reader.result;
          if (typeof result === 'string' && result.startsWith('data:')) {
            resolve(result);
          } else {
            reject(new Error('Failed to convert blob to data URI'));
          }
        };
        reader.onerror = () => reject(new Error('Failed to read blob'));
        reader.readAsDataURL(blob); // This automatically creates a data URI
      });

      console.log('✅ Converted URI to data URI for clipboard:', dataUri.substring(0, 50) + '...');
      return dataUri;
    } catch (error) {
      console.error('Error converting URI to data URI for clipboard:', error);
      throw error;
    }
  };

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.modalOverlay}>
          <TouchableWithoutFeedback>
            <View style={[styles.modalContainer, isDarkMode && styles.modalContainerDark]}>
              {/* Header */}
              <View style={styles.header}>
                <Text style={[styles.title, isDarkMode && styles.titleDark]}>
                  Layers ({layers.length})
                </Text>
                <TouchableOpacity onPress={onClose}>
                  <MaterialIcons name="close" size={24} color={isDarkMode ? '#ffffff' : '#000000'} />
                </TouchableOpacity>
              </View>

              {/* Blend Mode Section */}
              <View style={styles.blendSection}>
                <Text style={[styles.sectionLabel, isDarkMode && styles.textDark]}>Blend Mode</Text>
                <TouchableOpacity style={[styles.blendButton, isDarkMode && styles.blendButtonDark]}>
                  <Text style={[styles.blendText, isDarkMode && styles.textDark]}>Normal</Text>
                  <MaterialIcons
                    name="keyboard-arrow-down"
                    size={20}
                    color={isDarkMode ? '#ffffff' : '#000000'}
                  />
                </TouchableOpacity>
              </View>

              {/* Layers List */}
              {layers.length === 0 ? (
                <View style={styles.emptyContainer}>
                  <MaterialIcons name="layers-clear" size={64} color="#666" />
                  <Text style={[styles.emptyText, isDarkMode && styles.textDark]}>No layers yet</Text>
                  <Text style={[styles.emptySubtext, isDarkMode && styles.textDark]}>
                    Tap the + button to add a layer
                  </Text>
                </View>
              ) : (
                <ScrollView style={styles.layersList}>
                  {layers.map((layer) => (
                    <View
                      key={layer.id}
                      style={[
                        styles.layerItem,
                        selectedLayerId === layer.id && styles.layerItemSelected,
                        isDarkMode && styles.layerItemDark,
                      ]}
                    >
                      <TouchableOpacity
                        style={styles.layerContent}
                        onPress={() => {
                          setSelectedLayerId(layer.id);
                          if (onLayerSelect) {
                            onLayerSelect(layer);
                            onClose();  // Close modal after selection
                          }
                        }}
                      >
                        <Image source={{ uri: layer.uri }} style={styles.layerThumbnail} />
                        <View style={styles.layerInfo}>
                          <Text style={[styles.layerName, isDarkMode && styles.textDark]}>
                            {layer.name}
                          </Text>
                          <Text style={[styles.layerStatus, isDarkMode && styles.layerStatusDark]}>
                            {layer.opacity}%
                          </Text>
                        </View>
                      </TouchableOpacity>

                      <View style={styles.layerActions}>
                        <TouchableOpacity
                          onPress={() => handleCopyLayer(layer)}
                        >
                          <MaterialIcons name="content-copy" size={24} color={isDarkMode ? '#ffffff' : '#000000'} />
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => handleDeleteLayer(layer.id)}
                          style={{ marginLeft: 12 }}
                        >
                          <MaterialIcons name="delete" size={24} color="#e84545" />
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))}
                </ScrollView>
              )}

              {/* Bottom Actions */}
              <View style={styles.bottomActions}>
                <TouchableOpacity style={styles.addButton} onPress={handleAddLayer}>
                  <MaterialIcons name="add" size={20} color="#ffffff" />
                  <Text style={styles.addButtonText}>New Layer</Text>
                </TouchableOpacity>

                <TouchableOpacity style={styles.iconAction}>
                  <MaterialIcons name="delete" size={24} color="#e84545" />
                </TouchableOpacity>
              </View>
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    backgroundColor: '#ffffff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '80%',
    paddingBottom: 20,
  },
  modalContainerDark: {
    backgroundColor: '#1a1a1a',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#000000',
  },
  titleDark: {
    color: '#ffffff',
  },
  blendSection: {
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  sectionLabel: {
    fontSize: 12,
    color: '#666666',
    marginBottom: 8,
  },
  blendButton: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
    padding: 12,
    borderRadius: 8,
  },
  blendButtonDark: {
    backgroundColor: '#2a2a2a',
  },
  blendText: {
    fontSize: 14,
    color: '#000000',
  },
  emptyContainer: {
    padding: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyText: {
    color: '#999',
    fontSize: 16,
    fontWeight: '600',
    marginTop: 16,
  },
  emptySubtext: {
    color: '#666',
    fontSize: 14,
    marginTop: 8,
  },
  layersList: {
    maxHeight: 400,
  },
  layerItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  layerItemDark: {
    borderBottomColor: '#2a2a2a',
  },
  layerItemSelected: {
    backgroundColor: 'rgba(26, 115, 232, 0.1)',
    borderLeftWidth: 3,
    borderLeftColor: '#31a8ff',
  },
  layerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  layerThumbnail: {
    width: 60,
    height: 60,
    borderRadius: 8,
    backgroundColor: '#2a2a2c',
  },
  layerInfo: {
    marginLeft: 12,
    flex: 1,
  },
  layerName: {
    color: '#000000',
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 4,
  },
  layerStatus: {
    color: '#999',
    fontSize: 12,
  },
  layerStatusDark: {
    color: '#666',
  },
  layerActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  bottomActions: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 16,
    gap: 12,
  },
  addButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#31a8ff',
    padding: 12,
    borderRadius: 8,
    gap: 8,
  },
  addButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
  },
  iconAction: {
    padding: 12,
    borderRadius: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.05)',
  },
  textDark: {
    color: '#ffffff',
  },
});