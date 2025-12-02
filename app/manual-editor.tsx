import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import Slider from '@react-native-community/slider';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useRef, useState } from 'react';
import {
    Alert,
    Dimensions,
    Image,
    Modal,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    TouchableWithoutFeedback,
    useColorScheme,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import ViewShot from 'react-native-view-shot';
import BlurPenImage, { BlurPathData } from '../components/Canvas/BlurPenImage';
import ColorAdjustmentPanel, { ColorAdjustments, defaultAdjustments } from '../components/Canvas/ColorAdjustmentPanel';
import FilteredImage from '../components/Canvas/FilteredImage';
import CropModal from '../components/Canvas/Manual Editor Tools/CropModal';
import ManualDoodleCanvas from '../components/Canvas/Manual Editor Tools/ManualDoodleCanvas';
import ManualTextOverlay, { TextElement } from '../components/Canvas/Manual Editor Tools/ManualTextOverlay';
import ModeToggleSlider from '../components/Canvas/ModeToggleSlider';
import ShareButton from '../components/Canvas/ShareButton';
import SharpenedImage from '../components/Canvas/SharpenedImage';
import ZoomableCanvasView from '../components/Canvas/ZoomableCanvasView';
import { useCameraFlow } from '../contexts/CameraFlowContext';
import { useCanvas } from '../contexts/CanvasContext';
import { useDoodle } from '../contexts/DoodleContext';
import { useEditor } from '../contexts/EditorContext';
import { useSAM } from '../contexts/SAMContext';
import { Project, ProjectService } from '../services/ProjectService';
import { convertImageToBase64 } from '../utils/imageUtils';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

const tools = [
  { id: 'crop', name: 'Crop', icon: 'crop' },
  { id: 'brush', name: 'Brush', icon: 'brush' },
  { id: 'eraser', name: 'Eraser', icon: 'auto-fix-off' },
  { id: 'text', name: 'Text', icon: 'text-fields' },
  { id: 'blur', name: 'Blur', icon: 'blur-on' },
  { id: 'color', name: 'Color', icon: 'palette' },
  { id: 'sharpen', name: 'Sharpen', icon: 'auto-fix-high' },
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
  const { imageUri: paramImageUri, projectId, projectName, itemId, itemName } = useLocalSearchParams<{
    imageUri?: string;
    projectId?: string;
    projectName?: string;
    itemId?: string;
    itemName?: string;
  }>();
  const {
    canvasImage,
    referenceImage,
    setEditorMode,
    undo,
    redo,
    canUndo,
    canRedo,
    clearAllState,
    setCanvasImage,
    addToHistory,
    textElements,
    setTextElements
  } = useEditor();
  const { dimensions } = useCanvas();

  const [selectedTool, setSelectedTool] = useState<string | null>(null);
  const [showToolOptions, setShowToolOptions] = useState(false);
  // Separate size states for each tool
  const [brushSize, setBrushSize] = useState(5);
  const [eraserSize, setEraserSize] = useState(5);
  const [blurSize, setBlurSize] = useState(15);

  // Blur paths management (similar to doodling)
  const [blurPaths, setBlurPaths] = useState<BlurPathData[]>([]);
  const [blurHistory, setBlurHistory] = useState<BlurPathData[][]>([[]]); // Start with empty array
  const [blurHistoryIndex, setBlurHistoryIndex] = useState(0); // Start at index 0

  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [showProjectSelectModal, setShowProjectSelectModal] = useState(false);
  const [showNewProjectModal, setShowNewProjectModal] = useState(false);
  const [showSaveNameModal, setShowSaveNameModal] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [newItemName, setNewItemName] = useState('');
  const [availableProjects, setAvailableProjects] = useState<Project[]>([]);
  const [selectedSaveProjectId, setSelectedSaveProjectId] = useState<string | null>(null);
  const [currentImageUri, setCurrentImageUri] = useState<string | null>(null);
  const [selectedColor, setSelectedColor] = useState<string>('#000000');
  const [showCropModal, setShowCropModal] = useState(false);
  const [showColorAdjustment, setShowColorAdjustment] = useState(false);
  const [colorAdjustments, setColorAdjustments] = useState<ColorAdjustments>({ ...defaultAdjustments });
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  // Sharpen state
  const [showSharpenUI, setShowSharpenUI] = useState(false);
  const [sharpenAmount, setSharpenAmount] = useState(1.0);
  const [previewSharpenAmount, setPreviewSharpenAmount] = useState<number | null>(null);
  const [originalImageBeforeSharpen, setOriginalImageBeforeSharpen] = useState<string | null>(null);

  // Track current project/item info
  const [currentProjectId, setCurrentProjectId] = useState<string | undefined>(projectId);
  const [currentProjectName, setCurrentProjectName] = useState<string | undefined>(projectName);
  const [currentItemId, setCurrentItemId] = useState<string | undefined>(itemId);
  const [currentItemName, setCurrentItemName] = useState<string | undefined>(itemName);

  const isDrawingEnabled = selectedTool === 'brush' || selectedTool === 'eraser';
  const isEraser = selectedTool === 'eraser';
  const isBlurEnabled = selectedTool === 'blur';
  const isTextToolActive = selectedTool === 'text';

  // Get current tool's size and setter
  const getCurrentToolSize = () => {
    if (selectedTool === 'brush') return brushSize;
    if (selectedTool === 'eraser') return eraserSize;
    if (selectedTool === 'blur') return blurSize;
    return 5;
  };

  const getCurrentToolSizeSetter = () => {
    if (selectedTool === 'brush') return setBrushSize;
    if (selectedTool === 'eraser') return setEraserSize;
    if (selectedTool === 'blur') return setBlurSize;
    return setBrushSize;
  };
  const [isTextEditorOpen, setIsTextEditorOpen] = useState(false);

  const [topBarHeight, setTopBarHeight] = useState(0);
  const [bottomBarHeight, setBottomBarHeight] = useState(0);

  const canvasRef = useRef<any>(null);

  const { clearCameraFlow } = useCameraFlow();
  const { clearCanvasData } = useCanvas();
  const { clearAllDoodle, capturedCompositeImage, setCapturedCompositeImage, getCurrentPaths, undoDoodle, canUndoDoodle, redoDoodle, canRedoDoodle, addDoodle } = useDoodle();
  const sam = useSAM();

  // Track if we're currently undoing to prevent auto-capture
  const isUndoingRef = useRef(false);

  // Debug: Monitor blur paths changes
  useEffect(() => {
    console.log('🔵 blurPaths state changed:', blurPaths.length, 'paths');
  }, [blurPaths]);

  // Debug: Monitor blur history changes
  useEffect(() => {
    console.log('📚 blurHistory changed - Length:', blurHistory.length, 'Index:', blurHistoryIndex);
  }, [blurHistory, blurHistoryIndex]);

  // Load image from DoodleContext or params when entering manual mode
  useEffect(() => {
    console.log('🔄 ManualEditor mounted');
    console.log('  📦 canvasImage:', canvasImage?.substring(0, 50));
    console.log('  📦 capturedCompositeImage:', capturedCompositeImage?.substring(0, 50));
    console.log('  📦 paramImageUri:', paramImageUri?.substring(0, 50));

    let initialImage: string | null = null;

    // Priority: paramImageUri (from project) > capturedCompositeImage > canvasImage > referenceImage
    if (paramImageUri) {
      // console.log('✅ Loading image from project params');
      initialImage = paramImageUri;
      setCurrentProjectId(projectId);
      setCurrentProjectName(projectName);
      setCurrentItemId(itemId);
      setCurrentItemName(itemName);
    } else if (capturedCompositeImage) {
      // console.log('✅ Loading captured composite image from DoodleContext');
      initialImage = capturedCompositeImage;
    } else if (canvasImage) {
      // console.log('✅ Loading canvas image from EditorContext');
      initialImage = canvasImage;
    } else if (referenceImage) {
      // console.log('✅ Loading ence image from EditorContext');
      initialImage = referenceImage;
    } else {
      console.log('⚠️ No image available');
    }

    if (initialImage) {
      setCurrentImageUri(initialImage);
      // Add initial image to history if not already there
      addToHistory(initialImage);
      // trigger SAM masks in background
      (async () => {
        try {
          console.log('🔎 Manual editor: Image changed, resetting SAM');
          sam.resetForNewImage();

          const b64 = await convertImageToBase64(initialImage);
          await sam.fetchMasksForImage(b64);
          console.log('✅ SAM masks fetched for manual editor');
        } catch (err) {
          console.error('❌ SAM fetch error (manual):', err);
        }
      })();
    }
  }, [capturedCompositeImage, canvasImage, referenceImage, paramImageUri]);

  // Sync currentImageUri when canvasImage changes (e.g., after undo)
  useEffect(() => {
    if (canvasImage && canvasImage !== currentImageUri) {
      console.log('🔄 Syncing currentImageUri with canvasImage');
      setCurrentImageUri(canvasImage);
    }
  }, [canvasImage]);

  // Initialize blank canvas when entering manual mode without an image
  useEffect(() => {
    const initializeBlankCanvas = async () => {
      // Check if we need to initialize a blank canvas
      const needsBlankCanvas =
        !currentImageUri &&
        !capturedCompositeImage &&
        !canvasImage &&
        !referenceImage &&
        !paramImageUri &&
        dimensions;

      if (needsBlankCanvas) {
        try {
          console.log('📄 [Manual] Initializing blank canvas with dimensions:', dimensions);
          const { generateBlankCanvas } = await import('../utils/imageUtils');
          const blankCanvasUri = await generateBlankCanvas(dimensions);

          console.log('✅ [Manual] Blank canvas initialized:', blankCanvasUri.substring(0, 50));
          setCurrentImageUri(blankCanvasUri);
          setCanvasImage(blankCanvasUri);
          addToHistory(blankCanvasUri);
        } catch (error) {
          console.error('❌ [Manual] Failed to initialize blank canvas:', error);
        }
      }
    };

    // Small delay to ensure all context values are settled
    const timer = setTimeout(() => {
      initializeBlankCanvas();
    }, 100);

    return () => clearTimeout(timer);
  }, [dimensions, currentImageUri, capturedCompositeImage, canvasImage, referenceImage, paramImageUri]);

  const hasImage = !!currentImageUri;
  const imageUri = currentImageUri || '';

  const handleToolSelect = (toolId: string) => {
    // Close any open modals/panels from previous tools
    setShowCropModal(false);
    setShowColorAdjustment(false);
    setShowToolOptions(false);

    // Toggle tool if already selected
    if (selectedTool === toolId) {
      setSelectedTool('move');
      return;
    }

    // Open crop modal if crop tool selected
    if (toolId === 'crop') {
      setSelectedTool(toolId);
      setShowCropModal(true);
      return;
    }

    // Activate text tool
    if (toolId === 'text') {
      console.log('📝 Text tool activated');
      setSelectedTool(toolId);
      return;
    }

    // Open color adjustment panel
    if (toolId === 'color') {
      console.log('🎨 Color adjustment tool activated');
      setSelectedTool(toolId);
      setShowColorAdjustment(true);
      return;
    }

    // Open sharpen UI
    if (toolId === 'sharpen') {
      console.log('✨ Sharpen tool activated');
      setSelectedTool(toolId);
      if (currentImageUri) {
        setOriginalImageBeforeSharpen(currentImageUri);
      }
      setShowSharpenUI(true);
      setSharpenAmount(1.0);
      setPreviewSharpenAmount(1.0);
      return;
    }

    setSelectedTool(toolId);
    if (toolId === 'brush' || toolId === 'eraser' || toolId === 'blur') {
      setShowToolOptions(true);
    }
  };

  const handleTextsChange = (texts: TextElement[]) => {
    console.log('📝 Text elements updated:', texts.length);
    setTextElements(texts);
  };

  // Capture canvas as snapshot for history
  const captureCanvasSnapshot = async () => {
    if (!canvasRef.current || isUndoingRef.current) return;

    try {
      console.log('📸 Capturing canvas snapshot');
      await new Promise(resolve => setTimeout(resolve, 100));
      const uri = await canvasRef.current.capture();
      console.log('✅ Snapshot captured');
      addToHistory(uri);
      setCurrentImageUri(uri);
      setCanvasImage(uri);
      setCapturedCompositeImage(uri);
    } catch (error) {
      console.error('❌ Error capturing snapshot:', error);
    }
  };

  // Blur paths change handler
  const handleBlurPathsChange = (newPaths: BlurPathData[]) => {
    // console.log('🟦 Blur paths changed:', newPaths.length, 'Current index:', blurHistoryIndex);

    setBlurPaths(newPaths);

    // Add to blur history for undo/redo
    const newHistory = blurHistory.slice(0, blurHistoryIndex + 1);
    newHistory.push(newPaths);
    console.log('📚 New blur history length:', newHistory.length, 'New index:', newHistory.length - 1);
    setBlurHistory(newHistory);
    setBlurHistoryIndex(newHistory.length - 1);
  };

  // Blur undo
  const undoBlur = () => {
    if (blurHistoryIndex > 0) {
      const newIndex = blurHistoryIndex - 1;
      const pathsAtIndex = blurHistory[newIndex];
      console.log('🔙 Undoing blur from index', blurHistoryIndex, 'to', newIndex, '- Paths:', pathsAtIndex.length);
      setBlurHistoryIndex(newIndex);
      setBlurPaths(pathsAtIndex);
      return true;
    }
    console.warn('⚠️ Cannot undo blur - already at start');
    return false;
  };

  // Blur redo
  const redoBlur = () => {
    if (blurHistoryIndex < blurHistory.length - 1) {
      const newIndex = blurHistoryIndex + 1;
      const pathsAtIndex = blurHistory[newIndex];
      console.log('🔜 Redoing blur from index', blurHistoryIndex, 'to', newIndex, '- Paths:', pathsAtIndex.length);
      setBlurHistoryIndex(newIndex);
      setBlurPaths(pathsAtIndex);
      return true;
    }
    console.warn('⚠️ Cannot redo blur - already at end');
    return false;
  };

  const canUndoBlur = blurHistoryIndex > 0;
  const canRedoBlur = blurHistoryIndex < blurHistory.length - 1;

  // Unified undo handler - works across drawing and image edits
  const handleUndo = async () => {
    console.log('🔙 Undo triggered - canUndo:', canUndo, 'canUndoDoodle:', canUndoDoodle, 'canUndoBlur:', canUndoBlur);
    isUndoingRef.current = true;

    // Prioritize blur undo if we have blur history
    if (canUndoBlur) {
      console.log('🔙 Undoing blur stroke');
      undoBlur();
    } else if (canUndoDoodle) {
      console.log('🔙 Undoing drawing stroke (works across modes)');
      undoDoodle();
      // The canvas will automatically re-render with the previous paths
    } else if (canUndo) {
      // Fall back to image history undo (for crop, color adjustments, text snapshots, AI operations)
      console.log('🔙 Undoing from image history');
      undo();
      // currentImageUri will be synced via useEffect when canvasImage updates
    } else {
      console.log('⚠️ Nothing to undo');
    }

    setTimeout(() => {
      isUndoingRef.current = false;
    }, 200);
  };

  // Unified redo handler - works across drawing and image edits
  const handleRedo = async () => {
    console.log('🔜 Redo triggered - canRedo:', canRedo, 'canRedoDoodle:', canRedoDoodle, 'canRedoBlur:', canRedoBlur);

    // Prioritize blur redo if available
    if (canRedoBlur) {
      console.log('🔜 Redoing blur stroke');
      redoBlur();
    } else if (canRedoDoodle) {
      console.log('🔜 Redoing drawing stroke (works across modes)');
      redoDoodle();
      // The canvas will automatically re-render with the next paths
    } else if (canRedo) {
      // Fall back to image history redo (for crop, color adjustments, AI operations)
      console.log('🔜 Redoing from image history');
      redo();
      // currentImageUri will be synced via useEffect when canvasImage updates
    } else {
      console.log('⚠️ Nothing to redo');
    }
  };

  // Handle color adjustment preview
  const handleColorPreview = (adjustments: ColorAdjustments) => {
    setColorAdjustments(adjustments);
    // Preview is handled by the overlay filter in the image display
  };

  // Handle color adjustment application
  const handleColorAdjustmentApply = async (adjustments: ColorAdjustments) => {
    if (!currentImageUri) return;

    try {
      console.log('🎨 Applying color adjustments:', adjustments);

      // For now, we'll capture the canvas with the filter overlay applied
      // This is a workaround since full pixel manipulation requires native/webview
      if (canvasRef.current) {
        await new Promise(resolve => setTimeout(resolve, 100));
        const uri = await canvasRef.current.capture();
        console.log('✅ Captured adjusted image:', uri.substring(0, 50));

        setCurrentImageUri(uri);
        setCanvasImage(uri);
        addToHistory(uri);
        setCapturedCompositeImage(uri);
      }

      setShowColorAdjustment(false);
      setColorAdjustments({ ...defaultAdjustments });
    } catch (error) {
      console.error('❌ Error applying color adjustments:', error);
      setShowColorAdjustment(false);
    }
  };

  // Handle sharpen apply
  const handleApplySharpen = async () => {
    if (!currentImageUri || !canvasRef.current) {
      console.warn('⚠️ No image to sharpen');
      return;
    }

    console.log('✨ Applying sharpen with amount:', sharpenAmount);

    try {
      // Capture the current canvas with sharpen effect applied
      const viewShotRef = canvasRef.current;
      if (viewShotRef && viewShotRef.capture) {
        const uri = await viewShotRef.capture();
        if (uri) {
          // Add to history for undo/redo
          addToHistory(uri);
          setCurrentImageUri(uri);
          setCanvasImage(uri);
          setCapturedCompositeImage(uri);
          console.log('✅ Sharpen applied successfully');
        }
      }
    } catch (error: any) {
      console.error('❌ Error applying sharpen:', error);
    } finally {
      setShowSharpenUI(false);
      setPreviewSharpenAmount(null);
      setSharpenAmount(1.0);
      setOriginalImageBeforeSharpen(null);
      setSelectedTool('move');
    }
  };

  // Handle sharpen cancel
  const handleCancelSharpen = () => {
    console.log('❌ Sharpen cancelled');
    setShowSharpenUI(false);
    setPreviewSharpenAmount(null);
    setSharpenAmount(1.0);
    setOriginalImageBeforeSharpen(null);
    setSelectedTool('move');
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

    // If there are drawings, text, or blur paths, capture the composite
    if ((currentPaths.length > 0 || textElements.length > 0 || blurPaths.length > 0) && canvasRef.current) {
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
        itemId: currentItemId,
        itemName: currentItemName,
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

  // Save and exit - save project then clear statie
  const handleAddToProjects = async () => {
    // If editing an existing item, save directly
    if (currentImageUri && currentProjectId && currentItemId) {
      performSaveAndExit(currentProjectId, currentItemId);
      return;
    }

    // on clicking save, just save locally

    // For new items, show project selection
    if (currentImageUri) {
      setShowLeaveModal(false);
      const projects = await ProjectService.getProjects();
      setAvailableProjects(projects);
      setSelectedSaveProjectId(null);
      setNewProjectName('');
      setNewItemName('');
      setShowProjectSelectModal(true);
    }
  };

  const handleSelectProject = (projectId: string) => {
    setSelectedSaveProjectId(projectId);
    setShowProjectSelectModal(false);
    setNewItemName('');
    setShowSaveNameModal(true);
  };

  const handleCreateNewProject = () => {
    setShowProjectSelectModal(false);
    setNewProjectName('');
    setShowNewProjectModal(true);
  };

  const handleConfirmNewProject = async () => {
    if (!newProjectName.trim()) {
      Alert.alert('Error', 'Please enter a project name');
      return;
    }

    const newProject = await ProjectService.createProject(newProjectName.trim());
    if (newProject) {
      setSelectedSaveProjectId(newProject.id);
      setShowNewProjectModal(false);
      setNewItemName('');
      setShowSaveNameModal(true);
    } else {
      Alert.alert('Error', 'Failed to create project');
    }
  };

  const handleConfirmSaveName = () => {
    if (!newItemName.trim()) {
      Alert.alert('Error', 'Please enter a name for your edit');
      return;
    }
    if (!selectedSaveProjectId) {
      Alert.alert('Error', 'Please select a project');
      return;
    }
    performSaveAndExit(selectedSaveProjectId, undefined, newItemName.trim());
  };

  const performSaveAndExit = async (projectId?: string, itemId?: string, itemNameOverride?: string) => {
    if (currentImageUri) {
      try {
        console.log('💾 Saving project from Manual mode...');
        const targetProjectId = projectId || currentProjectId;
        const targetItemId = itemId || currentItemId;
        const nameToUse = itemNameOverride || currentItemName;

        console.log('Project ID:', targetProjectId, 'Item ID:', targetItemId, 'Name:', nameToUse);

        const result = await ProjectService.saveProject(
          currentImageUri,
          nameToUse,
          targetProjectId,
          targetItemId
        );

        if (result) {
          console.log('✅ Project saved:', result.item.name, 'in project:', result.project.name);
          if (targetItemId) {
            Alert.alert('Success', 'Saved successfully');
          } else {
            Alert.alert('Success', `"${result.item.name}" saved to ${result.project.name}!`);
          }
        } else {
          console.error('❌ Failed to save project');
          Alert.alert('Error', 'Failed to save.');
          return;
        }
      } catch (error) {
        console.error('❌ Error saving project:', error);
        Alert.alert('Error', 'Failed to save.');
        return;
      }
    } else {
      console.log('⚠️ No image to save');
    }

    clearAllState();
    clearCameraFlow();
    clearCanvasData();
    clearAllDoodle();
    setShowLeaveModal(false);
    setShowProjectSelectModal(false);
    setShowNewProjectModal(false);
    setShowSaveNameModal(false);
    router.replace('/home');
  };

  const handleCancelSave = () => {
    setShowProjectSelectModal(false);
    setShowNewProjectModal(false);
    setShowSaveNameModal(false);
    setNewProjectName('');
    setNewItemName('');
    setSelectedSaveProjectId(null);
  };

  return (
    <SafeAreaView
      style={[styles.container, isDarkMode ? styles.containerDark : styles.containerLight]}
      edges={['top']}
    >
      <StatusBar style={isDarkMode ? 'light' : 'dark'} />

      {/* Top Navigation Bar */}
      {!isTextEditorOpen && (
        <View
          style={[styles.topBar, isDarkMode ? styles.topBarDark : styles.topBarLight]}
          onLayout={(event) => {
            const height = event.nativeEvent.layout.height;
            setTopBarHeight(height);
          }}
        >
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
              onPress={handleUndo}
              disabled={!canUndo && !canUndoDoodle && !canUndoBlur}
            >
              <MaterialIcons
                name="undo"
                size={18}
                color={(canUndo || canUndoDoodle || canUndoBlur) ? (isDarkMode ? '#ffffff' : '#000000') : '#666'}
              />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.iconButton}
              onPress={handleRedo}
              disabled={!canRedo && !canRedoDoodle && !canRedoBlur}
            >
              <MaterialIcons
                name="redo"
                size={18}
                color={(canRedo || canRedoDoodle || canRedoBlur) ? (isDarkMode ? '#ffffff' : '#000000') : '#666'}
              />
            </TouchableOpacity>

            <ShareButton canvasRef={canvasRef} isDarkMode={isDarkMode} />
          </View>
        </View>
      )}

      {/* Canvas Area - UPDATED WITH ZOOMABLE CANVAS VIEW */}
      <View
        style={[
          styles.canvasContainer,
          {
            justifyContent: topBarHeight > 0 && bottomBarHeight > 0 ? 'flex-start' : 'center',
            paddingTop: topBarHeight > 0 && bottomBarHeight > 0 ? (screenHeight - topBarHeight - bottomBarHeight - canvasDimensions.height) / 2 : 0,
          }
        ]}
      >
        {isDrawingEnabled || isTextToolActive || isBlurEnabled ? (
          // Drawing, Blur, or Text mode - Zoom DISABLED
          <View style={{ position: 'relative' }}>
            {/* Text Tool Hint */}
            {isTextToolActive && hasImage && !isTextEditorOpen && (
              <View style={styles.textToolHint}>
                <Text style={styles.textToolHintText}>Tap on the image to add text</Text>
              </View>
            )}
            <ZoomableCanvasView
              width={canvasDimensions.width}
              height={canvasDimensions.height}
              isDrawingEnabled={true}
              hideZoomIndicator={isTextEditorOpen}
            >
              <ViewShot
                ref={canvasRef}
                options={{ format: 'png', quality: 1 }}
                style={{
                  width: canvasDimensions.width,
                  height: canvasDimensions.height,
                  backgroundColor: 'transparent',
                }}
              >
                {/* Base image */}
                {hasImage ? (
                  showSharpenUI && previewSharpenAmount !== null ? (
                    <SharpenedImage
                      imageUri={imageUri}
                      amount={previewSharpenAmount}
                      width={canvasDimensions.width}
                      height={canvasDimensions.height}
                    />
                  ) : showColorAdjustment ? (
                    <FilteredImage
                      uri={imageUri}
                      width={canvasDimensions.width}
                      height={canvasDimensions.height}
                      adjustments={colorAdjustments}
                      resizeMode="contain"
                      style={{ borderRadius: 8 }}
                    />
                  ) : (
                    <Image
                      source={{ uri: imageUri }}
                      style={{
                        width: canvasDimensions.width,
                        height: canvasDimensions.height,
                        borderRadius: 8,
                      }}
                      resizeMode="contain"
                    />
                  )
                ) : (
                  <View style={[styles.emptyCanvas, {
                    width: canvasDimensions.width,
                    height: canvasDimensions.height
                  }]}>
                    {/* <Text style={styles.emptyText}>No image loaded</Text> */}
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
                      brushSize={isEraser ? eraserSize : brushSize}
                    />
                  </View>
                )}

                {/* Blur layer - always render to persist blur strokes */}
                {hasImage && (
                  <View
                    style={{ position: 'absolute', left: 0, top: 0 }}
                    pointerEvents={isBlurEnabled ? 'auto' : 'none'}
                  >
                    <BlurPenImage
                      imageUri={imageUri}
                      width={canvasDimensions.width}
                      height={canvasDimensions.height}
                      penSize={blurSize}
                      blurAmount={6}
                      isActive={isBlurEnabled}
                      existingPaths={blurPaths}
                      onPathsChange={handleBlurPathsChange}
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
                    onTextEditorStateChange={setIsTextEditorOpen}
                  />
                )}
              </ViewShot>
            </ZoomableCanvasView>
          </View>
        ) : (
          // Normal mode - Zoom ENABLED
          <View style={{ position: 'relative' }}>
            {/* Text Tool Hint */}
            {isTextToolActive && hasImage && !isTextEditorOpen && (
              <View style={styles.textToolHint}>
                <Text style={styles.textToolHintText}>Tap on the image to add text</Text>
              </View>
            )}
            <ZoomableCanvasView
              width={canvasDimensions.width}
              height={canvasDimensions.height}
              isDrawingEnabled={false}
              hideZoomIndicator={isTextEditorOpen}
            >
              <ViewShot
                ref={canvasRef}
                options={{ format: 'png', quality: 1 }}
                style={{
                  width: canvasDimensions.width,
                  height: canvasDimensions.height,
                  backgroundColor: 'transparent',
                }}
              >
                {hasImage ? (
                  showSharpenUI && previewSharpenAmount !== null ? (
                    <SharpenedImage
                      imageUri={imageUri}
                      amount={previewSharpenAmount}
                      width={canvasDimensions.width}
                      height={canvasDimensions.height}
                    />
                  ) : showColorAdjustment ? (
                    <FilteredImage
                      uri={imageUri}
                      width={canvasDimensions.width}
                      height={canvasDimensions.height}
                      adjustments={colorAdjustments}
                      resizeMode="contain"
                      style={{ borderRadius: 8 }}
                    />
                  ) : (
                    <Image
                      source={{ uri: imageUri }}
                      style={{
                        width: canvasDimensions.width,
                        height: canvasDimensions.height,
                        borderRadius: 8,
                      }}
                      resizeMode="contain"
                    />
                  )
                ) : (
                  <View style={[styles.emptyCanvas, {
                    width: canvasDimensions.width,
                    height: canvasDimensions.height
                  }]}>
                    {/* <Text style={styles.emptyText}>No image loaded</Text> */}
                  </View>
                )}
              </ViewShot>
            </ZoomableCanvasView>
          </View>
        )}
      </View>

      {/* Manual Tools Bottom Section */}
      {!isTextEditorOpen && (
        <View
          style={[styles.toolsSection, isDarkMode ? styles.toolsSectionDark : styles.toolsSectionLight]}
          onLayout={(event) => {
            const height = event.nativeEvent.layout.height;
            setBottomBarHeight(height);
          }}
        >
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
                    keyboardShouldPersistTaps="handled"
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
                            size={12}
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
                    {getCurrentToolSize()}px
                  </Text>
                </View>
                <Slider
                  style={styles.slider}
                  minimumValue={selectedTool === 'blur' ? 10 : 2}
                  maximumValue={selectedTool === 'blur' ? 25 : 10}
                  step={1}
                  value={getCurrentToolSize()}
                  onValueChange={getCurrentToolSizeSetter()}
                  minimumTrackTintColor="#31a8ff"
                  maximumTrackTintColor={isDarkMode ? '#404040' : '#d0d0d0'}
                  thumbTintColor="#31a8ff"
                />
              </View>

            </View>
          )}

          {/* Tools Row */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.toolsScroll}
            contentContainerStyle={styles.toolsScrollContent}
            keyboardShouldPersistTaps="handled"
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

        </View>
      )}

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

      {/* Color Adjustment Panel */}
      {hasImage && (
        <ColorAdjustmentPanel
          visible={showColorAdjustment}
          onClose={() => {
            setShowColorAdjustment(false);
            setColorAdjustments({ ...defaultAdjustments });
            setSelectedTool(null);
          }}
          onApply={handleColorAdjustmentApply}
          onPreview={handleColorPreview}
          imageUri={currentImageUri}
        />
      )}

      {/* Sharpen UI */}
      {showSharpenUI && (
        <Modal
          visible={showSharpenUI}
          animationType="fade"
          transparent
          onRequestClose={handleCancelSharpen}
        >
          <TouchableWithoutFeedback onPress={handleCancelSharpen}>
            <View style={styles.sharpenOverlay}>
              <TouchableWithoutFeedback>
                <View style={styles.sharpenUIContainer}>
                  <View style={styles.sharpenHeader}>
                    <TouchableOpacity onPress={handleCancelSharpen} style={styles.sharpenCloseButton}>
                      <MaterialIcons name="close" size={24} color="#ffffff" />
                    </TouchableOpacity>
                    <Text style={styles.sharpenTitle}>Sharpen</Text>
                    <View style={styles.sharpenActions}>
                      <TouchableOpacity onPress={handleApplySharpen} style={styles.sharpenActionButton}>
                        <MaterialIcons name="check" size={24} color="#31a8ff" />
                      </TouchableOpacity>
                    </View>
                  </View>
                  <View style={styles.sharpenSliderContainer}>
                    <Text style={styles.sharpenLabel}>Amount: {sharpenAmount.toFixed(1)}</Text>
                    <Slider
                      style={styles.sharpenSlider}
                      minimumValue={0}
                      maximumValue={3}
                      value={sharpenAmount}
                      onValueChange={(value) => {
                        console.log('📊 Sharpen slider changed to:', value);
                        setSharpenAmount(value);
                        setPreviewSharpenAmount(value);
                      }}
                      minimumTrackTintColor="#31a8ff"
                      maximumTrackTintColor="#555555"
                      thumbTintColor="#31a8ff"
                    />
                    <View style={styles.sharpenLabelsRow}>
                      <Text style={styles.sharpenSliderLabel}>0</Text>
                      <Text style={styles.sharpenSliderLabel}>3</Text>
                    </View>
                  </View>
                </View>
              </TouchableWithoutFeedback>
            </View>
          </TouchableWithoutFeedback>
        </Modal>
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
                <TouchableOpacity
                  onPress={handleAddToProjects}
                  style={[styles.saveNameInput, styles.addToProjectButton]}
                  activeOpacity={0.85}
                >
                  <Text style={styles.saveButtonText}>Add To Project</Text>
                </TouchableOpacity>
                <TextInput
                  style={styles.saveNameInput}
                  value={newItemName}
                  onChangeText={setNewItemName}
                  placeholder="name"
                  placeholderTextColor="#888"
                />
                <View style={styles.modalButtons}>
                  <TouchableOpacity
                    onPress={handleExit}
                    style={[styles.modalButton, styles.exitButton]}
                  >
                    <Text style={styles.exitButtonText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={handleAddToProjects}
                    style={[styles.modalButton, styles.saveButton]}
                  >
                    <Text style={styles.saveButtonText}>Save</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

      {/* Project Selection Modal */}
      <Modal visible={showProjectSelectModal} transparent animationType="fade" onRequestClose={handleCancelSave}>
        <TouchableWithoutFeedback onPress={handleCancelSave}>
          <View style={styles.saveNameModalOverlay}>
            <TouchableWithoutFeedback>
              <View style={styles.projectSelectModal}>
                <Text style={styles.saveNameTitle}>Save to Project</Text>
                <Text style={styles.saveNameSubtitle}>Choose a project or create a new one</Text>

                <ScrollView style={styles.projectList} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                  <TouchableOpacity
                    style={styles.createProjectOption}
                    onPress={handleCreateNewProject}
                  >
                    <View style={styles.createProjectIcon}>
                      <MaterialIcons name="add" size={24} color="#31a8ff" />
                    </View>
                    <Text style={styles.createProjectText}>Create New Project</Text>
                  </TouchableOpacity>

                  {availableProjects.map((project) => (
                    <TouchableOpacity
                      key={project.id}
                      style={styles.projectOption}
                      onPress={() => handleSelectProject(project.id)}
                    >
                      {project.thumbnailUri ? (
                        <Image
                          source={{ uri: project.thumbnailUri }}
                          style={styles.projectOptionThumbnail}
                        />
                      ) : (
                        <View style={[styles.projectOptionThumbnail, styles.projectOptionPlaceholder]}>
                          <Ionicons name="folder-outline" size={20} color="#666" />
                        </View>
                      )}
                      <View style={styles.projectOptionInfo}>
                        <Text style={styles.projectOptionName} numberOfLines={1}>{project.name}</Text>
                        <Text style={styles.projectOptionCount}>
                          {project.itemCount} {project.itemCount === 1 ? 'item' : 'items'}
                        </Text>
                      </View>
                      <MaterialIcons name="chevron-right" size={24} color="#666" />
                    </TouchableOpacity>
                  ))}

                  {availableProjects.length === 0 && (
                    <Text style={styles.noProjectsText}>No projects yet. Create your first one!</Text>
                  )}
                </ScrollView>

                <TouchableOpacity style={styles.cancelButton} onPress={handleCancelSave}>
                  <Text style={styles.cancelButtonText}>Cancel</Text>
                </TouchableOpacity>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

      {/* New Project Name Modal */}
      <Modal visible={showNewProjectModal} transparent animationType="fade" onRequestClose={handleCancelSave}>
        <TouchableWithoutFeedback onPress={handleCancelSave}>
          <View style={styles.saveNameModalOverlay}>
            <TouchableWithoutFeedback>
              <View style={styles.saveNameModal}>
                <Text style={styles.saveNameTitle}>New Project</Text>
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
                  <TouchableOpacity style={styles.saveNameCancelButton} onPress={handleCancelSave}>
                    <Text style={styles.saveNameCancelText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.saveNameConfirmButton} onPress={handleConfirmNewProject}>
                    <Text style={styles.saveNameConfirmText}>Create</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

      {/* Save Item Name Modal */}
      <Modal visible={showSaveNameModal} transparent animationType="fade" onRequestClose={handleCancelSave}>
        <TouchableWithoutFeedback onPress={handleCancelSave}>
          <View style={styles.saveNameModalOverlay}>
            <TouchableWithoutFeedback>
              <View style={styles.saveNameModal}>
                <Text style={styles.saveNameTitle}>Name Your Edit</Text>
                <Text style={styles.saveNameSubtitle}>Enter a name for this edit</Text>

                <TextInput
                  style={styles.saveNameInput}
                  value={newItemName}
                  onChangeText={setNewItemName}
                  placeholder="Edit name"
                  placeholderTextColor="#888"
                  autoFocus
                />

                <View style={styles.saveNameButtons}>
                  <TouchableOpacity style={styles.saveNameCancelButton} onPress={handleCancelSave}>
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
    zIndex: 1000,
    position: 'relative',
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
    marginTop: 2,
  },
  colorScrollContent: {
    paddingVertical: 1,
    gap: 12,
  },
  colorOption: {
    width: 20,
    height: 20,
    borderRadius: 10,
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
  addToProjectButton: {
    backgroundColor: '#31a8ff',
    borderColor: '#31a8ff',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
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
  projectSelectModal: {
    backgroundColor: '#2a2a2a',
    borderRadius: 16,
    padding: 24,
    width: '90%',
    maxWidth: 400,
    maxHeight: '70%',
  },
  projectList: {
    maxHeight: 300,
    marginBottom: 16,
  },
  createProjectOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 14,
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#31a8ff',
    borderStyle: 'dashed',
  },
  createProjectIcon: {
    width: 44,
    height: 44,
    borderRadius: 8,
    backgroundColor: 'rgba(49, 168, 255, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  createProjectText: {
    color: '#31a8ff',
    fontSize: 16,
    fontWeight: '600',
  },
  projectOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    marginBottom: 8,
  },
  projectOptionThumbnail: {
    width: 44,
    height: 44,
    borderRadius: 8,
    marginRight: 12,
    backgroundColor: '#333',
  },
  projectOptionPlaceholder: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  projectOptionInfo: {
    flex: 1,
  },
  projectOptionName: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '500',
  },
  projectOptionCount: {
    color: '#888',
    fontSize: 12,
    marginTop: 2,
  },
  noProjectsText: {
    color: '#666',
    fontSize: 14,
    textAlign: 'center',
    paddingVertical: 20,
  },
  cancelButton: {
    paddingVertical: 14,
    borderRadius: 10,
    backgroundColor: '#3a3a3a',
    alignItems: 'center',
  },
  cancelButtonText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '500',
  },
  textToolHint: {
    position: 'absolute',
    top: -50,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 100,
  },
  textToolHintText: {
    color: '#31a8ff',
    fontSize: 14,
    fontWeight: '500',
    backgroundColor: 'rgba(26, 26, 26, 0.9)',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#31a8ff',
  },
  // Sharpen UI styles
  sharpenOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'transparent',
  },
  sharpenUIContainer: {
    backgroundColor: 'rgba(26, 26, 26, 0.95)',
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    paddingHorizontal: 20,
    paddingVertical: 16,
    paddingBottom: 30,
  },
  sharpenHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  sharpenCloseButton: {
    padding: 8,
  },
  sharpenTitle: {
    flex: 1,
    color: '#ffffff',
    fontSize: 18,
    fontWeight: 'bold',
    textAlign: 'center',
    marginLeft: -32,
  },
  sharpenActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  sharpenActionButton: {
    padding: 8,
  },
  sharpenSliderContainer: {
    gap: 8,
  },
  sharpenLabel: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '500',
    textAlign: 'center',
  },
  sharpenSlider: {
    width: '100%',
    height: 40,
  },
  sharpenLabelsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
  },
  sharpenSliderLabel: {
    color: '#888888',
    fontSize: 12,
  },
});