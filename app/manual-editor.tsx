import React, { useState, useRef, useEffect } from 'react';
import {
  Alert,
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  useColorScheme,
  Dimensions,
  Modal,
  TouchableWithoutFeedback,
  Image,
  TextInput,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ProjectService } from '../services/ProjectService';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import Slider from '@react-native-community/slider';
import ViewShot from 'react-native-view-shot';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { useEditor } from '../contexts/EditorContext';
import { useCanvas } from '../contexts/CanvasContext';
import { useCameraFlow } from '../contexts/CameraFlowContext';
import { useDoodle } from '../contexts/DoodleContext';
import ShareButton from '../components/Canvas/ShareButton';
import ZoomableCanvasView from '../components/Canvas/ZoomableCanvasView'; // UPDATED IMPORT
import ManualDoodleCanvas from '../components/Canvas/Manual Editor Tools/ManualDoodleCanvas';
import CropModal from '../components/Canvas/Manual Editor Tools/CropModal';
import ManualTextOverlay, { TextElement } from '../components/Canvas/Manual Editor Tools/ManualTextOverlay';
import ModeToggleSlider from '../components/Canvas/ModeToggleSlider';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

const tools = [
  { id: 'move', name: 'Move', icon: 'open-with' },
  { id: 'crop', name: 'Crop', icon: 'crop' },
  { id: 'brush', name: 'Brush', icon: 'brush' },
  { id: 'eraser', name: 'Eraser', icon: 'auto-fix-off' },
  { id: 'text', name: 'Text', icon: 'text-fields' },
  { id: 'blur', name: 'Blur', icon: 'blur-on' },
  { id: 'clone', name: 'Clone', icon: 'content-copy' },
  { id: 'color', name: 'Color', icon: 'palette' },
];

const bottomTools = [
  { id: 'layers', name: 'Layers', icon: 'layers' },
  { id: 'adjust', name: 'Adjust', icon: 'tune' },
  { id: 'aitools', name: 'AI Tools', icon: 'auto-awesome' },
];

// Color palette options
const colorPalette = [
  '#000000', // Black
  '#FF0000', // Red
  '#00FF00', // Green
  '#0000FF', // Blue
  '#FFFF00', // Yellow
  '#FF00FF', // Magenta
  '#00FFFF', // Cyan
  '#FFA500', // Orange
  '#800080', // Purple
  '#FFFFFF', // White
];

