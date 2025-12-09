import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import * as Clipboard from 'expo-clipboard';
import * as ImagePicker from 'expo-image-picker';
import React, { useState } from 'react';
import {
  ActivityIndicator,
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
  originalImageUri?: string | null;         // Original/main image to show as Layer 0
  onDeleteLayer?: (layerId: string, deletedLayer: Layer) => void; // Callback for undo functionality
  onUndoDelete?: () => void; // Callback to undo last deletion
  canUndoDelete?: boolean; // Whether undo is available
  onLayer0VisibilityChange?: (visible: boolean) => void; // Callback when Layer 0 visibility changes
  onIsolatedLayerChange?: (layerId: string | null) => void; // Callback when isolated layer changes
  onCompose?: (visibleLayerUris: string[], layer0Visible: boolean, originalImageUri: string | null) => void; // Callback when compose button is pressed
  sessionId?: string | null; // Session ID for compose API
  composeLoading?: boolean; // Loading state for compose operation
  onMerge?: (visibleLayerIds: string[], layer0Visible: boolean) => void; // Callback when merge button is pressed
  mergeLoading?: boolean; // Loading state for merge operation
}

export default function LayersModal({
  visible,
  onClose,
  layers,
  onLayersChange,
  onLayerSelect,
  selectedLayerId: externalSelectedLayerId,
  originalImageUri,
  onDeleteLayer,
  onUndoDelete,
  canUndoDelete = false,
  onLayer0VisibilityChange,
  onIsolatedLayerChange,
  onCompose,
  sessionId,
  composeLoading = false,
  onMerge,
  mergeLoading = false,
}: LayersModalProps) {
  const colorScheme = useColorScheme();
  const isDarkMode = colorScheme === 'dark';
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(externalSelectedLayerId || null);
  const [isolatedLayerId, setIsolatedLayerId] = useState<string | null>(null);
  const [layer0Visible, setLayer0Visible] = useState<boolean>(true);
  const [lockedLayers, setLockedLayers] = useState<Set<string>>(new Set());
  const [showOptionsMenu, setShowOptionsMenu] = useState<string | null>(null);

  // Sync external selected layer ID
  React.useEffect(() => {
    if (externalSelectedLayerId !== undefined) {
      setSelectedLayerId(externalSelectedLayerId);
    }
  }, [externalSelectedLayerId]);

  // Create Layer 0 from original image with current visibility state
  const layer0: Layer | null = originalImageUri ? {
    id: 'layer-0',
    uri: originalImageUri,
    name: 'Layer 0',
    visible: layer0Visible,
    opacity: 100,
  } : null;

  // Combine Layer 0 with other layers
  const allLayers = layer0 ? [layer0, ...layers] : layers;

  // Handle layer isolation - show only the clicked layer, hide others
  const handleIsolateLayer = (layerId: string) => {
    if (isolatedLayerId === layerId) {
      // If clicking the same layer, show all layers again
      setIsolatedLayerId(null);
      setLayer0Visible(true);
      if (onLayer0VisibilityChange) {
        onLayer0VisibilityChange(true);
      }
      const updatedLayers = layers.map((layer) => ({
        ...layer,
        visible: true,
      }));
      onLayersChange(updatedLayers);
      if (onIsolatedLayerChange) {
        onIsolatedLayerChange(null);
      }
    } else {
      // Isolate this layer - hide all others
      setIsolatedLayerId(layerId);
      if (onIsolatedLayerChange) {
        onIsolatedLayerChange(layerId);
      }
      if (layerId === 'layer-0') {
        // Isolate Layer 0 - show only Layer 0, hide all other layers
        setLayer0Visible(true);
        if (onLayer0VisibilityChange) {
          onLayer0VisibilityChange(true);
        }
        const updatedLayers = layers.map((layer) => ({
          ...layer,
          visible: false,
        }));
        onLayersChange(updatedLayers);
      } else {
        // Isolate a non-Layer-0 layer - hide Layer 0 and all other layers
        setLayer0Visible(false);
        if (onLayer0VisibilityChange) {
          onLayer0VisibilityChange(false);
        }
        const updatedLayers = layers.map((layer) => ({
          ...layer,
          visible: layer.id === layerId,
        }));
        onLayersChange(updatedLayers);
      }
    }
  };

  // Handle lock toggle
  const handleToggleLock = (layerId: string) => {
    setLockedLayers(prev => {
      const newSet = new Set(prev);
      if (newSet.has(layerId)) {
        newSet.delete(layerId);
      } else {
        newSet.add(layerId);
      }
      return newSet;
    });
  };

  // Handle visibility toggle for Layer 0
  const handleToggleLayer0Visibility = () => {
    const newVisibility = !layer0Visible;
    setLayer0Visible(newVisibility);
    // Notify parent about visibility change
    if (onLayer0VisibilityChange) {
      onLayer0VisibilityChange(newVisibility);
    }
  };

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
    const layerToDelete = layers.find((layer) => layer.id === layerId);
    if (layerToDelete) {
      // Update layer indices (names) for remaining layers
      const updatedLayers = layers
        .filter((layer) => layer.id !== layerId)
        .map((layer, index) => ({
          ...layer,
          name: `Layer ${index + 1}`, // Update index
        }));
      onLayersChange(updatedLayers);

      // Notify parent about deletion for undo functionality
      if (onDeleteLayer) {
        onDeleteLayer(layerId, layerToDelete);
      }
    }
  };

  const handleOpacityChange = (layerId: string, opacity: number) => {
    const updatedLayers = layers.map((layer) =>
      layer.id === layerId ? { ...layer, opacity } : layer
    );
    onLayersChange(updatedLayers);
  };

  const handleToggleVisibility = (layerId: string) => {
    if (layerId === 'layer-0') {
      handleToggleLayer0Visibility();
      return;
    }

    const updatedLayers = layers.map((layer) =>
      layer.id === layerId ? { ...layer, visible: !layer.visible } : layer
    );
    onLayersChange(updatedLayers);
  };

  const handleShowOnlyLayer = (layerId: string) => {
    // Show only the clicked layer, hide all others
    // Layer 0 is always visible, but we can hide other layers
    if (layerId === 'layer-0') {
      // Show only Layer 0 - hide all other layers
      const updatedLayers = layers.map((layer) => ({
        ...layer,
        visible: false,
      }));
      onLayersChange(updatedLayers);
    } else {
      // Show only the selected layer - hide Layer 0 and all other layers
      const updatedLayers = layers.map((layer) => ({
        ...layer,
        visible: layer.id === layerId,
      }));
      onLayersChange(updatedLayers);
    }
  };

  const handleCopyLayer = async (layer: Layer) => {
    try {
      let uriToCopy = layer.uri;

      // Always convert to data URI for clipboard to ensure image is copied, not just URI
      // This works for both web and native platforms
      if (Platform.OS === 'web') {
        uriToCopy = await convertUriToDataUriForClipboard(uriToCopy);
      } else {
        // On native, also convert to data URI to ensure we copy the image data
        // If it's already a data URI, use it directly
        if (!uriToCopy.startsWith('data:')) {
          // Convert file:// or other URIs to data URI
          try {
            const response = await fetch(uriToCopy);
            const blob = await response.blob();
            uriToCopy = await new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.onloadend = () => {
                const result = reader.result;
                if (typeof result === 'string' && result.startsWith('data:')) {
                  resolve(result);
                } else {
                  reject(new Error('Failed to convert to data URI'));
                }
              };
              reader.onerror = () => reject(new Error('Failed to read blob'));
              reader.readAsDataURL(blob);
            });
          } catch (error) {
            console.error('Error converting URI to data URI:', error);
            // Fallback: try to use the URI directly
          }
        }
      }

      // Copy the image to clipboard (not the URI string)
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
      <TouchableWithoutFeedback onPress={() => {
        setShowOptionsMenu(null);
        onClose();
      }}>
        <View style={styles.modalOverlay}>
          <TouchableWithoutFeedback onPress={(e) => {
            e.stopPropagation();
            setShowOptionsMenu(null);
          }}>
            <View style={[styles.modalContainer, isDarkMode && styles.modalContainerDark]}>
              {/* Header */}
              <View style={styles.header}>
                <TouchableOpacity onPress={onClose}>
                  <MaterialIcons name="close" size={24} color={isDarkMode ? '#ffffff' : '#000000'} />
                </TouchableOpacity>
                <Text style={[styles.title, isDarkMode && styles.titleDark]}>
                  Layers ({allLayers.length})
                </Text>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {/* {allLayers.length > 0 && onMerge && (
                    <TouchableOpacity
                      style={[styles.mergeButtonHeader, mergeLoading && styles.mergeButtonDisabled]}
                      onPress={() => {
                        // Get all visible layer IDs (including Layer 0 if visible)
                        const visibleLayerIds: string[] = [];
                        
                        if (layer0Visible && originalImageUri) {
                          visibleLayerIds.push('layer-0');
                        }
                        
                        layers.forEach(layer => {
                          if (layer.visible) {
                            visibleLayerIds.push(layer.id);
                          }
                        });
                        
                        if (visibleLayerIds.length > 1) {
                          onMerge(visibleLayerIds, layer0Visible);
                        } else {
                          Alert.alert('Merge Layers', 'Please select at least 2 visible layers to merge');
                        }
                      }}
                      disabled={mergeLoading || composeLoading}
                    >
                      {mergeLoading ? (
                        <>
                          <ActivityIndicator size="small" color="#ffffff" style={{ marginRight: 8 }} />
                          <MaterialIcons name="merge-type" size={16} color="#ffffff" />
                        </>
                      ) : (
                        <MaterialIcons name="merge-type" size={20} color="#ffffff" />
                      )}
                    </TouchableOpacity>
                  )} */}
                  {allLayers.length > 0 && onCompose && (
                    <TouchableOpacity
                      style={[styles.composeButtonHeader, composeLoading && styles.composeButtonDisabled]}
                      onPress={() => {
                        // Get all visible layers (including Layer 0 if visible)
                        const visibleLayers: string[] = [];

                        if (layer0Visible && originalImageUri) {
                          visibleLayers.push(originalImageUri);
                        }

                        layers.forEach(layer => {
                          if (layer.visible) {
                            visibleLayers.push(layer.uri);
                          }
                        });

                        if (visibleLayers.length > 0) {
                          onCompose(visibleLayers, layer0Visible, originalImageUri);
                        }
                      }}
                      disabled={composeLoading || mergeLoading}
                    >
                      {composeLoading ? (
                        <>
                          <ActivityIndicator size="small" color="#ffffff" style={{ marginRight: 8 }} />
                          <Text style={styles.composeButtonTextHeader}>Composing...</Text>
                        </>
                      ) : (
                        <Text style={styles.composeButtonTextHeader}>Compose</Text>
                      )}
                    </TouchableOpacity>
                  )}
                </View>
              </View>

              {/* Layers List */}
              {allLayers.length === 0 ? (
                <View style={styles.emptyContainer}>
                  <MaterialIcons name="layers-clear" size={64} color="#666" />
                  <Text style={[styles.emptyText, isDarkMode && styles.textDark]}>No layers yet</Text>
                  <Text style={[styles.emptySubtext, isDarkMode && styles.textDark]}>
                    Use Layerize to segment your image into layers
                  </Text>
                </View>
              ) : (
                <ScrollView style={styles.layersList}>
                  {allLayers.map((layer) => {
                    const isLocked = lockedLayers.has(layer.id);
                    const isOptionsMenuOpen = showOptionsMenu === layer.id;

                    return (
                      <View
                        key={layer.id}
                        style={[
                          styles.layerItem,
                          selectedLayerId === layer.id && styles.layerItemSelected,
                          isDarkMode && styles.layerItemDark,
                        ]}
                      >
                        <View style={styles.layerContent}>
                          <View style={styles.layerThumbnailContainer}>
                            {/* Checkerboard background pattern - simplified */}
                            <View style={styles.checkerboardBackground}>
                              {Array.from({ length: 4 }).map((_, row) => (
                                <View key={row} style={styles.checkerboardRow}>
                                  {Array.from({ length: 4 }).map((_, col) => (
                                    <View
                                      key={col}
                                      style={[
                                        styles.checkerboardSquare,
                                        (row + col) % 2 === 0 ? styles.checkerboardSquareLight : styles.checkerboardSquareDark
                                      ]}
                                    />
                                  ))}
                                </View>
                              ))}
                            </View>
                            <Image
                              source={{ uri: layer.uri }}
                              style={[styles.layerThumbnail, !layer.visible && styles.layerThumbnailOpacity]}
                            />
                          </View>
                          <TouchableOpacity
                            style={styles.layerInfo}
                            onPress={() => handleIsolateLayer(layer.id)}
                            activeOpacity={0.7}
                          >
                            {!isOptionsMenuOpen && (
                              <Text
                                style={[
                                  styles.layerName,
                                  isDarkMode && styles.layerNameDark,
                                  !layer.visible && styles.layerNameHidden
                                ]}
                                numberOfLines={1}
                                ellipsizeMode="tail"
                              >
                                {layer.name}
                              </Text>
                            )}
                            {!isOptionsMenuOpen && (
                              <Text style={[styles.layerStatus, isDarkMode && styles.layerStatusDark]}>
                                {layer.opacity}%
                              </Text>
                            )}
                          </TouchableOpacity>
                        </View>

                        <View style={styles.layerActions}>
                          {/* Options button (3 dots) - leftmost */}
                          <TouchableOpacity
                            onPress={() => setShowOptionsMenu(isOptionsMenuOpen ? null : layer.id)}
                            style={styles.actionButton}
                          >
                            <MaterialIcons
                              name="more-horiz"
                              size={24}
                              color={isDarkMode ? '#ffffff' : '#000000'}
                            />
                          </TouchableOpacity>

                          {/* Edit and Delete buttons - shown horizontally when options is open */}
                          {isOptionsMenuOpen && (
                            <View style={styles.inlineActions}>
                              {/* Edit/Pencil button */}
                              {layer.id !== 'layer-0' && (
                                <TouchableOpacity
                                  style={styles.inlineActionButton}
                                  onPress={() => {
                                    setShowOptionsMenu(null);
                                    if (onLayerSelect) {
                                      onLayerSelect(layer);
                                      onClose();
                                    }
                                  }}
                                >
                                  <MaterialIcons name="edit" size={20} color="#ffffff" />
                                </TouchableOpacity>
                              )}

                              {/* Delete button */}
                              <TouchableOpacity
                                style={styles.inlineActionButton}
                                onPress={() => {
                                  setShowOptionsMenu(null);
                                  handleDeleteLayer(layer.id);
                                }}
                              >
                                <MaterialIcons name="delete" size={20} color="#e84545" />
                              </TouchableOpacity>
                            </View>
                          )}

                          {/* Lock button */}
                          <TouchableOpacity
                            onPress={() => handleToggleLock(layer.id)}
                            style={styles.actionButton}
                          >
                            <MaterialIcons
                              name={isLocked ? 'lock' : 'lock-open'}
                              size={24}
                              color={isDarkMode ? '#ffffff' : '#000000'}
                            />
                          </TouchableOpacity>

                          {/* Eye button - rightmost */}
                          <TouchableOpacity
                            onPress={() => handleToggleVisibility(layer.id)}
                            style={styles.actionButton}
                          >
                            <MaterialIcons
                              name={layer.visible ? 'visibility' : 'visibility-off'}
                              size={24}
                              color={layer.visible ? (isDarkMode ? '#ffffff' : '#000000') : '#666666'}
                            />
                          </TouchableOpacity>
                        </View>
                      </View>
                    );
                  })}
                </ScrollView>
              )}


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
  actionButton: {
    padding: 8,
    marginLeft: 8,
  },
  layerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    minWidth: 0, // Allow flex to shrink properly
    marginRight: 8, // Add margin to prevent overlap
  },
  layerThumbnailContainer: {
    width: 60,
    height: 60,
    borderRadius: 8,
    overflow: 'hidden',
    position: 'relative',
  },
  checkerboardBackground: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 60,
    height: 60,
    flexDirection: 'column',
  },
  checkerboardRow: {
    flexDirection: 'row',
    height: 15, // 60 / 4
  },
  checkerboardSquare: {
    width: 15, // 60 / 4
    height: 15,
  },
  checkerboardSquareLight: {
    backgroundColor: '#2a2a2c',
  },
  checkerboardSquareDark: {
    backgroundColor: '#333333',
  },
  layerThumbnail: {
    width: 60,
    height: 60,
    borderRadius: 8,
    position: 'relative',
    zIndex: 1,
  },
  layerThumbnailOpacity: {
    opacity: 0.3,
  },
  layerInfo: {
    marginLeft: 12,
    flex: 1,
    minWidth: 0, // Allow flex to shrink properly
  },
  layerNameHidden: {
    opacity: 0.5,
    textDecorationLine: 'line-through',
  },
  layerName: {
    color: '#000000',
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 4,
    flexShrink: 1, // Allow text to shrink if needed
  },
  layerNameDark: {
    color: '#ffffff',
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
    position: 'relative',
    flexShrink: 0, // Prevent actions from shrinking
  },
  optionsMenuContainer: {
    position: 'relative',
  },
  inlineActions: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: 8,
    gap: 8,
  },
  inlineActionButton: {
    padding: 8,
    borderRadius: 8,
    backgroundColor: '#1a1a1a',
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
  undoButton: {
    padding: 8,
  },
  optionsMenu: {
    position: 'absolute',
    left: 0,
    top: 40,
    backgroundColor: '#000000',
    borderRadius: 12,
    padding: 8,
    minWidth: 140,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 8,
    elevation: 10,
    borderWidth: 1,
    borderColor: '#333333',
    zIndex: 100000,
    overflow: 'hidden',
  },
  optionsMenuDark: {
    backgroundColor: '#000000',
  },
  optionsMenuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    gap: 12,
    borderRadius: 8,
  },
  optionsMenuText: {
    fontSize: 14,
    color: '#ffffff',
    fontWeight: '500',
  },
  mergeButtonHeader: {
    backgroundColor: '#31a8ff',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  mergeButtonDisabled: {
    opacity: 0.6,
  },
  composeButtonHeader: {
    backgroundColor: '#31a8ff',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    minWidth: 100,
  },
  composeButtonTextHeader: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
  },
  composeButtonDisabled: {
    opacity: 0.6,
  },
});