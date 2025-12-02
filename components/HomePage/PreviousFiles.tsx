// PreviousFiles.tsx

import { Ionicons } from '@expo/vector-icons';
import { getInfoAsync } from 'expo-file-system/legacy';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  FlatList,
  Image,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import {
  deleteLocalImage,
  getLocalImageUris,
  saveImageLocally,
} from '../../utils/imageUtils';

const { width } = Dimensions.get('window');
const ITEM_WIDTH = (width - 100) / 2;

interface FileItem {
  uri: string;
  fileName: string;
  lastModified: string;   // e.g. "10:10 PM"
  modTime?: number | null; // numeric modification time for sorting
}

interface PreviousFilesProps {
  onSelectFile?: (uri: string) => void;
  onLoaded?: (fileCount: number) => void;
}

export default function PreviousFiles({ onSelectFile, onLoaded }: PreviousFilesProps) {
  const [fileUris, setFileUris] = useState<FileItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // For item options
  const [selectedFile, setSelectedFile] = useState<FileItem | null>(null);
  const [showItemOptionsModal, setShowItemOptionsModal] = useState(false);

  // For rename
  const [showRenameModal, setShowRenameModal] = useState(false);
  const [newFileName, setNewFileName] = useState('');

  // Load files from local storage
  useEffect(() => {
    let isMounted = true;

    const loadFiles = async () => {
      try {
        const uris = await getLocalImageUris();

        const fileData = await Promise.all(
          uris.map(async (uri) => {
            const rawName = uri.split('/').pop() ?? 'Unknown';
            const nameWithoutExt = rawName.replace(/\.\w+$/, '');
            const fileName = nameWithoutExt.replace(/_\d+$/, '');

            const stats = await getInfoAsync(uri);

            const modTime = stats.modificationTime ?? null;

            return {
              uri,
              fileName,
              modTime,
              lastModified: modTime
                ? new Date(modTime * 1000).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: true,
                  })
                : 'Unknown',
            };
          })
        );

        // Sort newest first using numeric modTime
        fileData.sort((a, b) => (b.modTime ?? 0) - (a.modTime ?? 0));

        if (isMounted) {
          setFileUris(fileData);
          onLoaded?.(fileData.length);
        }
      } catch (err) {
        console.error('❌ Error loading local image files:', err);
        if (isMounted) onLoaded?.(0);
      } finally {
        if (isMounted) setIsLoading(false);
      }
    };

    loadFiles();
    return () => {
      isMounted = false;
    };
  }, [onLoaded]);

  // Open 3-dots menu for a file
  const handleItemMorePress = (item: FileItem) => {
    setSelectedFile(item);
    setNewFileName(item.fileName);
    setShowItemOptionsModal(true);
  };

  // Option: Open
  const handleOpenFile = () => {
    if (selectedFile && onSelectFile) {
      onSelectFile(selectedFile.uri);
    }
    setShowItemOptionsModal(false);
  };

  // Option: Delete
  const handleDeleteFile = () => {
    if (!selectedFile) return;

    Alert.alert(
      'Delete file',
      `Are you sure you want to delete "${selectedFile.fileName}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setShowItemOptionsModal(false);

            const ok = await deleteLocalImage(selectedFile.uri);
            if (ok) {
              setFileUris((prev) => {
                const updated = prev.filter((f) => f.uri !== selectedFile.uri);
                onLoaded?.(updated.length);
                return updated;
              });
            }
            setSelectedFile(null);
          },
        },
      ]
    );
  };

  // Option: Rename (open rename modal)
  const handleRenameFile = () => {
    if (!selectedFile) return;
    setShowItemOptionsModal(false);
    setShowRenameModal(true);
  };

  // Confirm rename
  const handleConfirmRename = async () => {
    if (!selectedFile) return;

    const trimmed = newFileName.trim();
    if (!trimmed) {
      Alert.alert('Error', 'Please enter a valid name');
      return;
    }

    // Save same file under a new base name, then delete the old one
    const newUri = await saveImageLocally(selectedFile.uri, trimmed);
    if (!newUri) {
      Alert.alert('Error', 'Failed to rename file');
      return;
    }

    await deleteLocalImage(selectedFile.uri);

    const now = Date.now();
    const newModTime = Math.floor(now / 1000);

    setFileUris((prev) => {
      const updated = prev
        .map((f) =>
          f.uri === selectedFile.uri
            ? {
                ...f,
                uri: newUri,
                fileName: trimmed,
                modTime: newModTime,
                lastModified: new Date(now).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                  hour12: true,
                }),
              }
            : f
        )
        .sort((a, b) => (b.modTime ?? 0) - (a.modTime ?? 0));

      onLoaded?.(updated.length);
      return updated;
    });

    setShowRenameModal(false);
    setSelectedFile(null);
  };

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator color="#31a8ff" />
      </View>
    );
  }

  if (fileUris.length === 0) {
    return null; // hides whole section if empty
  }

  return (
    <>
      <FlatList
        keyboardShouldPersistTaps="handled"
        data={fileUris}
        keyExtractor={(item) => item.uri}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.listContainer}
        initialNumToRender={6}
        maxToRenderPerBatch={6}
        removeClippedSubviews
        decelerationRate="fast"
        snapToAlignment="start"
        renderItem={({ item }) => (
          <TouchableOpacity
            style={styles.fileCard}
            onPress={() => onSelectFile?.(item.uri)}
            activeOpacity={0.85}
          >
            <Image
              source={{ uri: item.uri }}
              style={styles.fileImage}
              resizeMode="cover"
            />
            <TouchableOpacity
              style={styles.itemMoreIcon}
              onPress={() => handleItemMorePress(item)}
            >
              <Ionicons name="ellipsis-vertical" size={16} color="#ffffff" />
            </TouchableOpacity>
            <View style={styles.fileInfo}>
              <Text numberOfLines={1} style={styles.fileName}>
                {item.fileName}
              </Text>
              <Text style={styles.fileDate}>{item.lastModified}</Text>
            </View>
          </TouchableOpacity>
        )}
      />

      {/* Item Options Modal (Open / Rename / Delete) */}
      <Modal
        visible={showItemOptionsModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowItemOptionsModal(false)}
      >
        <TouchableWithoutFeedback onPress={() => setShowItemOptionsModal(false)}>
          <View style={styles.modalOverlay}>
            <TouchableWithoutFeedback>
              <View style={styles.modalContainer}>
                <Text style={styles.modalTitle}>{selectedFile?.fileName}</Text>

                <TouchableOpacity style={styles.modalOption} onPress={handleOpenFile}>
                  <Ionicons name="open-outline" size={22} color="#ffffff" />
                  <Text style={styles.modalOptionText}>Open</Text>
                </TouchableOpacity>

                <TouchableOpacity style={styles.modalOption} onPress={handleRenameFile}>
                  <Ionicons name="pencil-outline" size={22} color="#ffffff" />
                  <Text style={styles.modalOptionText}>Rename</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.modalOption, styles.deleteOption]}
                  onPress={handleDeleteFile}
                >
                  <Ionicons name="trash-outline" size={22} color="#ff4444" />
                  <Text style={[styles.modalOptionText, styles.deleteText]}>Delete</Text>
                </TouchableOpacity>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

      {/* Rename File Modal */}
      <Modal
        visible={showRenameModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowRenameModal(false)}
      >
        <TouchableWithoutFeedback onPress={() => setShowRenameModal(false)}>
          <View style={styles.modalOverlay}>
            <TouchableWithoutFeedback>
              <View style={styles.renameModalContainer}>
                <Text style={styles.renameModalTitle}>Rename File</Text>

                <TextInput
                  style={styles.renameInput}
                  value={newFileName}
                  onChangeText={setNewFileName}
                  placeholder="Enter file name"
                  placeholderTextColor="#888"
                  autoFocus
                  selectTextOnFocus
                />

                <View style={styles.renameButtonsContainer}>
                  <TouchableOpacity
                    style={styles.renameCancelButton}
                    onPress={() => {
                      setShowRenameModal(false);
                      setNewFileName('');
                    }}
                  >
                    <Text style={styles.renameCancelButtonText}>Cancel</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.renameConfirmButton}
                    onPress={handleConfirmRename}
                  >
                    <Text style={styles.renameConfirmButtonText}>Rename</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  listContainer: {
    paddingHorizontal: 20,
    paddingVertical: 4,
  },
  fileCard: {
    width: ITEM_WIDTH,
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    overflow: 'hidden',
    marginRight: 16,
  },
  fileImage: {
    width: '100%',
    height: 160,
    backgroundColor: '#2a2a2a',
  },
  fileInfo: {
    padding: 8,
    backgroundColor: '#111',
  },
  fileName: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '600',
  },
  fileDate: {
    color: '#999',
    fontSize: 10,
    marginTop: 2,
  },
  loadingContainer: {
    paddingVertical: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemMoreIcon: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },

  // Modals (mirroring PreviousProjects style)
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContainer: {
    backgroundColor: '#2a2a2a',
    borderRadius: 16,
    padding: 20,
    width: '80%',
    maxWidth: 320,
  },
  modalTitle: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 20,
    textAlign: 'center',
  },
  modalOption: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  modalOptionText: {
    color: '#ffffff',
    fontSize: 16,
    marginLeft: 12,
  },
  deleteOption: {
    marginTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#3a3a3a',
    paddingTop: 20,
  },
  deleteText: {
    color: '#ff4444',
  },
  renameModalContainer: {
    backgroundColor: '#2a2a2a',
    borderRadius: 16,
    padding: 24,
    width: '85%',
    maxWidth: 360,
  },
  renameModalTitle: {
    color: '#ffffff',
    fontSize: 20,
    fontWeight: '600',
    marginBottom: 20,
    textAlign: 'center',
  },
  renameInput: {
    backgroundColor: '#1a1a1a',
    borderRadius: 10,
    padding: 14,
    fontSize: 16,
    color: '#ffffff',
    borderWidth: 1,
    borderColor: '#3a3a3a',
    marginBottom: 20,
  },
  renameButtonsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  renameCancelButton: {
    flex: 1,
    paddingVertical: 12,
    marginRight: 8,
    borderRadius: 10,
    backgroundColor: '#3a3a3a',
    alignItems: 'center',
  },
  renameCancelButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '500',
  },
  renameConfirmButton: {
    flex: 1,
    paddingVertical: 12,
    marginLeft: 8,
    borderRadius: 10,
    backgroundColor: '#31a8ff',
    alignItems: 'center',
  },
  renameConfirmButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
});
