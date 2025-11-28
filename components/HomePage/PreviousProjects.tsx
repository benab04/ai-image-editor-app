import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Alert, Dimensions, FlatList, Image, Modal, StyleSheet, Text, TextInput, TouchableOpacity, TouchableWithoutFeedback, View } from 'react-native';
import { useEditor } from '../../contexts/EditorContext';
import { Project, ProjectService } from '../../services/ProjectService';

const { width } = Dimensions.get('window');
const ITEM_WIDTH = (width - 60) / 2;

interface PreviousProjectsProps {
  projects: Project[];
  onDelete?: (projectId: string) => void;
  onRefresh?: () => void;
}

export default function PreviousProjects({ projects, onDelete, onRefresh }: PreviousProjectsProps) {
  const router = useRouter();
  const { setEditorMode } = useEditor();
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [showOptionsModal, setShowOptionsModal] = useState(false);
  const [showRenameModal, setShowRenameModal] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');

  const handleOpenProject = (project: Project) => {
    // Pass file path directly - no need to load/convert to base64
    // The editor will load it from the file path
    setEditorMode('ai');
    router.push({
      pathname: '/canvas-editor',
      params: {
        imageUri: project.uri, // Pass file path directly
        projectId: project.id,
        projectName: project.name,
        canvasSize: '1:1',
        dimensions: '1024x1024',
      },
    });
  };

  const handleMorePress = (project: Project) => {
    setSelectedProject(project);
    setShowOptionsModal(true);
  };

  const handleDelete = () => {
    if (!selectedProject) return;
    
    Alert.alert(
      'Delete Project',
      `Are you sure you want to delete "${selectedProject.name}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setShowOptionsModal(false);
            if (onDelete) {
              onDelete(selectedProject.id);
            }
            setSelectedProject(null);
          },
        },
      ]
    );
  };

  const handleRename = () => {
    if (!selectedProject) return;
    setShowOptionsModal(false);
    setNewProjectName(selectedProject.name);
    setShowRenameModal(true);
  };

  const handleConfirmRename = async () => {
    if (!selectedProject || !newProjectName.trim()) {
      Alert.alert('Error', 'Please enter a valid project name');
      return;
    }

    const success = await ProjectService.renameProject(selectedProject.id, newProjectName.trim());
    
    if (success) {
      setShowRenameModal(false);
      setSelectedProject(null);
      setNewProjectName('');
      if (onRefresh) {
        onRefresh();
      }
    } else {
      Alert.alert('Error', 'Failed to rename project');
    }
  };

  const handleCancelRename = () => {
    setShowRenameModal(false);
    setSelectedProject(null);
    setNewProjectName('');
  };

  if (projects.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <Ionicons name="images-outline" size={48} color="#666" />
        <Text style={styles.emptyText}>No projects yet</Text>
        <Text style={styles.emptySubtext}>Your saved projects will appear here</Text>
      </View>
    );
  }

  return (
    <>
      <FlatList
        data={projects}
        keyExtractor={item => item.id}
        numColumns={2}
        contentContainerStyle={styles.listContainer}
        columnWrapperStyle={styles.row}
        scrollEnabled={false}
        initialNumToRender={4}
        maxToRenderPerBatch={4}
        windowSize={5}
        removeClippedSubviews={true}
        renderItem={({ item }) => (
          <TouchableOpacity 
            style={styles.projectCard}
            onPress={() => handleOpenProject(item)}
          >
            <Image 
              source={{ uri: item.thumbnailUri || item.uri }} 
              style={styles.projectImage}
              resizeMode="cover"
              fadeDuration={0}
            />
            <TouchableOpacity 
              style={styles.moreIcon}
              onPress={() => handleMorePress(item)}
            >
              <Ionicons name="ellipsis-vertical" size={18} color="#ffffff" />
            </TouchableOpacity>
            <View style={styles.projectInfo}>
              <Text style={styles.projectName} numberOfLines={1}>{item.name}</Text>
              <Text style={styles.projectDate}>{item.date}</Text>
            </View>
          </TouchableOpacity>
        )}
      />

      {/* Options Modal */}
      <Modal
        visible={showOptionsModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowOptionsModal(false)}
      >
        <TouchableWithoutFeedback onPress={() => setShowOptionsModal(false)}>
          <View style={styles.modalOverlay}>
            <TouchableWithoutFeedback>
              <View style={styles.modalContainer}>
                <Text style={styles.modalTitle}>{selectedProject?.name}</Text>
                
                <TouchableOpacity style={styles.modalOption} onPress={() => handleOpenProject(selectedProject!)}>
                  <Ionicons name="open-outline" size={22} color="#ffffff" />
                  <Text style={styles.modalOptionText}>Open</Text>
                </TouchableOpacity>
                
                <TouchableOpacity style={styles.modalOption} onPress={handleRename}>
                  <Ionicons name="pencil-outline" size={22} color="#ffffff" />
                  <Text style={styles.modalOptionText}>Rename</Text>
                </TouchableOpacity>
                
                <TouchableOpacity style={[styles.modalOption, styles.deleteOption]} onPress={handleDelete}>
                  <Ionicons name="trash-outline" size={22} color="#ff4444" />
                  <Text style={[styles.modalOptionText, styles.deleteText]}>Delete</Text>
                </TouchableOpacity>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

      {/* Rename Modal */}
      <Modal
        visible={showRenameModal}
        transparent
        animationType="fade"
        onRequestClose={handleCancelRename}
      >
        <TouchableWithoutFeedback onPress={handleCancelRename}>
          <View style={styles.modalOverlay}>
            <TouchableWithoutFeedback>
              <View style={styles.renameModalContainer}>
                <Text style={styles.renameModalTitle}>Rename Project</Text>
                
                <TextInput
                  style={styles.renameInput}
                  value={newProjectName}
                  onChangeText={setNewProjectName}
                  placeholder="Enter project name"
                  placeholderTextColor="#888"
                  autoFocus
                  selectTextOnFocus
                />
                
                <View style={styles.renameButtonsContainer}>
                  <TouchableOpacity 
                    style={styles.renameCancelButton} 
                    onPress={handleCancelRename}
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
  },
  row: {
    justifyContent: 'space-between',
    marginBottom: 15,
  },
  projectCard: {
    width: ITEM_WIDTH,
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
  },
  projectImage: {
    width: '100%',
    height: 200,
    backgroundColor: '#2a2a2a',
  },
  moreIcon: {
    position: 'absolute',
    top: 10,
    right: 10,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  projectInfo: {
    padding: 12,
    backgroundColor: '#1a1a1a',
  },
  projectName: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '500',
  },
  projectDate: {
    color: '#888',
    fontSize: 11,
    marginTop: 2,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    paddingHorizontal: 20,
  },
  emptyText: {
    color: '#888',
    fontSize: 18,
    fontWeight: '500',
    marginTop: 16,
  },
  emptySubtext: {
    color: '#666',
    fontSize: 14,
    marginTop: 4,
  },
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