export default function ManualEditorScreen() {
  const colorScheme = useColorScheme();
  const isDarkMode = colorScheme === 'dark';
  const router = useRouter();
  const { imageUri: paramImageUri, projectId, projectName } = useLocalSearchParams<{
    imageUri?: string;
    projectId?: string;
    projectName?: string;
  }>();
  const { 
    canvasImage, 
    referenceImage, 
    setEditorMode, 
    undo, 
    canUndo, 
    clearAllState, 
    setCanvasImage, 
    addToHistory,
    textElements,
    setTextElements
  } = useEditor();
  const { dimensions } = useCanvas();

  const [selectedTool, setSelectedTool] = useState<string | null>(null);
  const [showToolOptions, setShowToolOptions] = useState(false);
  const [toolSize, setToolSize] = useState(25);
  const [toolOpacity, setToolOpacity] = useState(100);
  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [showSaveNameModal, setShowSaveNameModal] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [currentImageUri, setCurrentImageUri] = useState<string | null>(null);
  const [selectedColor, setSelectedColor] = useState<string>('#000000');
  const [showCropModal, setShowCropModal] = useState(false);
  
  // Track current project info
  const [currentProjectId, setCurrentProjectId] = useState<string | undefined>(projectId);
  const [currentProjectName, setCurrentProjectName] = useState<string | undefined>(projectName);

  const isDrawingEnabled = selectedTool === 'brush' || selectedTool === 'eraser';
  const isEraser = selectedTool === 'eraser';
  const isTextToolActive = selectedTool === 'text';

  const canvasRef = useRef<any>(null);

  const { clearCameraFlow } = useCameraFlow();
  const { clearCanvasData } = useCanvas();
  const { clearAllDoodle, capturedCompositeImage, setCapturedCompositeImage, getCurrentPaths } = useDoodle();

  // Load image from DoodleContext or params when entering manual mode
  useEffect(() => {
    console.log('🔄 ManualEditor mounted');
    console.log('  📦 canvasImage:', canvasImage?.substring(0, 50));
    console.log('  📦 capturedCompositeImage:', capturedCompositeImage?.substring(0, 50));
    console.log('  📦 paramImageUri:', paramImageUri?.substring(0, 50));

    // Priority: paramImageUri (from project) > capturedCompositeImage > canvasImage > referenceImage
    if (paramImageUri) {
      console.log('✅ Loading image from project params');
      setCurrentImageUri(paramImageUri);
      setCurrentProjectId(projectId);
      setCurrentProjectName(projectName);
    } else if (capturedCompositeImage) {
      console.log('✅ Loading captured composite image from DoodleContext');
      setCurrentImageUri(capturedCompositeImage);
    } else if (canvasImage) {
      console.log('✅ Loading canvas image from EditorContext');
      setCurrentImageUri(canvasImage);
    } else if (referenceImage) {
      console.log('✅ Loading reference image from EditorContext');
      setCurrentImageUri(referenceImage);
    } else {
      console.log('⚠️ No image available');
      setCurrentImageUri(null);
    }
  }, [capturedCompositeImage, canvasImage, referenceImage, paramImageUri]);

  const hasImage = !!currentImageUri;
  const imageUri = currentImageUri || '';

  const handleToolSelect = (toolId: string) => {
    // Toggle tool if already selected
    if (selectedTool === toolId) {
      setSelectedTool('move');
      setShowToolOptions(false);
      return;
    }

    // Open crop modal if crop tool selected
    if (toolId === 'crop') {
      setSelectedTool(toolId);
      setShowToolOptions(false);
      setShowCropModal(true);
      return;
    }

    // Activate text tool
    if (toolId === 'text') {
      console.log('📝 Text tool activated');
      setSelectedTool(toolId);
      setShowToolOptions(false);
      return;
    }

    setSelectedTool(toolId);
    if (toolId === 'brush' || toolId === 'eraser' || toolId === 'blur') {
      setShowToolOptions(true);
    } else {
      setShowToolOptions(false);
    }
  };

  const handleTextsChange = (texts: TextElement[]) => {
    console.log('📝 Text elements updated:', texts.length);
    setTextElements(texts);
  };

  // Handle crop application
  const handleCropApply = async (crop: { left: number; top: number; right: number; bottom: number }) => {
    if (!currentImageUri) return;

    try {
      console.log('🔪 Applying crop:', crop);

      // Get original image dimensions
      const [widthStr, heightStr] = dimensions?.split(' x ') || ['1080', '1080'];
      const originalWidth = parseInt(widthStr);
      const originalHeight = parseInt(heightStr);

      // Calculate crop region in pixels
      const cropRegion = {
        originX: Math.round(crop.left * originalWidth),
        originY: Math.round(crop.top * originalHeight),
        width: Math.round((crop.right - crop.left) * originalWidth),
        height: Math.round((crop.bottom - crop.top) * originalHeight),
      };

      console.log('📏 Crop region:', cropRegion);

      // Crop the image
      const croppedImage = await manipulateAsync(
        currentImageUri,
        [{ crop: cropRegion }],
        { compress: 1, format: SaveFormat.PNG }
      );

      console.log('✅ Cropped image:', croppedImage.uri);

      // Update state with cropped image
      setCurrentImageUri(croppedImage.uri);
      setCanvasImage(croppedImage.uri);
      addToHistory(croppedImage.uri);
      setCapturedCompositeImage(croppedImage.uri);

      setShowCropModal(false);
      setSelectedTool('move');
    } catch (error) {
      console.error('❌ Error cropping image:', error);
      setShowCropModal(false);
    }
  };

  // Switch to AI mode - capture canvas with drawings first
  const switchToAI = async () => {
    console.log('🔄 Switching to AI mode');

    const currentPaths = getCurrentPaths();
    
    // If there are drawings or text, capture the composite
    if ((currentPaths.length > 0 || textElements.length > 0) && canvasRef.current) {
      try {
        console.log('📸 Capturing canvas with drawings/text before switching');
        
        // Wait a bit for render to complete
        await new Promise(resolve => setTimeout(resolve, 100));
        
        const uri = await canvasRef.current.capture();
        console.log('✅ Captured composite:', uri.substring(0, 50));
        
        setCapturedCompositeImage(uri);
        setCanvasImage(uri);
        addToHistory(uri);
      } catch (error) {
        console.error('❌ Error capturing canvas:', error);
        // Fallback to current image
        if (currentImageUri) {
          setCapturedCompositeImage(currentImageUri);
          setCanvasImage(currentImageUri);
          addToHistory(currentImageUri);
        }
      }
    } else if (currentImageUri) {
      console.log('💾 Saving current image to DoodleContext (no drawings/text)');
      setCapturedCompositeImage(currentImageUri);
      setCanvasImage(currentImageUri);
      addToHistory(currentImageUri);
    }

    setEditorMode('ai');
    // Pass project info when switching to AI mode
    router.push({
      pathname: '/canvas-editor',
      params: {
        projectId: currentProjectId,
        projectName: currentProjectName,
      },
    });
  };

  const getCanvasDimensions = () => {
    if (!dimensions) return { width: screenWidth * 0.7, height: screenHeight * 0.3 };
    const [widthStr, heightStr] = dimensions.split(' x ');
    const width = parseInt(widthStr);
    const height = parseInt(heightStr);
    const maxWidth = screenWidth * 0.9;
    const maxHeight = screenHeight * 0.5;
    const scaleDim = Math.min(maxWidth / width, maxHeight / height, 1);
    return { width: width * scaleDim, height: height * scaleDim };
  };

  const canvasDimensions = getCanvasDimensions();

  // Exit without saving - clear state
  const handleExit = () => {
    clearAllState();
    clearCameraFlow();
    clearCanvasData();
    clearAllDoodle();
    setShowLeaveModal(false);
    router.replace('/home');
  };

  // Save and exit - save project then clear state
  const handleSaveAndExit = () => {
    // If it's a new project (no existing ID), ask for project name first
    if (currentImageUri && !currentProjectId) {
      setShowLeaveModal(false);
      setNewProjectName('');
      setShowSaveNameModal(true);
      return;
    }
    
    // Otherwise, save directly
    performSaveAndExit();
  };

  const performSaveAndExit = async (projectNameOverride?: string) => {
    // Save project if there's an image
    if (currentImageUri) {
      try {
        // Use provided name, current name, or let ProjectService generate one
        const nameToUse = projectNameOverride || currentProjectName;
        
        // Save as project (in-app storage)
        const project = await ProjectService.saveProject(
          currentImageUri,
          nameToUse,
          currentProjectId
        );

        if (project) {
          console.log('✅ Project saved:', project.name);
          // Show different message for existing vs new projects
          if (currentProjectId) {
            Alert.alert('Success', 'Project saved successfully');
          } else {
            Alert.alert('Success', `Project "${project.name}" saved!`);
          }
        } else {
          Alert.alert('Error', 'Failed to save project.');
          return; // Don't leave if save failed
        }
      } catch (error) {
        console.error('Error saving project:', error);
        Alert.alert('Error', 'Failed to save project.');
        return; // Don't leave if save failed
      }
    }

    // Clear state and navigate home
    clearAllState();
    clearCameraFlow();
    clearCanvasData();
    clearAllDoodle();
    setShowLeaveModal(false);
    setShowSaveNameModal(false);
    router.replace('/home');
  };

  const handleConfirmSaveName = () => {
    if (!newProjectName.trim()) {
      Alert.alert('Error', 'Please enter a project name');
      return;
    }
    performSaveAndExit(newProjectName.trim());
  };

  const handleCancelSaveName = () => {
    setShowSaveNameModal(false);
    setNewProjectName('');
  };

  return (
    <SafeAreaView
      style={[styles.container, isDarkMode ? styles.containerDark : styles.containerLight]}
      edges={['top']}
    >
      <StatusBar style={isDarkMode ? 'light' : 'dark'} />

      {/* Top Navigation Bar */}
      <View style={[styles.topBar, isDarkMode ? styles.topBarDark : styles.topBarLight]}>
        <TouchableOpacity
          style={styles.iconButton}
          onPress={() => setShowLeaveModal(true)}
        >
          <MaterialIcons name="arrow-back" size={22} color={isDarkMode ? '#ffffff' : '#000000'} />
        </TouchableOpacity>

        <View style={styles.topBarActions}>
          <ModeToggleSlider
            currentMode="manual"
            onModeChange={(mode) => {
              if (mode === 'ai') {
                switchToAI();
              }
            }}
          />

          <TouchableOpacity
            style={styles.iconButton}
            onPress={undo}
            disabled={!canUndo}
          >
            <MaterialIcons
              name="undo"
              size={18}
              color={canUndo ? (isDarkMode ? '#ffffff' : '#000000') : '#666'}
            />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.iconButton}
            onPress={() => console.log('Redo')}
          >
            <MaterialIcons name="redo" size={18} color={isDarkMode ? '#ffffff' : '#000000'} />
          </TouchableOpacity>

          <ShareButton canvasRef={canvasRef} isDarkMode={isDarkMode} />
        </View>
      </View>

      {/* Canvas Area - UPDATED WITH ZOOMABLE CANVAS VIEW */}
      <View style={styles.canvasContainer}>
        {isDrawingEnabled || isTextToolActive ? (
          // Drawing or Text mode - Zoom DISABLED
          <ZoomableCanvasView
            width={canvasDimensions.width}
            height={canvasDimensions.height}
            isDrawingEnabled={true}
          >
            <ViewShot
              ref={canvasRef}
              options={{ format: 'png', quality: 1 }}
              style={{ 
                width: canvasDimensions.width, 
                height: canvasDimensions.height,
              }}
            >
              {/* Base image */}
              {hasImage ? (
                <Image
                  source={{ uri: imageUri }}
                  style={{
                    width: canvasDimensions.width,
                    height: canvasDimensions.height,
                    borderRadius: 8,
                  }}
                  resizeMode="contain"
                />
              ) : (
                <View style={[styles.emptyCanvas, { 
                  width: canvasDimensions.width, 
                  height: canvasDimensions.height 
                }]}>
                  <Text style={styles.emptyText}>No image loaded</Text>
                </View>
              )}

              {/* Drawing layer */}
              {hasImage && isDrawingEnabled && (
                <View style={{ position: 'absolute', left: 0, top: 0 }}>
                  <ManualDoodleCanvas
                    width={canvasDimensions.width}
                    height={canvasDimensions.height}
                    baseImageUri={imageUri}
                    isDrawingEnabled={isDrawingEnabled}
                    isEraser={isEraser}
                    color={selectedColor}
                    brushSize={toolSize}
                    opacity={toolOpacity}
                  />
                </View>
              )}

              {/* Text layer */}
              {hasImage && isTextToolActive && (
                <ManualTextOverlay
                  enabled={isTextToolActive}
                  canvasWidth={canvasDimensions.width}
                  canvasHeight={canvasDimensions.height}
                  onTextsChange={handleTextsChange}
                  existingTexts={textElements}
                />
              )}
            </ViewShot>
          </ZoomableCanvasView>
        ) : (
          // Normal mode - Zoom ENABLED
          <ZoomableCanvasView
            width={canvasDimensions.width}
            height={canvasDimensions.height}
            isDrawingEnabled={false}
          >
            <ViewShot
              ref={canvasRef}
              options={{ format: 'png', quality: 1 }}
              style={{ 
                width: canvasDimensions.width, 
                height: canvasDimensions.height,
              }}
            >
              {hasImage ? (
                <Image
                  source={{ uri: imageUri }}
                  style={{
                    width: canvasDimensions.width,
                    height: canvasDimensions.height,
                    borderRadius: 8,
                  }}
                  resizeMode="contain"
                />
              ) : (
                <View style={[styles.emptyCanvas, { 
                  width: canvasDimensions.width, 
                  height: canvasDimensions.height 
                }]}>
                  <Text style={styles.emptyText}>No image loaded</Text>
                </View>
              )}
            </ViewShot>
          </ZoomableCanvasView>
        )}
      </View>

      {/* Manual Tools Bottom Section */}
      <View style={[styles.toolsSection, isDarkMode ? styles.toolsSectionDark : styles.toolsSectionLight]}>
        {/* Tool Options Panel */}
        {showToolOptions && (
          <View style={[styles.toolOptions, isDarkMode ? styles.toolOptionsDark : styles.toolOptionsLight]}>
            <View style={styles.toolOptionsHeader}>
              <Text style={[styles.toolOptionsTitle, isDarkMode ? styles.textDark : styles.textLight]}>
                Options
              </Text>
              <TouchableOpacity onPress={() => setShowToolOptions(false)}>
                <MaterialIcons name="close" size={20} color={isDarkMode ? '#ffffff' : '#000000'} />
              </TouchableOpacity>
            </View>

            {/* Color Picker - Only show for brush */}
            {selectedTool === 'brush' && (
              <View style={styles.colorPickerContainer}>
                <Text style={[styles.sliderLabel, isDarkMode ? styles.textDark : styles.textLight]}>
                  Color
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={styles.colorScrollView}
                  contentContainerStyle={styles.colorScrollContent}
                >
                  {colorPalette.map((color, index) => (
                    <TouchableOpacity
                      key={index}
                      style={[
                        styles.colorOption,
                        { backgroundColor: color },
                        selectedColor === color && styles.colorOptionSelected,
                        color === '#FFFFFF' && styles.colorOptionWhite,
                      ]}
                      onPress={() => setSelectedColor(color)}
                    >
                      {selectedColor === color && (
                        <MaterialIcons
                          name="check"
                          size={20}
                          color={color === '#FFFFFF' || color === '#FFFF00' ? '#000000' : '#FFFFFF'}
                        />
                      )}
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}

            <View style={styles.sliderContainer}>
              <View style={styles.sliderHeader}>
                <Text style={[styles.sliderLabel, isDarkMode ? styles.textDark : styles.textLight]}>
                  Size
                </Text>
                <Text style={[styles.sliderValue, isDarkMode ? styles.textDark : styles.textLight]}>
                  {toolSize}px
                </Text>
              </View>
              <Slider
                style={styles.slider}
                minimumValue={5}
                maximumValue={100}
                value={toolSize}
                onValueChange={setToolSize}
                minimumTrackTintColor="#31a8ff"
                maximumTrackTintColor={isDarkMode ? '#404040' : '#d0d0d0'}
                thumbTintColor="#31a8ff"
              />
            </View>

            {selectedTool !== 'text' && selectedTool !== 'crop' && (
              <View style={styles.sliderContainer}>
                <View style={styles.sliderHeader}>
                  <Text style={[styles.sliderLabel, isDarkMode ? styles.textDark : styles.textLight]}>
                    Opacity
                  </Text>
                  <Text style={[styles.sliderValue, isDarkMode ? styles.textDark : styles.textLight]}>
                    {toolOpacity}%
                  </Text>
                </View>
                <Slider
                  style={styles.slider}
                  minimumValue={0}
                  maximumValue={100}
                  value={toolOpacity}
                  onValueChange={setToolOpacity}
                  minimumTrackTintColor="#31a8ff"
                  maximumTrackTintColor={isDarkMode ? '#404040' : '#d0d0d0'}
                  thumbTintColor="#31a8ff"
                />
              </View>
            )}
          </View>
        )}

        {/* Tools Row */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.toolsScroll}
          contentContainerStyle={styles.toolsScrollContent}
        >
          {tools.map((tool) => (
            <TouchableOpacity
              key={tool.id}
              style={styles.toolButton}
              onPress={() => handleToolSelect(tool.id)}
              activeOpacity={0.7}
            >
              <View
                style={[
                  styles.toolIconContainer,
                  selectedTool === tool.id && styles.toolIconContainerActive,
                ]}
              >
                <MaterialIcons
                  name={tool.icon as any}
                  size={24}
                  color={selectedTool === tool.id ? '#ffffff' : (isDarkMode ? '#ffffff' : '#000000')}
                />
              </View>
              <Text
                style={[
                  styles.toolText,
                  isDarkMode ? styles.textDark : styles.textLight,
                ]}
              >
                {tool.name}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Bottom Row Tools */}
        <View
          style={[
            styles.bottomToolsRow,
            isDarkMode ? styles.bottomToolsRowDark : styles.bottomToolsRowLight,
          ]}
        >
          {bottomTools.map((tool) => (
            <TouchableOpacity
              key={tool.id}
              style={styles.bottomTool}
              onPress={() => console.log(tool.name)}
              activeOpacity={0.7}
            >
              <MaterialIcons
                name={tool.icon as any}
                size={24}
                color={isDarkMode ? '#ffffff' : '#000000'}
              />
              <Text style={[styles.bottomToolText, isDarkMode ? styles.textDark : styles.textLight]}>
                {tool.name}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Crop Modal */}
      {hasImage && (
        <CropModal
          visible={showCropModal}
          onClose={() => {
            setShowCropModal(false);
            setSelectedTool('move');
          }}
          onApplyCrop={handleCropApply}
          canvasWidth={canvasDimensions.width}
          canvasHeight={canvasDimensions.height}
          imageUri={imageUri}
        />
      )}

      {/* Leave Modal */}
      <Modal
        visible={showLeaveModal}
        animationType="fade"
        transparent
        onRequestClose={() => setShowLeaveModal(false)}
      >
        <TouchableWithoutFeedback onPress={() => setShowLeaveModal(false)}>
          <View style={styles.modalOverlay}>
            <TouchableWithoutFeedback>
              <View style={[styles.modalContainer, isDarkMode && styles.modalContainerDark]}>
                <TouchableOpacity
                  style={styles.closeButton}
                  onPress={() => setShowLeaveModal(false)}
                >
                  <MaterialIcons name="close" size={24} color={isDarkMode ? '#ffffff' : '#000000'} />
                </TouchableOpacity>

                <Text style={[styles.modalTitle, isDarkMode && styles.modalTitleDark]}>
                  Leave Editor?
                </Text>
                <Text style={[styles.modalMessage, isDarkMode && styles.modalMessageDark]}>
                  Do you want to save your work before leaving?
                </Text>
                <View style={styles.modalButtons}>
                  <TouchableOpacity
                    onPress={handleExit}
                    style={[styles.modalButton, styles.exitButton]}
                  >
                    <Text style={styles.exitButtonText}>Exit</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={handleSaveAndExit}
                    style={[styles.modalButton, styles.saveButton]}
                  >
                    <Text style={styles.saveButtonText}>Save & Exit</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

      {/* Save Project Name Modal */}
      <Modal visible={showSaveNameModal} transparent animationType="fade" onRequestClose={handleCancelSaveName}>
        <TouchableWithoutFeedback onPress={handleCancelSaveName}>
          <View style={styles.saveNameModalOverlay}>
            <TouchableWithoutFeedback>
              <View style={styles.saveNameModal}>
                <Text style={styles.saveNameTitle}>Save Project</Text>
                <Text style={styles.saveNameSubtitle}>Enter a name for your project</Text>
                
                <TextInput
                  style={styles.saveNameInput}
                  value={newProjectName}
                  onChangeText={setNewProjectName}
                  placeholder="Project name"
                  placeholderTextColor="#888"
                  autoFocus
                />
                
                <View style={styles.saveNameButtons}>
                  <TouchableOpacity style={styles.saveNameCancelButton} onPress={handleCancelSaveName}>
                    <Text style={styles.saveNameCancelText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.saveNameConfirmButton} onPress={handleConfirmSaveName}>
                    <Text style={styles.saveNameConfirmText}>Save</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  containerLight: {
    backgroundColor: '#f5f5f5',
  },
  containerDark: {
    backgroundColor: '#000000',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    marginRight: 2,
    marginLeft: 2,
    marginTop: 8,
    borderBottomWidth: 1,
    borderRadius: 50,
  },
  topBarLight: {
    backgroundColor: '#ffffff',
    borderBottomColor: '#e0e0e0',
  },
  topBarDark: {
    backgroundColor: '#1a1a1a',
    borderBottomColor: '#333',
  },
  iconButton: {
    padding: 6,
    borderRadius: 8,
  },
  topBarActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  canvasContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 20,
  },
  emptyCanvas: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 8,
  },
  emptyText: {
    color: '#999',
    fontSize: 16,
  },
  toolsSection: {
    paddingBottom: 8,
  },
  toolsSectionLight: {
    backgroundColor: '#ffffff',
  },
  toolsSectionDark: {
    backgroundColor: '#1a1a1a',
  },
  toolOptions: {
    marginHorizontal: 12,
    marginBottom: 12,
    padding: 16,
    borderRadius: 12,
  },
  toolOptionsLight: {
    backgroundColor: '#f5f5f5',
  },
  toolOptionsDark: {
    backgroundColor: '#2a2a2a',
  },
  toolOptionsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  toolOptionsTitle: {
    fontSize: 14,
    fontWeight: '600',
  },
  colorPickerContainer: {
    marginBottom: 16,
  },
  colorScrollView: {
    marginTop: 8,
  },
  colorScrollContent: {
    paddingVertical: 4,
    gap: 12,
  },
  colorOption: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  colorOptionSelected: {
    borderColor: '#31a8ff',
    borderWidth: 3,
  },
  colorOptionWhite: {
    borderWidth: 1,
    borderColor: '#ccc',
  },
  sliderContainer: {
    marginBottom: 12,
  },
  sliderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  sliderLabel: {
    fontSize: 12,
  },
  sliderValue: {
    fontSize: 12,
    fontWeight: '600',
  },
  slider: {
    width: '100%',
    height: 30,
  },
  toolsScroll: {
    maxHeight: 90,
  },
  toolsScrollContent: {
    paddingHorizontal: 12,
    gap: 12,
    alignItems: 'center',
  },
  toolButton: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 70,
  },
  toolIconContainer: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'transparent',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 4,
  },
  toolIconContainerActive: {
    backgroundColor: '#31a8ff',
    borderRadius: 8,
  },
  toolText: {
    fontSize: 11,
    marginTop: 4,
  },
  bottomToolsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 12,
    borderTopWidth: 1,
  },
  bottomToolsRowLight: {
    borderTopColor: 'rgba(0, 0, 0, 0.1)',
  },
  bottomToolsRowDark: {
    borderTopColor: 'rgba(255, 255, 255, 0.1)',
  },
  bottomTool: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    flex: 1,
  },
  bottomToolText: {
    fontSize: 11,
    marginTop: 4,
  },
  textLight: {
    color: '#1a1a1a',
  },
  textDark: {
    color: '#ffffff',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContainer: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 24,
    width: '85%',
    maxWidth: 400,
    position: 'relative',
  },
  modalContainerDark: {
    backgroundColor: '#1a1a1a',
  },
  closeButton: {
    position: 'absolute',
    top: 16,
    right: 16,
    padding: 4,
    zIndex: 1,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#000000',
    marginBottom: 12,
    marginTop: 8,
  },
  modalTitleDark: {
    color: '#ffffff',
  },
  modalMessage: {
    fontSize: 14,
    color: '#666666',
    marginBottom: 24,
  },
  modalMessageDark: {
    color: '#cccccc',
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  modalButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  exitButton: {
    backgroundColor: '#e84545',
  },
  exitButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
  },
  saveButton: {
    backgroundColor: '#31a8ff',
  },
  saveButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
  },
  saveNameModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  saveNameModal: {
    backgroundColor: '#2a2a2a',
    borderRadius: 16,
    padding: 24,
    width: '85%',
    maxWidth: 360,
  },
  saveNameTitle: {
    color: '#ffffff',
    fontSize: 20,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 8,
  },
  saveNameSubtitle: {
    color: '#888',
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 20,
  },
  saveNameInput: {
    backgroundColor: '#1a1a1a',
    borderRadius: 10,
    padding: 14,
    fontSize: 16,
    color: '#ffffff',
    borderWidth: 1,
    borderColor: '#3a3a3a',
    marginBottom: 20,
  },
  saveNameButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  saveNameCancelButton: {
    flex: 1,
    paddingVertical: 12,
    marginRight: 8,
    borderRadius: 10,
    backgroundColor: '#3a3a3a',
    alignItems: 'center',
  },
  saveNameCancelText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '500',
  },
  saveNameConfirmButton: {
    flex: 1,
    paddingVertical: 12,
    marginLeft: 8,
    borderRadius: 10,
    backgroundColor: '#31a8ff',
    alignItems: 'center',
  },
  saveNameConfirmText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '600',
  },
});