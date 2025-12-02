import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  Alert,
  Dimensions,
  FlatList,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { useEditor } from '../../contexts/EditorContext';
import { Project, ProjectItem, ProjectService } from '../../services/ProjectService';

const { width, height } = Dimensions.get('window');
const ITEM_WIDTH = (width - 100) / 2;

interface PreviousProjectsProps {
  projects: Project[];
  onDelete?: (projectId: string) => void;
  onRefresh?: () => void;
}

export default function PreviousProjects({ projects, onDelete, onRefresh }: PreviousProjectsProps) {
  const router = useRouter();
  const { setEditorMode } = useEditor();

  // Project states
  const [selectedProject, setSelectedProject] = useState<Project | null>(null);
  const [showProjectOptionsModal, setShowProjectOptionsModal] = useState(false);
  const [showRenameProjectModal, setShowRenameProjectModal] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');

  // Project items modal state
  const [showItemsModal, setShowItemsModal] = useState(false);
  const [selectedProjectForItems, setSelectedProjectForItems] = useState<Project | null>(null);

  // Item states
  const [selectedItem, setSelectedItem] = useState<ProjectItem | null>(null);
  const [showItemOptionsModal, setShowItemOptionsModal] = useState(false);
  const [showRenameItemModal, setShowRenameItemModal] = useState(false);
  const [newItemName, setNewItemName] = useState('');

  // Open project folder (show items)
  const handleOpenProject = (project: Project) => {
    if (project.items.length === 0) {
      Alert.alert('Empty Project', 'This project has no items yet.');
      return;
    }
    setSelectedProjectForItems(project);
    setShowItemsModal(true);
  };

  // Open individual item in editor
  const handleOpenItem = (project: Project, item: ProjectItem) => {
    setShowItemsModal(false);
    setEditorMode('ai');
    router.push({
      pathname: '/canvas-editor',
      params: {
        imageUri: item.uri,
        projectId: project.id,
        itemId: item.id,
        projectName: project.name,
        itemName: item.name,
        canvasSize: '1:1',
        dimensions: '1024x1024',
      },
    });
  };

  // Project options
  const handleProjectMorePress = (project: Project) => {
    setSelectedProject(project);
    setShowProjectOptionsModal(true);
  };

  const handleDeleteProject = () => {
    if (!selectedProject) return;

    const itemCount = selectedProject.items.length;
    Alert.alert(
      'Delete Project',
      `Are you sure you want to delete "${selectedProject.name}"${
        itemCount > 0 ? ` and all ${itemCount} item(s) inside` : ''
      }?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            setShowProjectOptionsModal(false);
            if (onDelete) {
              onDelete(selectedProject.id);
            }
            setSelectedProject(null);
          },
        },
      ]
    );
  };

  const handleRenameProject = () => {
    if (!selectedProject) return;
    setShowProjectOptionsModal(false);
    setNewProjectName(selectedProject.name);
    setShowRenameProjectModal(true);
  };

  const handleConfirmRenameProject = async () => {
    if (!selectedProject || !newProjectName.trim()) {
      Alert.alert('Error', 'Please enter a valid project name');
      return;
    }

    const success = await ProjectService.renameProject(
      selectedProject.id,
      newProjectName.trim()
    );

    if (success) {
      setShowRenameProjectModal(false);
      setSelectedProject(null);
      setNewProjectName('');
      if (onRefresh) {
        onRefresh();
      }
    } else {
      Alert.alert('Error', 'Failed to rename project');
    }
  };

  // Item options
  const handleItemMorePress = (item: ProjectItem) => {
    setSelectedItem(item);
    setShowItemOptionsModal(true);
  };

  const handleDeleteItem = () => {
    if (!selectedItem || !selectedProjectForItems) return;

    Alert.alert('Delete Item', `Are you sure you want to delete "${selectedItem.name}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          setShowItemOptionsModal(false);
          const success = await ProjectService.deleteItem(
            selectedProjectForItems.id,
            selectedItem.id
          );
          if (success) {
            // Refresh the project items
            const updatedProject = await ProjectService.getProject(selectedProjectForItems.id);
            if (updatedProject) {
              setSelectedProjectForItems(updatedProject);
              if (updatedProject.items.length === 0) {
                setShowItemsModal(false);
              }
            }
            if (onRefresh) {
              onRefresh();
            }
          }
          setSelectedItem(null);
        },
      },
    ]);
  };

  const handleRenameItem = () => {
    if (!selectedItem) return;
    setShowItemOptionsModal(false);
    setNewItemName(selectedItem.name);
    setShowRenameItemModal(true);
  };

  const handleConfirmRenameItem = async () => {
    if (!selectedItem || !selectedProjectForItems || !newItemName.trim()) {
      Alert.alert('Error', 'Please enter a valid name');
      return;
    }

    const success = await ProjectService.renameItem(
      selectedProjectForItems.id,
      selectedItem.id,
      newItemName.trim()
    );

    if (success) {
      setShowRenameItemModal(false);
      // Refresh project items
      const updatedProject = await ProjectService.getProject(selectedProjectForItems.id);
      if (updatedProject) {
        setSelectedProjectForItems(updatedProject);
      }
      setSelectedItem(null);
      setNewItemName('');
      if (onRefresh) {
        onRefresh();
      }
    } else {
      Alert.alert('Error', 'Failed to rename item');
    }
  };

  if (projects.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <Ionicons name="folder-outline" size={48} color="#666" />
        <Text style={styles.emptyText}>No projects yet</Text>
        <Text style={styles.emptySubtext}>Your saved projects will appear here</Text>
      </View>
    );
  }

  return (
    <>
      <FlatList
        keyboardShouldPersistTaps="handled"
        data={projects}
        keyExtractor={(item) => item.id}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.listContainer}
        initialNumToRender={4}
        maxToRenderPerBatch={4}
        windowSize={5}
        removeClippedSubviews
        decelerationRate="fast"
        snapToAlignment="start"
        renderItem={({ item }) => (
          <TouchableOpacity style={styles.projectCard} onPress={() => handleOpenProject(item)}>
            {item.thumbnailUri ? (
              <Image
                source={{ uri: item.thumbnailUri }}
                style={styles.projectImage}
                resizeMode="cover"
                fadeDuration={0}
                onError={(e) => {
                  console.error('❌ Failed to load project thumbnail:', item.thumbnailUri);
                  console.error('   Error details:', e.nativeEvent.error);
                  console.error('   Project:', item.name, 'ID:', item.id);
                }}
              />
            ) : (
              <View style={[styles.projectImage, styles.emptyProjectImage]}>
                <Ionicons name="folder-open-outline" size={40} color="#555" />
              </View>
            )}

            {/* Item count badge */}
            <View style={styles.itemCountBadge}>
              <MaterialIcons name="layers" size={12} color="#ffffff" />
              <Text style={styles.itemCountText}>{item.itemCount}</Text>
            </View>

            <TouchableOpacity style={styles.moreIcon} onPress={() => handleProjectMorePress(item)}>
              <Ionicons name="ellipsis-vertical" size={18} color="#ffffff" />
            </TouchableOpacity>

            <View style={styles.projectInfo}>
              <Text style={styles.projectName} numberOfLines={1}>
                {item.name}
              </Text>
              <Text style={styles.projectDate}>
                {item.itemCount} {item.itemCount === 1 ? 'item' : 'items'} • {item.date}
              </Text>
            </View>
          </TouchableOpacity>
        )}
      />

      {/* Project Items Modal */}
      <Modal
        visible={showItemsModal}
        animationType="slide"
        onRequestClose={() => setShowItemsModal(false)}
      >
        <View style={styles.itemsModalContainer}>
          {/* Header */}
          <View style={styles.itemsModalHeader}>
            <TouchableOpacity
              style={styles.itemsModalBackButton}
              onPress={() => setShowItemsModal(false)}
            >
              <Ionicons name="arrow-back" size={24} color="#ffffff" />
            </TouchableOpacity>
            <View style={styles.itemsModalTitleContainer}>
              <Text style={styles.itemsModalTitle}>{selectedProjectForItems?.name}</Text>
              <Text style={styles.itemsModalSubtitle}>
                {selectedProjectForItems?.itemCount}{' '}
                {selectedProjectForItems?.itemCount === 1 ? 'item' : 'items'}
              </Text>
            </View>
            <View style={{ width: 40 }} />
          </View>

          {/* Items Grid */}
          <ScrollView
            contentContainerStyle={styles.itemsGrid}
            keyboardShouldPersistTaps="handled"
          >
            {selectedProjectForItems?.items.map((item) => (
              <TouchableOpacity
                key={item.id}
                style={styles.itemCard}
                onPress={() => handleOpenItem(selectedProjectForItems, item)}
              >
                <Image
                  source={{ uri: item.thumbnailUri || item.uri }}
                  style={styles.itemImage}
                  resizeMode="cover"
                  onError={(e) => {
                    console.error('❌ Failed to load item image:', item.thumbnailUri || item.uri);
                    console.error('   Error details:', e.nativeEvent.error);
                    console.error('   Item:', item.name, 'ID:', item.id);
                  }}
                />
                <TouchableOpacity
                  style={styles.itemMoreIcon}
                  onPress={() => handleItemMorePress(item)}
                >
                  <Ionicons name="ellipsis-vertical" size={16} color="#ffffff" />
                </TouchableOpacity>
                <View style={styles.itemInfo}>
                  <Text style={styles.itemName} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={styles.itemDate}>{item.date}</Text>
                </View>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      </Modal>

      {/* Project Options Modal */}
      <Modal
        visible={showProjectOptionsModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowProjectOptionsModal(false)}
      >
        <TouchableWithoutFeedback onPress={() => setShowProjectOptionsModal(false)}>
          <View style={styles.modalOverlay}>
            <TouchableWithoutFeedback>
              <View style={styles.modalContainer}>
                <Text style={styles.modalTitle}>{selectedProject?.name}</Text>

                <TouchableOpacity
                  style={styles.modalOption}
                  onPress={() => {
                    setShowProjectOptionsModal(false);
                    if (selectedProject) handleOpenProject(selectedProject);
                  }}
                >
                  <Ionicons name="folder-open-outline" size={22} color="#ffffff" />
                  <Text style={styles.modalOptionText}>Open</Text>
                </TouchableOpacity>

                <TouchableOpacity style={styles.modalOption} onPress={handleRenameProject}>
                  <Ionicons name="pencil-outline" size={22} color="#ffffff" />
                  <Text style={styles.modalOptionText}>Rename</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.modalOption, styles.deleteOption]}
                  onPress={handleDeleteProject}
                >
                  <Ionicons name="trash-outline" size={22} color="#ff4444" />
                  <Text style={[styles.modalOptionText, styles.deleteText]}>Delete</Text>
                </TouchableOpacity>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

      {/* Item Options Modal */}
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
                <Text style={styles.modalTitle}>{selectedItem?.name}</Text>

                <TouchableOpacity
                  style={styles.modalOption}
                  onPress={() => {
                    setShowItemOptionsModal(false);
                    if (selectedProjectForItems && selectedItem) {
                      handleOpenItem(selectedProjectForItems, selectedItem);
                    }
                  }}
                >
                  <Ionicons name="open-outline" size={22} color="#ffffff" />
                  <Text style={styles.modalOptionText}>Open</Text>
                </TouchableOpacity>

                <TouchableOpacity style={styles.modalOption} onPress={handleRenameItem}>
                  <Ionicons name="pencil-outline" size={22} color="#ffffff" />
                  <Text style={styles.modalOptionText}>Rename</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.modalOption, styles.deleteOption]}
                  onPress={handleDeleteItem}
                >
                  <Ionicons name="trash-outline" size={22} color="#ff4444" />
                  <Text style={[styles.modalOptionText, styles.deleteText]}>Delete</Text>
                </TouchableOpacity>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

      {/* Rename Project Modal */}
      <Modal
        visible={showRenameProjectModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowRenameProjectModal(false)}
      >
        <TouchableWithoutFeedback onPress={() => setShowRenameProjectModal(false)}>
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
                    onPress={() => {
                      setShowRenameProjectModal(false);
                      setNewProjectName('');
                    }}
                  >
                    <Text style={styles.renameCancelButtonText}>Cancel</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.renameConfirmButton}
                    onPress={handleConfirmRenameProject}
                  >
                    <Text style={styles.renameConfirmButtonText}>Rename</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

      {/* Rename Item Modal */}
      <Modal
        visible={showRenameItemModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowRenameItemModal(false)}
      >
        <TouchableWithoutFeedback onPress={() => setShowRenameItemModal(false)}>
          <View style={styles.modalOverlay}>
            <TouchableWithoutFeedback>
              <View style={styles.renameModalContainer}>
                <Text style={styles.renameModalTitle}>Rename Item</Text>

                <TextInput
                  style={styles.renameInput}
                  value={newItemName}
                  onChangeText={setNewItemName}
                  placeholder="Enter item name"
                  placeholderTextColor="#888"
                  autoFocus
                  selectTextOnFocus
                />

                <View style={styles.renameButtonsContainer}>
                  <TouchableOpacity
                    style={styles.renameCancelButton}
                    onPress={() => {
                      setShowRenameItemModal(false);
                      setNewItemName('');
                    }}
                  >
                    <Text style={styles.renameCancelButtonText}>Cancel</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.renameConfirmButton}
                    onPress={handleConfirmRenameItem}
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
    marginRight: 16,
  },
  projectImage: {
    width: '100%',
    height: 160,
    backgroundColor: '#2a2a2a',
  },
  emptyProjectImage: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  itemCountBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    gap: 4,
  },
  itemCountText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '600',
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
    fontSize: 14,
    fontWeight: '600',
  },
  projectDate: {
    color: '#888',
    fontSize: 11,
    marginTop: 4,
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

  // Items Modal
  itemsModalContainer: {
    flex: 1,
    backgroundColor: '#000000',
  },
  itemsModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 16,
    paddingTop: 50,
    borderBottomWidth: 1,
    borderBottomColor: '#2a2a2a',
  },
  itemsModalBackButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  itemsModalTitleContainer: {
    alignItems: 'center',
  },
  itemsModalTitle: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '600',
  },
  itemsModalSubtitle: {
    color: '#888',
    fontSize: 12,
    marginTop: 2,
  },
  itemsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 16,
    gap: 12,
  },
  itemCard: {
    width: (width - 44) / 2,
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    overflow: 'hidden',
  },
  itemImage: {
    width: '100%',
    height: 140,
    backgroundColor: '#2a2a2a',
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
  itemInfo: {
    padding: 10,
  },
  itemName: {
    color: '#ffffff',
    fontSize: 13,
    fontWeight: '500',
  },
  itemDate: {
    color: '#888',
    fontSize: 10,
    marginTop: 2,
  },

  // Modals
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
