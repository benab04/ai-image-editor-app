import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import Slider from '@react-native-community/slider';
import { cacheDirectory, deleteAsync } from 'expo-file-system/legacy';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  BackHandler,
  Dimensions, Image,
  Keyboard,
  Modal,
  PanResponder,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput, TouchableOpacity,
  TouchableWithoutFeedback,
  View
} from 'react-native';
import { SafeAreaView } from "react-native-safe-area-context";
import ViewShot from 'react-native-view-shot';
import { useCameraFlow } from '../../contexts/CameraFlowContext';
import { useCanvas } from '../../contexts/CanvasContext';
import { useDoodle } from '../../contexts/DoodleContext';
import { useEditor } from '../../contexts/EditorContext';
import { useImage } from '../../contexts/ImageContext';
import { usePromptSaving } from '../../contexts/PromptSavingContext';
import { useSAM } from '../../contexts/SAMContext';
import { AspectRatioService } from '../../services/AspectRatioService';
import { DoodleService } from '../../services/DoodleService';
import { ImageAdjustmentService } from '../../services/ImageAdjustmentService';
import { GenerateResponse, PosterService } from '../../services/PosterService';
import { ProjectService } from '../../services/ProjectService';
import { StyleTransferByTextandImageService } from '../../services/StyleTransferByTextandImageService';
import { voiceRecognitionService } from '../../services/VoiceRecognitionService';
import { convertImageToBase64, saveImageLocally } from '../../utils/imageUtils';
import AdjustmentSliderModal from './AdjustmentSliderModal';
import AIStudioModal from './AIStudioModal';
import AIToolsSidebar from './AIToolsSidebar';
import AspectRatioModal from './AspectRatioModal';
import BlurPenImage, { BlurPathData } from './BlurPenImage';
import ColorAdjustmentPanel, { ColorAdjustments, defaultAdjustments } from './ColorAdjustmentPanel';
import ControlAIModal from './ControlAIModal';
import DoodleOnlyCanvas from './DoodleOnlyCanvas';
import DrawingCanvas, { PathData } from './DrawingCanvas';
import FilteredImage from './FilteredImage';
import FiltersModal from './FiltersModal';
import GestureCoordinator from './GestureCoordinator';
import IdeationModal from './IdeationModal';
import ImageRefineModal from './ImageRefineModal';
import CropModal from './Manual Editor Tools/CropModal';
import SelectToolOverlay from './Manual Editor Tools/SelectToolOverlay';
import ModeToggleSlider from './ModeToggleSlider';
import PosterMCQModal from './PosterMCQModal';
import ReferenceImageModal from './ReferenceImageModal';
import ReplicationModal from './ReplicationModal';
import ShareButton from './ShareButton';
import SharpenedImage from './SharpenedImage';
import SketchColorModal from './SketchColorModal';
import SmartLassoOverlay from './SmartLassoOverlay';
import SmartSuggestions from './SmartSuggestions';
import TextOverlay, { TextElement } from './TextOverlay';
const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

type ChatMessage = {
  from: 'user' | 'ai';
  text: string;
};

export default function CanvasEditor({ canvasSize, dimensions }: { canvasSize: string, dimensions: string }) {
  const [promptText, setPromptText] = useState<string>('');
  const [showReplicationModal, setShowReplicationModal] = useState(false);
  const [showAISidebar, setShowAISidebar] = useState(false);
  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [showPromptModal, setShowPromptModal] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [smartSuggestionsReady, setSmartSuggestionsReady] = useState(false);
  const [showAspectRatioModal, setShowAspectRatioModal] = useState(false);
  const [showProjectSelectModal, setShowProjectSelectModal] = useState(false);
  const [showNewProjectModal, setShowNewProjectModal] = useState(false);
  const [showSaveNameModal, setShowSaveNameModal] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [newItemName, setNewItemName] = useState('');
  const [availableProjects, setAvailableProjects] = useState<any[]>([]);
  const [selectedSaveProjectId, setSelectedSaveProjectId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [canSendButton, setCanSendButton] = useState(false);
  const [showComparisonSlider, setShowComparisonSlider] = useState(false);
  const [showLayersModal, setShowLayersModal] = useState(false);

  const [previousImage, setPreviousImage] = useState<string | null>(null);
  const [currentImage, setCurrentImage] = useState<string | null>(null);
  const [hasRedoAvailable, setHasRedoAvailable] = useState(false);
  const [referenceImageForStyle, setReferenceImageForStyle] = useState<string | null>(null);
  const [isReferenceFromPlusButton, setIsReferenceFromPlusButton] = useState(false);
  const [sliderPosition, setSliderPosition] = useState(0.1);
  const [projectsSelected, setProjectsSelected] = useState(false);
  const [savedProjectId, setSavedProjectId] = useState<string | null>(null);
  const [savedItemId, setSavedItemId] = useState<string | null>(null);

  // Aspect ratio history for undo/redo
  const [aspectRatioHistory, setAspectRatioHistory] = useState<string[]>([dimensions]);
  const [aspectRatioIndex, setAspectRatioIndex] = useState(0);

  // Layer management
  const [layers, setLayers] = useState<{ id: string; uri: string; name: string; visible: boolean }[]>([]);

  // Track if current image is a blank canvas (needs white background)
  const [isBlankCanvas, setIsBlankCanvas] = useState(false);

  // Drawing states
  const [selectedTool, setSelectedTool] = useState<string | null>(null);
  const [drawingColor, setDrawingColor] = useState<string | null>(null);
  const [currentDrawingPaths, setCurrentDrawingPaths] = useState<PathData[]>([]);
  const [pendingDoodle, setPendingDoodle] = useState<PathData[] | null>(null);

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const chatAppearAnim = useRef(new Animated.Value(0)).current;
  const chatScrollRef = useRef<ScrollView | null>(null);
  const canvasRef = useRef<any>(null);
  const doodleOnlyRef = useRef<any>(null);
  const promptInputRef = useRef<any>(null);

  const router = useRouter();
  const { cameraImage, setCameraImage } = useCameraFlow();
  const { clear, projectId, itemId, projectName, itemName, imageUri: paramImageUri } = useLocalSearchParams<{
    clear?: string;
    projectId?: string;
    itemId?: string;
    projectName?: string;
    itemName?: string;
    imageUri?: string;
  }>();
  const { sharedImage, setSharedImage } = useImage();
  const { savedPrompt, generatedImage, setSavedPrompt, setGeneratedImage } = usePromptSaving();

  const {
    editorMode,
    setEditorMode,
    canvasImage,
    setCanvasImage,
    referenceImage,
    setReferenceImage,
    addToHistory,
    textElements,
    setTextElements,
  } = useEditor();

  const { initialMode } = useCanvas();

  const { clearAllState } = useEditor();
  const { clearCameraFlow } = useCameraFlow();
  const { clearCanvasData } = useCanvas();
  const { clearAllDoodle } = useDoodle();
  const [isDragDropActive, setIsDragDropActive] = useState(false);
  const [dndActive, setDndActive] = useState(false);
  const sam = useSAM();
  const [dndProcessing, setDndProcessing] = useState(false);
  // Doodle context
  const {
    originalImage,
    setOriginalImage,
    addDoodle,
    undoDoodle,
    redoDoodle,
    clearDoodleHistory,
    canUndoDoodle,
    canRedoDoodle,
    getCurrentPaths,
    doodleHistory,
    currentDoodleIndex,
    capturedCompositeImage,
    setCapturedCompositeImage
  } = useDoodle();

  const [showAdjustmentModal, setShowAdjustmentModal] = useState(false);
  const [showSharpenUI, setShowSharpenUI] = useState(false);
  const [sharpenAmount, setSharpenAmount] = useState(1.0);
  const [currentAdjustmentType, setCurrentAdjustmentType] = useState<
    'brightness' | 'contrast' | 'saturation' | 'sharpen' | 'blur' | null
  >(null);
  const [adjustmentLoading, setAdjustmentLoading] = useState(false);
  const [originalImageBeforeAdjustment, setOriginalImageBeforeAdjustment] = useState<string | null>(null);
  const [previewSharpenAmount, setPreviewSharpenAmount] = useState<number | null>(null);

  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);

  const [isTextToolActive, setIsTextToolActive] = useState(false);
  const [isTextEditorOpen, setIsTextEditorOpen] = useState(false);

  const [showIdeationModal, setShowIdeationModal] = useState(false);
  const [showControlAIModal, setShowControlAIModal] = useState(false);
  const [showAIStudioModal, setShowAIStudioModal] = useState(false);
  const [showRefineModal, setShowRefineModal] = useState(false);
  const [showSelectOverlay, setShowSelectOverlay] = useState(false);
  const [showSketchColorModal, setShowSketchColorModal] = useState(false);
  const [showCropModal, setShowCropModal] = useState(false);
  const [showFiltersModal, setShowFiltersModal] = useState(false);

  const [showSmartLasso, setShowSmartLasso] = useState(false);
  const [showReferenceImageModal, setShowReferenceImageModal] = useState(false);
  const [tempReferenceImageUri, setTempReferenceImageUri] = useState<string | null>(null);

  // Color adjustment states
  const [showColorAdjustment, setShowColorAdjustment] = useState(false);
  const [colorAdjustments, setColorAdjustments] = useState<ColorAdjustments>({ ...defaultAdjustments });

  // Poster mode states
  const [isPosterMode, setIsPosterMode] = useState(false);
  const [posterMCQData, setPosterMCQData] = useState<GenerateResponse | null>(null);
  const [showPosterMCQModal, setShowPosterMCQModal] = useState(false);
  const [posterLoading, setPosterLoading] = useState(false);
  const [showPosterResumeBox, setShowPosterResumeBox] = useState(false);

  // Blur states (similar to manual mode)
  const [blurPaths, setBlurPaths] = useState<BlurPathData[]>([]);
  const [blurHistory, setBlurHistory] = useState<BlurPathData[][]>([[]]); // Start with empty array
  const [blurHistoryIndex, setBlurHistoryIndex] = useState(0); // Start at index 0
  const [blurSize, setBlurSize] = useState(15);
  const [isBlurEnabled, setIsBlurEnabled] = useState(false);

  // Use refs to track blur history for undo/redo checks (avoid stale closures)
  const blurHistoryRef = useRef<BlurPathData[][]>([[]]);
  const blurHistoryIndexRef = useRef<number>(0);

  // Update refs when state changes
  useEffect(() => {
    blurHistoryRef.current = blurHistory;
    blurHistoryIndexRef.current = blurHistoryIndex;
    console.log('🔄 Blur refs updated - index:', blurHistoryIndex, 'history length:', blurHistory.length);
  }, [blurHistory, blurHistoryIndex]);

  // Initialize refs on mount
  useEffect(() => {
    blurHistoryRef.current = blurHistory;
    blurHistoryIndexRef.current = blurHistoryIndex;
  }, []);

  // Use state for canUndoBlur/canRedoBlur to trigger re-renders
  const canUndoBlur = blurHistoryIndex > 0;
  const canRedoBlur = blurHistoryIndex < blurHistory.length - 1;

  const canUndo = canUndoBlur || canUndoDoodle || (previousImage !== null && previousImage !== currentImage);
  const canRedo = canRedoBlur || hasRedoAvailable || canRedoDoodle;

  // Reset suggestions ready state when current image changes
  useEffect(() => {
    if (currentImage) {
      console.log('🖼️ Canvas image changed, resetting Smart Suggestions ready state');
      setSmartSuggestionsReady(false);
    }
  }, [currentImage]);

  // Clear "saved to project" flags when image changes
  useEffect(() => {
    setSavedProjectId(null);
    setSavedItemId(null);
  }, [currentImage]);

  // Handler for applying Smart Suggestions processed images
  const handleApplySuggestionImage = (imageBase64: string) => {
    console.log('🎨 Applying Smart Suggestion result to canvas');

    // Convert base64 to data URI if not already
    const dataUri = imageBase64.startsWith('data:')
      ? imageBase64
      : `data:image/jpeg;base64,${imageBase64}`;

    // Update canvas with the processed image
    setPreviousImage(currentImage);
    setCurrentImage(dataUri);
    setCanvasImage(dataUri);
    addToHistory(dataUri);
    setHasRedoAvailable(false);

    console.log('✅ Smart Suggestion image applied to canvas');
  };

  const handleLassoCapture = (
    base64Image: string,
    path: { x: number; y: number }[]
  ) => {
    console.log("Lasso selection captured", path.length, "points");
    console.log("Base64 data:", base64Image);
    setShowSmartLasso(false);
  };

  const handleTextToolPress = () => {
    console.log('📝 Text tool activated');
    setIsTextToolActive(true);
    setSelectedTool('add-text');
    setShowAISidebar(false);
  };

  const handleSelectToolPress = () => {
    console.log('🔲 Select tool activated');
    setShowSelectOverlay(true);
    setShowAISidebar(false);
  };

  const handleSelectionCapture = (base64Image: string, bounds: { left: number; top: number; right: number; bottom: number }) => {
    console.log('📸 Selection captured:', bounds);
    console.log('📸 Base64 data length:', base64Image.length);

    // Store or process the selection data
    // For now, just log it
    setShowSelectOverlay(false);
  };

  const handleSmartLassoPress = () => {
    console.log("Smart Lasso tool activated");
    setShowSmartLasso(true);
    setShowAISidebar(false);
  };

  const handleSketchColorSelect = (color: string) => {
    console.log('Sketch color selected:', color);
    setDrawingColor(color);
    setSelectedTool('sketch_to_image');
    setIsTextToolActive(false);

    const existingPaths = getCurrentPaths();
    console.log('Loading existing paths for sketch_to_image:', existingPaths.length);
    setCurrentDrawingPaths(existingPaths);
  };

  const handleTextsChange = (texts: TextElement[]) => {
    console.log('📝 Text elements updated:', texts.length);
    setTextElements(texts);
  };

  useEffect(() => {
    return () => {
      // Cleanup voice recognition on unmount
      voiceRecognitionService.destroy();
    };
  }, []);

  const handleMicPress = async () => {
    if (isListening) {
      // Stop listening
      await voiceRecognitionService.stopListening();
      setIsListening(false);
    } else {
      // Start listening
      setVoiceError(null);
      setIsListening(true);

      await voiceRecognitionService.startListening(
        // onResult - called with partial and final results
        (text: string) => {
          console.log('🎤 Transcribed text:', text);
          setPromptText(text); // Update text in real-time
        },
        // onError
        (error: string) => {
          console.error('🎤 Voice error:', error);
          setVoiceError(error);
          setIsListening(false);
        },
        // onEnd
        () => {
          console.log('🎤 Voice recognition ended');
          setIsListening(false);
        }
      );
    }
  };

  const handleAdjustmentSelect = (
    adjustmentType: 'brightness' | 'contrast' | 'saturation' | 'sharpen' | 'blur'
  ) => {
    console.log('🎨 Adjustment selected:', adjustmentType);

    if (currentImage) {
      setOriginalImageBeforeAdjustment(currentImage);
    }

    setCurrentAdjustmentType(adjustmentType);

    if (adjustmentType === 'sharpen') {
      console.log('✨ Activating sharpen UI with amount: 1.0');
      setShowSharpenUI(true);
      setSharpenAmount(1.0);
      setPreviewSharpenAmount(1.0);
    } else if (adjustmentType === 'blur') {
      // Activate blur pen mode (similar to manual mode)
      console.log('🌫️ Activating blur pen mode');
      setIsBlurEnabled(true);
      setSelectedTool(null); // Clear other tools when blur is active
      setIsTextToolActive(false); // Disable text when blur is active
    } else {
      setShowAdjustmentModal(true);
    }

    setShowAISidebar(false);
  };



  const handleAdjustImage = async (strength: number) => {
    if (!originalImageBeforeAdjustment || !currentAdjustmentType) {
      console.warn('⚠️ No original image or adjustment type');
      return;
    }

    setAdjustmentLoading(true);

    try {
      console.log(`🎨 Adjusting ${currentAdjustmentType} to ${strength}`);

      const result = await ImageAdjustmentService.applyAdjustment(
        originalImageBeforeAdjustment,
        currentAdjustmentType,
        strength
      );

      if (result.success && result.imageUri) {
        setCurrentImage(result.imageUri);
      } else if (result.errorMessage) {
        console.warn('⚠️', result.errorMessage);
      }
    } catch (error: any) {
      console.error('❌ Error adjusting:', error);
    }

    setAdjustmentLoading(false);
  };

  const handleApplySharpen = async () => {
    if (!originalImageBeforeAdjustment || !canvasRef.current) {
      console.warn('⚠️ No original image to sharpen');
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
          setCurrentImage(uri);
          console.log('✅ Sharpen applied successfully');
        }
      }
    } catch (error: any) {
      console.error('❌ Error applying sharpen:', error);
    } finally {
      setShowSharpenUI(false);
      setPreviewSharpenAmount(null);
      setOriginalImageBeforeAdjustment(null);
    }
  };

  const handleCancelSharpen = () => {
    setShowSharpenUI(false);
    setPreviewSharpenAmount(null);
    setSharpenAmount(1.0);
    setOriginalImageBeforeAdjustment(null);
    setSelectedTool(null); // Auto-deselect tool
  };

  const handleAspectRatioChange = async (label: string, size: string) => {
    console.log('📐 Changing aspect ratio to:', label, size);

    if (!currentImage) {
      console.warn('⚠️ No image to change aspect ratio');
      return;
    }

    setLoading(true);
    setErrorMsg(null);

    try {
      const dimensions = AspectRatioService.parseDimensions(size);

      if (!dimensions) {
        throw new Error('Invalid dimension format');
      }

      console.log('📐 Parsed dimensions:', dimensions);

      const result = await AspectRatioService.changeAspectRatio(
        currentImage,
        dimensions.width,
        dimensions.height,
        'crop'
      );

      if (result.success && result.imageUri) {
        console.log('✅ Aspect ratio changed successfully');

        // Save to history for undo
        setPreviousImage(currentImage);
        setCurrentImage(result.imageUri);
        setHasRedoAvailable(false);

        // Update contexts
        setCanvasImage(result.imageUri);
        addToHistory(result.imageUri);
        setOriginalImage(result.imageUri);
        setCapturedCompositeImage(result.imageUri);
        setSharedImage(result.imageUri);

        // Update aspect ratio history
        const newHistory = aspectRatioHistory.slice(0, aspectRatioIndex + 1);
        newHistory.push(size);
        setAspectRatioHistory(newHistory);
        setAspectRatioIndex(newHistory.length - 1);

        setShowAspectRatioModal(false);
      } else {
        const errMessage = result.errorMessage || 'Could not change aspect ratio';
        setErrorMsg(errMessage);
        console.error('❌ Aspect ratio change failed:', errMessage);
      }
    } catch (error: any) {
      const errMessage = error.message || 'Failed to change aspect ratio';
      setErrorMsg(errMessage);
      console.error('❌ Error changing aspect ratio:', error);
    }

    setLoading(false);
  };

  const handleAspectRatioPress = () => {
    if (!currentImage) {
      alert('Please add an image first before changing aspect ratio');
      return;
    }
    setShowAISidebar(false);
    setShowAspectRatioModal(true);
  };

  // Blur paths change handler
  const handleBlurPathsChange = (newPaths: BlurPathData[]) => {
    console.log('🟦 Blur paths changed:', newPaths.length);
    setBlurPaths(newPaths);

    // Add to blur history for undo/redo using functional updates to avoid stale closures
    setBlurHistoryIndex(prevIndex => {
      setBlurHistory(prevHistory => {
        const newHistory = prevHistory.slice(0, prevIndex + 1);
        newHistory.push(newPaths);
        const newIndex = newHistory.length - 1;
        console.log('📝 Blur history updated, new index:', newIndex, 'history length:', newHistory.length);
        // Update refs immediately
        blurHistoryRef.current = newHistory;
        blurHistoryIndexRef.current = newIndex;
        return newHistory;
      });
      return prevIndex + 1;
    });
  };

  // Blur undo
  const undoBlur = () => {
    const currentIndex = blurHistoryIndexRef.current;
    const currentHistory = blurHistoryRef.current;

    if (currentIndex > 0) {
      const newIndex = currentIndex - 1;
      const previousPaths = currentHistory[newIndex];

      if (previousPaths) {
        setBlurPaths(previousPaths);
        setBlurHistoryIndex(newIndex);
        blurHistoryIndexRef.current = newIndex;
        console.log('🔙 Undoing blur, index:', newIndex, 'paths:', previousPaths.length);
      }
    }
  };

  // Blur redo
  const redoBlur = () => {
    const currentIndex = blurHistoryIndexRef.current;
    const currentHistory = blurHistoryRef.current;

    if (currentIndex < currentHistory.length - 1) {
      const newIndex = currentIndex + 1;
      const nextPaths = currentHistory[newIndex];

      if (nextPaths) {
        setBlurPaths(nextPaths);
        setBlurHistoryIndex(newIndex);
        blurHistoryIndexRef.current = newIndex;
        console.log('🔜 Redoing blur, index:', newIndex, 'paths:', nextPaths.length);
      }
    }
  };

  const handleAdjustmentModalClose = () => {
    if (currentImage && originalImageBeforeAdjustment && currentImage !== originalImageBeforeAdjustment) {
      setPreviousImage(originalImageBeforeAdjustment);
      setHasRedoAvailable(false);

      setCanvasImage(currentImage);
      addToHistory(currentImage);
      setOriginalImage(currentImage);
      setCapturedCompositeImage(currentImage);
      setSharedImage(currentImage);
    }

    setOriginalImageBeforeAdjustment(null);
    setShowAdjustmentModal(false);
    setCurrentAdjustmentType(null);
  };

  // Handle drag-drop compose completion
  const handleDragDropComplete = (newImageUri: string) => {
    console.log('✅ Drag-drop compose completed');

    setPreviousImage(currentImage);
    setCurrentImage(newImageUri);
    setHasRedoAvailable(false);

    setCanvasImage(newImageUri);
    addToHistory(newImageUri);
    setOriginalImage(newImageUri);
    setCapturedCompositeImage(newImageUri);
    setSharedImage(newImageUri);
  };

  useEffect(() => {
    if (capturedCompositeImage && !currentImage) {
      console.log('🔄 Loading captured composite image from DoodleContext');
      setCurrentImage(capturedCompositeImage);
      setPreviousImage(null);
      setHasRedoAvailable(false);

      setCanvasImage(capturedCompositeImage);
      addToHistory(capturedCompositeImage);
      setSharedImage(capturedCompositeImage);
    }
  }, [capturedCompositeImage]);

  useEffect(() => {
    const existingPaths = getCurrentPaths();
    if (existingPaths.length > 0) {
      console.log('🎨 Loading existing paths from doodle history:', existingPaths.length);
      setCurrentDrawingPaths(existingPaths);
    }
  }, []);

  const handleUndo = () => {
    // Compute canUndoBlur dynamically using refs
    const canUndoBlurNow = blurHistoryIndexRef.current > 0;
    console.log('🔙 AI Mode Undo pressed - canUndoDoodle:', canUndoDoodle, 'previousImage:', !!previousImage, 'canUndoBlur:', canUndoBlurNow, 'blurPaths:', blurPaths.length, 'blurHistoryIndex:', blurHistoryIndexRef.current);

    // Prioritize blur undo if there are blur paths (regardless of whether blur is currently enabled)
    if (blurPaths.length > 0 && canUndoBlurNow) {
      console.log('🔙 Undoing blur stroke');
      undoBlur();
      return;
    }

    // Prioritize doodle undo if there are drawing strokes, regardless of current tool
    // This allows undoing drawings even when in AI mode
    if (canUndoDoodle) {
      const previousPaths = undoDoodle();
      console.log('🔙 Undo doodle result (works across modes):', previousPaths ? previousPaths.length : 'null');

      if (previousPaths !== null) {
        setCurrentDrawingPaths(previousPaths);
      } else {
        setCurrentDrawingPaths(getCurrentPaths());
      }
    } else if (previousImage && currentImage !== previousImage) {
      // Fall back to AI-generated image undo
      console.log('🔙 Undoing AI operation');
      setHasRedoAvailable(true);
      setCurrentImage(previousImage);
      setShowComparisonSlider(false);
    } else {
      console.log('⚠️ Nothing to undo');
    }
  };

  const handleRedo = () => {
    // Compute canRedoBlur dynamically using refs
    const canRedoBlurNow = blurHistoryIndexRef.current < blurHistoryRef.current.length - 1;
    console.log('🔜 AI Mode Redo pressed - canRedoDoodle:', canRedoDoodle, 'canRedoBlur:', canRedoBlurNow, 'blurPaths:', blurPaths.length, 'blurHistoryIndex:', blurHistoryIndexRef.current);

    // Prioritize blur redo if there are blur paths (regardless of whether blur is currently enabled)
    if (blurPaths.length > 0 && canRedoBlurNow) {
      console.log('🔜 Redoing blur stroke');
      redoBlur();
      return;
    }

    // Prioritize doodle redo if there are drawing strokes, regardless of current tool
    // This allows redoing drawings even when in AI mode
    if (canRedoDoodle) {
      const nextPaths = redoDoodle();
      console.log('🔜 Redo doodle result (works across modes):', nextPaths ? nextPaths.length : 'null');

      if (nextPaths !== null) {
        setCurrentDrawingPaths(nextPaths);
      }
    } else if (canRedo && hasRedoAvailable && canvasImage) {
      // Fall back to AI-generated image redo
      console.log('🔜 Redoing AI operation');
      setPreviousImage(currentImage);
      setCurrentImage(canvasImage);
      setHasRedoAvailable(false);
    } else {
      console.log('⚠️ Nothing to redo');
    }
  };

  const handleToolSelect = (toolId: string, color?: string) => {
    console.log('Tool selected:', toolId, 'Color:', color || 'none');

    // Close all modals when switching tools
    setShowCropModal(false);
    setShowColorAdjustment(false);
    setShowAIStudioModal(false);
    setShowFiltersModal(false);
    setShowRefineModal(false);
    setShowControlAIModal(false);
    setShowIdeationModal(false);
    setShowReplicationModal(false);
    setShowAISidebar(false);

    // Handle crop tool
    if (toolId === 'crop') {
      console.log('✂️ Crop tool activated');
      setShowCropModal(true);
      return;
    }

    // Handle color adjustment tool
    if (toolId === 'color') {
      console.log('🎨 Color adjustment tool activated');
      setShowColorAdjustment(true);
      return;
    }

    // Handle filters tool
    if (toolId === 'filters') {
      console.log('🎨 Filters tool activated');
      setShowFiltersModal(true);
      return;
    }

    // Handle poster mode
    if (toolId === 'poster') {
      console.log('🎨 Poster mode activated');
      setIsPosterMode(!isPosterMode);
      setSelectedTool(isPosterMode ? null : 'poster');
      return;
    }

    // Toggle off if same tool is clicked again
    if (selectedTool === toolId) {
      console.log('Deselecting tool');
      setSelectedTool(null);
      setDrawingColor(null);
      setIsTextToolActive(false);
      setIsPosterMode(false);
      return;
    }

    setSelectedTool(toolId);
    setIsPosterMode(false); // Disable poster mode when other tools are selected

    // Handle sketch_to_image tool - Show color selection modal
    if (toolId === 'sketch_to_image') {
      console.log('Opening sketch color selection modal');
      setShowSketchColorModal(true);
      setShowAISidebar(false);
      return; // Don't set drawing color yet, wait for modal selection
    }
    // Handle draw or erase tools
    else if (toolId === 'draw' || toolId === 'erase') {
      setIsTextToolActive(false);
      if (color) {
        setDrawingColor(color);
      }
      const existingPaths = getCurrentPaths();
      console.log('Loading existing paths:', existingPaths.length);
      setCurrentDrawingPaths(existingPaths);
    }
  };

  const handleColorSelect = (color: string) => {
    console.log('🎨 Color selected:', color);
    setDrawingColor(color);
    setSelectedTool('draw');

    const existingPaths = getCurrentPaths();
    console.log('🎨 Loading existing paths for drawing:', existingPaths.length);
    setCurrentDrawingPaths(existingPaths);
  };

  // Handle color adjustment preview
  const handleColorPreview = (adjustments: ColorAdjustments) => {
    setColorAdjustments(adjustments);
  };

  // Handle color adjustment application
  const handleColorAdjustmentApply = async (adjustments: ColorAdjustments) => {
    if (!currentImage) return;

    try {
      console.log('🎨 Applying color adjustments:', adjustments);

      // Capture the canvas with the filter overlay applied
      if (canvasRef.current) {
        await new Promise(resolve => setTimeout(resolve, 100));
        const uri = await canvasRef.current.capture();
        console.log('✅ Captured adjusted image:', uri.substring(0, 50));

        setPreviousImage(currentImage);
        setCurrentImage(uri);
        setHasRedoAvailable(false);

        setCanvasImage(uri);
        addToHistory(uri);
        setOriginalImage(uri);
        setCapturedCompositeImage(uri);
        setSharedImage(uri);
      }

      setShowColorAdjustment(false);
      setColorAdjustments({ ...defaultAdjustments });
    } catch (error) {
      console.error('❌ Error applying color adjustments:', error);
      setShowColorAdjustment(false);
    }
  };

  const handleCropApply = async (cropRegion: { left: number; top: number; right: number; bottom: number }) => {
    if (!currentImage) return;

    try {
      console.log('✂️ Applying crop:', cropRegion);
      setLoading(true);

      const { manipulateAsync, SaveFormat } = await import('expo-image-manipulator');

      // Get actual image dimensions
      const imageSize = await new Promise<{ width: number; height: number }>((resolve, reject) => {
        Image.getSize(
          currentImage,
          (width, height) => resolve({ width, height }),
          (error) => reject(error)
        );
      });

      // Convert normalized crop values (0-1) to pixel values
      const originX = Math.round(cropRegion.left * imageSize.width);
      const originY = Math.round(cropRegion.top * imageSize.height);
      const width = Math.round((cropRegion.right - cropRegion.left) * imageSize.width);
      const height = Math.round((cropRegion.bottom - cropRegion.top) * imageSize.height);

      console.log('📐 Image size:', imageSize);
      console.log('📐 Crop pixels:', { originX, originY, width, height });

      const result = await manipulateAsync(
        currentImage,
        [
          {
            crop: {
              originX,
              originY,
              width,
              height,
            },
          },
        ],
        { compress: 1, format: SaveFormat.PNG }
      );

      if (result.uri) {
        console.log('✅ Crop applied successfully');
        setPreviousImage(currentImage);
        setCurrentImage(result.uri);
        setHasRedoAvailable(false);
        setCanvasImage(result.uri);
        addToHistory(result.uri);
        setOriginalImage(result.uri);
        setCapturedCompositeImage(result.uri);
        setSharedImage(result.uri);
      }

      setShowCropModal(false);
    } catch (error) {
      console.error('❌ Error applying crop:', error);
      alert('Failed to crop image');
    } finally {
      setLoading(false);
    }
  };

  const handlePathsChange = (paths: PathData[]) => {
    console.log('📝 Paths changed:', paths.length);
    setCurrentDrawingPaths(paths);
    setPendingDoodle(paths);
    setCanSendButton(paths.length > 0);
  };

  const handleDrawingComplete = (newPaths: PathData[]) => {
    console.log('✅ Drawing complete, total paths:', newPaths.length);

    if (newPaths.length > 0) {
      addDoodle(newPaths);
      setPendingDoodle(null);
      console.log('✅ Added to doodle history, new index:', currentDoodleIndex + 1);
    }
  };

  const captureDoodleImage = async (): Promise<string | null> => {
    try {
      if (!canvasRef.current) {
        console.error('❌ Canvas ref is not available');
        return null;
      }

      console.log('📸 Attempting to capture canvas...');
      await new Promise(resolve => setTimeout(resolve, 200));

      const viewShotRef = canvasRef.current;
      if (viewShotRef && viewShotRef.capture) {
        const uri = await viewShotRef.capture();
        console.log('✅ Captured composite image:', uri.substring(0, 100));
        return uri;
      } else {
        console.error('❌ ViewShot capture method not available');
        return currentImage;
      }
    } catch (error) {
      console.error('❌ Error capturing composite:', error);
      console.log('⚠️ Using current image as fallback for composite');
      return currentImage;
    }
  };

  const [objectSize, setObjectSize] = useState<{ width: number; height: number } | null>(null);

  const captureDoodleOnly = async (): Promise<string | null> => {
    try {
      if (!doodleOnlyRef.current) {
        console.error('❌ Doodle-only ref is not available');
        return null;
      }

      console.log('📸 Attempting to capture doodle-only...');
      await new Promise(resolve => setTimeout(resolve, 200));

      const viewShotRef = doodleOnlyRef.current;
      if (viewShotRef && viewShotRef.capture) {
        const uri = await viewShotRef.capture();
        console.log('✅ Captured doodle-only image:', uri.substring(0, 100));
        return uri;
      } else {
        console.error('❌ ViewShot capture method not available');
        return null;
      }
    } catch (error) {
      console.error('❌ Error capturing doodle-only:', error);
      return null;
    }
  };

  const handleSendDoodle = async () => {
    if (!currentImage || currentDrawingPaths.length === 0) return;

    setLoading(true);
    setErrorMsg(null);
    Keyboard.dismiss();

    try {
      console.log('📸 Capturing all three images...');

      const compositeImageUri = await captureDoodleImage();
      if (!compositeImageUri) {
        throw new Error('Failed to capture composite image');
      }

      let doodleOnlyImageUri = await captureDoodleOnly();

      if (!doodleOnlyImageUri) {
        console.warn('⚠️ Doodle-only capture failed, using composite as fallback');
        doodleOnlyImageUri = compositeImageUri;
      }

      const originalImg = originalImage || currentImage;

      console.log('✅ All two images captured successfully');
      console.log('  📦 Original:', originalImg.substring(0, 50));
      console.log('  📦 Composite:', compositeImageUri.substring(0, 50));

      setChatMessages(msgs => [...msgs, { from: "user", text: 'Processing doodle...' }]);

      const result = await DoodleService.processDoodle(
        originalImg,
        compositeImageUri,
        doodleOnlyImageUri
      );

      if (result.success && result.imageUri) {
        console.log('✅ Doodle processed successfully');

        setPreviousImage(currentImage);
        setCurrentImage(result.imageUri);
        setHasRedoAvailable(false);

        setCanvasImage(result.imageUri);
        addToHistory(result.imageUri);

        setOriginalImage(result.imageUri);
        setCapturedCompositeImage(result.imageUri);
        setSharedImage(result.imageUri);

        setCurrentDrawingPaths([]);
        clearDoodleHistory();
        setPendingDoodle(null);
        setCanSendButton(false);

        setChatMessages(msgs => [
          ...msgs,
          { from: 'ai', text: 'Doodle processed successfully!' }
        ]);

        setShowPromptModal(false);
      } else {
        const errMessage = result.errorMessage || "Could not process doodle.";
        setErrorMsg(errMessage);
        setChatMessages(msgs => [...msgs, { from: "ai", text: errMessage }]);
      }
    } catch (err: any) {
      const errMessage = err.message || "Doodle processing failed. Please try again.";
      console.error('❌ Error processing doodle:', err);
      setErrorMsg(errMessage);
      setChatMessages(msgs => [...msgs, { from: "ai", text: errMessage }]);
    }

    setLoading(false);
  };

  useEffect(() => {
    if (canvasImage && canvasImage !== currentImage) {
      console.log('🖼️ Canvas image changed from external source');

      if (!originalImage) {
        console.log('💾 Saving original image for doodle operations');
        setOriginalImage(canvasImage);
      }

      setPreviousImage(currentImage);
      setCurrentImage(canvasImage);
      setHasRedoAvailable(false);

      clearDoodleHistory();
      setCurrentDrawingPaths([]);
      setPendingDoodle(null);

      setSharedImage(canvasImage);
    }
  }, [canvasImage]);

  useEffect(() => {
    const hasText = promptText.trim().length > 0;
    const hasReference = referenceImageForStyle !== null;
    const hasDoodle = currentDrawingPaths.length > 0;

    // In poster mode, allow text input even with reference image
    // Otherwise, block text if reference is from plus button
    const canSend = isPosterMode
      ? ((hasText || hasReference) || hasDoodle)
      : ((hasText || hasReference) || hasDoodle);

    setCanSendButton(canSend && !loading);
  }, [promptText, loading, referenceImageForStyle, currentDrawingPaths, isPosterMode]);

  function clearCanvasState() {
    setCurrentImage(null);
    setPreviousImage(null);
    setHasRedoAvailable(false);
    setReferenceImage(null);
    setPromptText('');
    setShowAISidebar(false);
    setShowSuggestions(false);
    setChatMessages([]);
    setErrorMsg(null);
    setCanSendButton(false);
    setReferenceImageForStyle(null);
    setShowComparisonSlider(false);
    setSliderPosition(0.1);
    setSelectedTool(null);
    setDrawingColor(null);
    setCurrentDrawingPaths([]);
    setPendingDoodle(null);
    setOriginalImage(null);
    clearDoodleHistory();
    setLayers([]);
    setTextElements([]);
    setIsTextToolActive(false);
  }

  useEffect(() => { if (clear === '1') clearCanvasState(); }, [clear]);
  useEffect(() => { if (initialMode) setEditorMode(initialMode); }, [initialMode]);

  useEffect(() => {
    const kShowListener = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      () => { }
    );
    const kHideListener = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => { }
    );
    return () => { kShowListener.remove(); kHideListener.remove(); }
  }, []);

  useEffect(() => {
    if (cameraImage) {
      // console.log('📷 Camera image received');

      // console.log('💾 Saving camera image as original');
      setOriginalImage(cameraImage);

      setPreviousImage(currentImage);
      setCurrentImage(cameraImage);
      setHasRedoAvailable(false);
      setReferenceImage(cameraImage);
      addToHistory(cameraImage);
      setCameraImage(null);
      setIsBlankCanvas(false); // Not a blank canvas - imported photo

      clearDoodleHistory();
      setCurrentDrawingPaths([]);
      setPendingDoodle(null);

      setCapturedCompositeImage(cameraImage);
      setSharedImage(cameraImage);

      // console.log('✅ Imported photo set, isBlankCanvas:', false);
    }
  }, [cameraImage]);

  // Load image from URL params when opening a saved project
  useEffect(() => {
    if (paramImageUri) {
      console.log('📁 Loading image from saved project:', paramImageUri.substring(0, 50));
      console.log('  🗂️ Project ID:', projectId);
      console.log('  🗂️ Item ID:', itemId);

      setOriginalImage(paramImageUri);
      setPreviousImage(currentImage);
      setCurrentImage(paramImageUri);
      setHasRedoAvailable(false);
      setReferenceImage(paramImageUri);
      addToHistory(paramImageUri);
      setIsBlankCanvas(false); // Not a blank canvas

      clearDoodleHistory();
      setCurrentDrawingPaths([]);
      setPendingDoodle(null);

      setCapturedCompositeImage(paramImageUri);
      setSharedImage(paramImageUri);

      // Fetch SAM masks in background
      (async () => {
        try {
          console.log('🔎 CanvasEditor: Loading saved project, resetting SAM');
          sam.resetForNewImage();

          const ImageManipulator = (await import('expo-image-manipulator')).manipulateAsync;
          const SaveFormat = (await import('expo-image-manipulator')).SaveFormat;

          const manipResult = await ImageManipulator(
            paramImageUri,
            [],
            { format: SaveFormat.PNG, base64: true }
          );

          if (manipResult.base64) {
            await sam.fetchMasksForImage(manipResult.base64);
            console.log('✅ SAM masks fetched for saved project image');
          }
        } catch (err) {
          console.error('❌ SAM fetch error for saved project:', err);
        }
      })();
    }
  }, [paramImageUri, projectId, itemId]);

  // Initialize blank canvas ONLY on first load without any image
  const [hasInitialized, setHasInitialized] = useState(false);

  useEffect(() => {
    // Skip if already initialized
    if (hasInitialized) return;

    const initializeBlankCanvas = async () => {
      // Only create blank canvas if we have absolutely no images at all
      const hasAnyImage = currentImage || cameraImage || paramImageUri || sharedImage || originalImage;

      if (hasAnyImage) {
        // If we have any image, don't create blank canvas
        // console.log('📸 Image exists, skipping blank canvas creation');
        setHasInitialized(true);
        return;
      }

      // Only create blank canvas if dimensions are set (meaning user selected an option)
      if (!dimensions) {
        console.log('⏳ Waiting for dimensions to be set...');
        return;
      }

      try {
        console.log('📄 Initializing blank canvas with dimensions:', dimensions);
        const { generateBlankCanvas } = await import('../../utils/imageUtils');
        const blankCanvasUri = await generateBlankCanvas(dimensions);

        console.log('✅ Blank canvas initialized:', blankCanvasUri.substring(0, 50));
        setCurrentImage(blankCanvasUri);
        setOriginalImage(blankCanvasUri);
        setReferenceImage(blankCanvasUri);
        setCapturedCompositeImage(blankCanvasUri);
        setSharedImage(blankCanvasUri);
        setIsBlankCanvas(true);

        addToHistory(blankCanvasUri);
        setHasInitialized(true);
      } catch (error) {
        console.error('❌ Failed to initialize blank canvas:', error);
        setHasInitialized(true);
      }
    };

    initializeBlankCanvas();
  }, [dimensions, currentImage, cameraImage, paramImageUri, sharedImage, originalImage, hasInitialized]);

  useEffect(() => {
    const backAction = () => {
      // If the current image was already saved to a project, leave without prompting
      if (savedProjectId || savedItemId) {
        handleLeave();
        return true;
      }
      setShowLeaveModal(true);
      return true;
    };

    const backHandler = BackHandler.addEventListener('hardwareBackPress', backAction);

    return () => backHandler.remove();
  }, []);

  useEffect(() => {
    if (showPromptModal && chatMessages.length > 0) {
      Animated.timing(chatAppearAnim, {
        toValue: 1,
        duration: 280,
        useNativeDriver: true
      }).start();
    } else {
      chatAppearAnim.setValue(0);
    }
  }, [showPromptModal, chatMessages.length]);

  useEffect(() => {
    if (chatScrollRef.current && chatMessages.length > 0) {
      setTimeout(() => {
        chatScrollRef.current?.scrollToEnd({ animated: true });
      }, 150);
    }
  }, [chatMessages]);

  useEffect(() => {
    if (showPromptModal && chatScrollRef.current && chatMessages.length > 0) {
      setTimeout(() => {
        chatScrollRef.current?.scrollToEnd({ animated: false });
      }, 300);
    }
  }, [showPromptModal]);

  const handleSend = async () => {
    if (!canSendButton) return;

    if (currentDrawingPaths.length > 0) {
      await handleSendDoodle();
      return;
    }

    const userPrompt = promptText.trim();
    if (!userPrompt && !referenceImageForStyle) return;

    // Close all modals immediately
    setShowPromptModal(false);
    setShowAISidebar(false);
    setShowSuggestions(false);
    setShowReplicationModal(false);
    setShowIdeationModal(false);
    setShowControlAIModal(false);
    setShowAIStudioModal(false);
    setShowRefineModal(false);
    setShowSketchColorModal(false);
    setShowCropModal(false);
    setShowAspectRatioModal(false);
    setShowColorAdjustment(false);
    setShowLayersModal(false);
    setShowSelectOverlay(false);
    setShowSmartLasso(false);
    Keyboard.dismiss();

    // POSTER MODE: Upload image and get MCQ questions
    if (isPosterMode && currentImage) {
      setLoading(true);
      setErrorMsg(null);
      setPromptText('');

      if (userPrompt) {
        setChatMessages(msgs => [...msgs, { from: "user", text: userPrompt }]);
      }

      console.log('📸 Poster mode: Uploading image and getting questions...');
      const result = await PosterService.uploadImageAndGetQuestions(
        currentImage,
        userPrompt,
        referenceImageForStyle || null
      );

      if (result.success && result.data) {
        console.log('✅ Got MCQ questions:', result.data.questions.length);
        setPosterMCQData(result.data);
        setShowPosterMCQModal(true);
      } else {
        const errMessage = result.errorMessage || 'Failed to get poster questions';
        setErrorMsg(errMessage);
        setChatMessages(msgs => [...msgs, { from: "ai", text: errMessage }]);
      }

      setLoading(false);
      return;
    }

    // NORMAL MODE: Continue with existing flow
    setLoading(true);
    setErrorMsg(null);
    setPromptText('');

    if (userPrompt) {
      setChatMessages(msgs => [...msgs, { from: "user", text: userPrompt }]);
    }

    if (currentImage) {
      await handleImageEditing(userPrompt);
    } else {
      await handleCanvasGeneration(userPrompt);
    }

    setLoading(false);
  };

  const handlePosterMCQSubmit = async (answers: Record<string, string>) => {
    if (!posterMCQData) return;

    setPosterLoading(true);
    console.log('📤 Submitting poster MCQ answers...');

    const result = await PosterService.submitAnswers(
      posterMCQData.session_id,
      answers,
      posterMCQData.questions // Pass questions array to maintain order
    );

    if (result.success) {
      // Check if there are follow-up questions
      if (result.hasFollowUpQuestions && result.followUpQuestions) {
        console.log('🔄 Received follow-up questions, showing MCQ modal again...');

        // Update posterMCQData with new follow-up questions, keeping the same session ID
        setPosterMCQData({
          session_id: result.sessionId || posterMCQData.session_id,
          questions: result.followUpQuestions,
          message: 'Follow-up questions',
          hint: 'Please answer these additional questions to refine your poster',
        });

        // Keep the modal open with new questions
        setPosterLoading(false);
        return;
      }

      // No follow-up questions, show the generated image
      if (result.generated_image_base64) {
        console.log('✅ Poster generated successfully!');

        // Update canvas with new poster image
        const generatedImageUri = result.generated_image_base64;

        setPreviousImage(currentImage);
        setCurrentImage(generatedImageUri);
        setHasRedoAvailable(false);

        setCanvasImage(generatedImageUri);
        addToHistory(generatedImageUri);
        setOriginalImage(generatedImageUri);
        setCapturedCompositeImage(generatedImageUri);
        setSharedImage(generatedImageUri);

        setChatMessages(msgs => [
          ...msgs,
          { from: 'ai', text: 'Poster generated successfully! 🎉' }
        ]);

        setShowPosterMCQModal(false);
        setIsPosterMode(false); // Reset poster mode
      }
    } else {
      const errMessage = result.errorMessage || 'Failed to generate poster';
      setErrorMsg(errMessage);
      alert(errMessage);
    }

    setPosterLoading(false);
  };

  const handleImageEditing = async (userPrompt: string) => {
    const imageBeforeEdit = currentImage;
    let result;

    try {
      // Determine source image: use current image or generate blank canvas
      let sourceImageUri: string;
      if (currentImage) {
        sourceImageUri = currentImage;
      } else {
        // Generate blank canvas if no image exists
        console.log('📄 Generating blank canvas, dimensions:', dimensions);
        const { generateBlankCanvas } = await import('../../utils/imageUtils');
        sourceImageUri = await generateBlankCanvas(dimensions);
      }

      // Capture doodle if any (works for both blank canvas and existing images)
      let doodleImageUri: string | undefined;
      if (currentDrawingPaths.length > 0) {
        console.log('✏️ Capturing doodle');
        doodleImageUri = (await captureDoodleImage()) ?? undefined;
        if (doodleImageUri) {
          sourceImageUri = doodleImageUri; // Use doodled image as source
        }
      }

      // Route to appropriate API based on input type
      if (referenceImageForStyle) {
        // Use Generate_Endpoint for reference image style transfer
        setChatMessages(msgs => [...msgs, { from: "user", text: 'Applying style from reference image...' }]);
        result = await StyleTransferByTextandImageService.styleTransferByImage(
          sourceImageUri,
          referenceImageForStyle
        );
        setReferenceImageForStyle(null);
        setIsReferenceFromPlusButton(false);
      } else if (userPrompt) {
        // Use GENERATE_ENDPOINT2 for text prompt
        setSavedPrompt(userPrompt);
        setGeneratedImage(sourceImageUri); // Save the INPUT image for refinement
        console.log('💾 Saved prompt and INPUT image for refinement:', userPrompt);

        result = await StyleTransferByTextandImageService.styleTransferByText(sourceImageUri, userPrompt);
      }

      if (result && result.success && result.imageUri) {
        console.log('✅ Style transfer successful');

        setPreviousImage(imageBeforeEdit || null);
        setCurrentImage(result.imageUri);
        setHasRedoAvailable(false);

        setCanvasImage(result.imageUri);
        addToHistory(result.imageUri);

        setOriginalImage(result.imageUri);
        setCapturedCompositeImage(result.imageUri);
        setSharedImage(result.imageUri);

        // Clear doodles after successful generation
        setCurrentDrawingPaths([]);
        clearDoodleHistory();
        setPendingDoodle(null);

        setChatMessages(msgs =>
          [...msgs, { from: 'ai', text: 'Image generated successfully!' }]
        );

        setShowPromptModal(false);
      } else {
        const errMessage = result?.errorMessage || "Could not process image.";
        setErrorMsg(errMessage);
        setChatMessages(msgs => [...msgs, { from: "ai", text: errMessage }]);
      }
    } catch (err: any) {
      const errMessage = "Image editing failed. Please try again.";
      setErrorMsg(errMessage);
      setChatMessages(msgs => [...msgs, { from: "ai", text: errMessage }]);
    }
  };

  const handleCanvasGeneration = async (userPrompt: string) => {
    if (!userPrompt) {
      setChatMessages(msgs => [
        ...msgs,
        { from: 'ai', text: 'Please provide a prompt to generate an image.' }
      ]);
      return;
    }

    try {
      // Save the prompt before generation
      setSavedPrompt(userPrompt);
      console.log('💾 Saved prompt for refinement:', userPrompt);

      const result = await StyleTransferByTextandImageService.canvasOperation(userPrompt);

      if (result.success && result.imageUri) {
        console.log('✅ Generated new image from canvas');

        setPreviousImage(null);
        setCurrentImage(result.imageUri);
        setHasRedoAvailable(false);

        setCanvasImage(result.imageUri);
        addToHistory(result.imageUri);

        setOriginalImage(result.imageUri);
        clearDoodleHistory();

        setCapturedCompositeImage(result.imageUri);
        setSharedImage(result.imageUri);

        // Save the generated image for refinement
        setGeneratedImage(result.imageUri);
        console.log('💾 Saved generated image for refinement');

        setChatMessages(msgs =>
          [...msgs, { from: 'ai', text: 'Image generated successfully!' }]
        );

        setShowPromptModal(false);
      } else {
        const errMessage = result.errorMessage || "Could not generate image.";
        setErrorMsg(errMessage);
        setChatMessages(msgs => [...msgs, { from: "ai", text: errMessage }]);
      }
    } catch (err: any) {
      const errMessage = "Image generation failed. This feature is coming soon!";
      setErrorMsg(errMessage);
      setChatMessages(msgs => [...msgs, { from: "ai", text: errMessage }]);
    }
  };

  const handleImageSelected = async (imageUri: string) => {
    console.log('🖼️ Image selected from picker');

    console.log('💾 Saving selected image as original');
    setOriginalImage(imageUri);

    setReferenceImage(imageUri);
    setPreviousImage(currentImage);
    setCurrentImage(imageUri);
    setHasRedoAvailable(false);
    addToHistory(imageUri);

    clearDoodleHistory();
    setCurrentDrawingPaths([]);
    setPendingDoodle(null);

    setCapturedCompositeImage(imageUri);
    setSharedImage(imageUri);
  };

  const handlePickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      alert('Sorry, we need camera roll permissions to upload images!');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 1
    });
    if (!result.canceled) handleImageSelected(result.assets[0].uri);
  };

  const handlePickReferenceImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      alert('Sorry, we need camera roll permissions to upload images!');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: false,
      quality: 1
    });
    if (!result.canceled) {
      setTempReferenceImageUri(result.assets[0].uri);
      setShowReferenceImageModal(true);
    }
  };

  const removeReferenceImage = () => {
    // Prevent removal if processing has started
    if (loading) {
      return;
    }
    setReferenceImageForStyle(null);
    setIsReferenceFromPlusButton(false);
  };

  const toggleComparisonSlider = () => {
    if (previousImage && currentImage && previousImage !== currentImage) {
      setShowComparisonSlider(!showComparisonSlider);
      if (!showComparisonSlider) {
        setSliderPosition(0.1);
      }
    }
  };

  const switchToManualMode = async () => {
    console.log('🔄 Switching to Manual mode');

    // If there are drawings, text, or blur paths, capture the composite
    if ((currentDrawingPaths.length > 0 || textElements.length > 0 || blurPaths.length > 0) && canvasRef.current) {
      try {
        console.log('📸 Capturing canvas with doodles/text/blur before switching');

        // Wait a bit for render to complete
        await new Promise(resolve => setTimeout(resolve, 100));

        const compositeUri = await canvasRef.current.capture();
        if (compositeUri) {
          console.log('✅ Saved composite to DoodleContext:', compositeUri.substring(0, 50));
          setCapturedCompositeImage(compositeUri);
          setCanvasImage(compositeUri);
          addToHistory(compositeUri);
          setSharedImage(compositeUri);
        }
      } catch (error) {
        console.error('❌ Error capturing canvas:', error);
        // Fallback to current image
        if (currentImage) {
          setCapturedCompositeImage(currentImage);
          setSharedImage(currentImage);
        }
      }
    } else if (currentImage) {
      console.log('💾 Saving current image to DoodleContext');
      setCapturedCompositeImage(currentImage);
      setSharedImage(currentImage);
    }

    setEditorMode('manual');
    router.push('/manual-editor');
  };

  const handleLeave = () => {
    clearAllState();
    clearCameraFlow();
    clearCanvasData();
    clearAllDoodle();
    setShowLeaveModal(false);
    router.replace('/home');
  };

  // Save current image to local storage using the name from the "Edit name" field.
  const handleSave = async () => {
    if (!currentImage) {
      Alert.alert('Error', 'No image to save');
      return;
    }

    const trimmedName = newItemName.trim();
    if (!trimmedName) {
      Alert.alert('Error', 'Please enter a name in "Edit name" before saving');
      return;
    }

    try {
      console.log('💾 Saving image locally from CanvasEditor with name:', trimmedName);
      const localUri = await saveImageLocally(currentImage, trimmedName);

      if (!localUri) {
        Alert.alert('Error', 'Failed to save image locally');
        return;
      }

      Alert.alert('Success', `"${trimmedName}" saved to device files.`);
      handleLeave();
    } catch (error) {
      console.error('❌ Error saving image locally from CanvasEditor:', error);
      Alert.alert('Error', 'Failed to save image locally');
    }
  };

  const handleAddToProjects = async () => {
    if (!currentImage) {
      console.log('⚠️ No image to save');
      clearAllState();
      clearCameraFlow();
      clearCanvasData();
      clearAllDoodle();
      setShowLeaveModal(false);
      router.replace('/home');
      return;
    }

    // If editing an existing item, show name input modal
    if (projectId && itemId) {
      setShowLeaveModal(false);
      setNewItemName(itemName || 'AI Edit');
      setShowSaveNameModal(true);
      return;
    }

    // For new items, show project selection
    setShowLeaveModal(false);
    const projects = await ProjectService.getProjects();
    setAvailableProjects(projects);
    setSelectedSaveProjectId(null);
    setNewProjectName('');
    setNewItemName('');
    setShowProjectSelectModal(true);
  };

  const handleSelectProject = async (selectedProjectId: string) => {
    setSelectedSaveProjectId(selectedProjectId);
    setShowProjectSelectModal(false);
    setNewItemName('');

    if (!currentImage) {
      Alert.alert('No Image', 'Please add an image first before saving to a project');
      return;
    }

    try {
      setLoading(true);

      // Save directly to selected project (no name prompt)
      const savedItem = await ProjectService.saveItem(selectedProjectId, currentImage);
      if (!savedItem) {
        throw new Error('Failed to save image to project');
      }

      // Remember that this image was saved so we don't show the project modal again
      setSavedProjectId(selectedProjectId);
      setSavedItemId(savedItem.id);

      // Attempt to delete the original file if it's a local file
      try {
        if (currentImage.startsWith('file://') || currentImage.startsWith(cacheDirectory || '')) {
          await deleteAsync(currentImage, { idempotent: true });
          console.log('🗑️ Deleted original file:', currentImage);
        }
      } catch (delErr) {
        console.warn('Could not delete original file:', delErr);
      }

      // Refresh project list and update UI state
      const projects = await ProjectService.getProjects();
      setAvailableProjects(projects);
      setProjectsSelected(true);

      const targetProject = projects.find(p => p.id === selectedProjectId);
      Alert.alert('Saved', `Saved to project "${targetProject?.name || 'Project'}"`);
    } catch (error) {
      console.error('❌ Error saving to selected project:', error);
      Alert.alert('Error', 'Failed to save image to project');
    } finally {
      setLoading(false);
    }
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

  const handleCancelSave = () => {
      setShowProjectSelectModal(false);
      setShowNewProjectModal(false);
      setShowSaveNameModal(false);
      setSelectedSaveProjectId(null);
      setNewProjectName('');
      setNewItemName('');
      // After cancelling the Add to Projects flow, return to the Leave Editor menu
      if(!projectsSelected) { 
        // If the image was already saved, leave immediately
        if (savedProjectId || savedItemId) {
          handleLeave();
        } else {
          setShowLeaveModal(true);
        }
      }
  };

  const handleConfirmSaveName = () => {
    if (!newItemName.trim()) {
      Alert.alert('Error', 'Please enter a name for your edit');
      return;
    }
    const targetProjectId = selectedSaveProjectId || projectId;
    if (!targetProjectId) {
      Alert.alert('Error', 'Please select a project');
      return;
    }
    performSaveAndExit(targetProjectId, itemId, newItemName.trim());
  };

  const performSaveAndExit = async (saveProjectId?: string, saveItemId?: string, itemNameOverride?: string) => {
    try {
      console.log('💾 Saving project from AI mode...');
      console.log('Project ID:', saveProjectId, 'Item ID:', saveItemId);

      const name = itemNameOverride || itemName || 'AI Edit';
      if (!currentImage) {
        throw new Error('No image to save');
      }
      const result = await ProjectService.saveProject(
        currentImage,
        name,
        saveProjectId,
        saveItemId
      );

      if (result) {
        console.log('✅ Project saved:', result.item.name, 'in project:', result.project.name);
        // Remember saved ids to prevent reopening save modal for same image
        try {
          setSavedProjectId(result.project.id);
          setSavedItemId(result.item.id);
        } catch (e) {
          console.warn('Could not set saved project flags:', e);
        }
        Alert.alert(
          'Success',
          saveItemId ? 'Saved successfully' : `"${result.item.name}" saved to ${result.project.name}!`
        );
      } else {
        console.error('❌ Failed to save project');
        Alert.alert('Error', 'Failed to save project');
        return;
      }
    } catch (error) {
      console.error('❌ Error saving project:', error);
      Alert.alert('Error', 'Failed to save project');
      return;
    } finally {
      handleCancelSave();
      clearAllState();
      clearCameraFlow();
      clearCanvasData();
      clearAllDoodle();
      router.replace('/home');
    }
  };

  const handleAspectRatioSelect = async (label: string, size: string) => {
    await handleAspectRatioChange(label, size);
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
      quality: 1
    });

    if (!result.canceled) {
      const newLayer = {
        id: Date.now().toString(),
        uri: result.assets[0].uri,
        name: `Layer ${layers.length + 1}`,
        visible: true
      };

      setLayers([...layers, newLayer]);
    }
  };

  const [actualWidth, setActualWidth] = useState<number | null>(null);
  const [actualHeight, setActualHeight] = useState<number | null>(null);

  const [topBarHeight, setTopBarHeight] = useState(0);
  const [bottomBarHeight, setBottomBarHeight] = useState(0); const getCanvasDimensions = () => {
    const currentDimensions = aspectRatioHistory[aspectRatioIndex] || dimensions;
    const [widthStr, heightStr] = currentDimensions.split(' x ');
    const width = parseInt(widthStr);
    const height = parseInt(heightStr);
    const maxWidth = screenWidth * 0.9;
    const maxHeight = screenHeight * 0.5;
    const scale = Math.min(maxWidth / width, maxHeight / height, 1);
    return { width: width * scale, height: height * scale };
  };

  const canvasDimensions = getCanvasDimensions();
  const shownImage = currentImage;

  // When image loads, request SAM masks in background
  useEffect(() => {
    let mounted = true;
    if (!shownImage) return;

    (async () => {
      try {
        console.log('🔎 Image changed, resetting SAM and fetching new masks');
        // Reset SAM state and clear failed image cache for new image
        sam.resetForNewImage();

        console.log('🔎 Fetching SAM masks for shownImage');
        const b64 = await convertImageToBase64(shownImage);
        await sam.fetchMasksForImage(b64);
        if (mounted) console.log('✅ SAM masks fetched, masks count:', sam.masks.length);
      } catch (err) {
        console.error('❌ SAM fetch failed:', err);
      }
    })();

    return () => { mounted = false; };
  }, [shownImage]);

  const closePromptModal = () => {
    if (loading) return;
    setShowPromptModal(false);
    Keyboard.dismiss();
  };

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: () => true,
      onPanResponderGrant: () => { },
      onPanResponderMove: (evt, gestureState) => {
        const { pageX } = evt.nativeEvent;
        const canvasLeft = (screenWidth - canvasDimensions.width) / 2;
        const relativeX = pageX - canvasLeft;
        const newPosition = Math.max(0, Math.min(1, relativeX / canvasDimensions.width));
        setSliderPosition(newPosition);
      },
      onPanResponderRelease: () => { },
    })
  ).current;

  useEffect(() => {
    if (!shownImage) {
      setActualWidth(null);
      setActualHeight(null);
      return;
    }

    Image.getSize(
      shownImage,
      (w, h) => {
        setActualWidth(w);
        setActualHeight(h);
        // console.log('📐 Actual image size:', w, h);
      },
      error => {
        console.warn('Failed to get image size', error);
        setActualWidth(null);
        setActualHeight(null);
      }
    );
  }, [shownImage]);


  const canShowSlider = previousImage && currentImage && previousImage !== currentImage;

  const isDrawingEnabled = (
    selectedTool === 'draw' ||
    selectedTool === 'erase' ||
    selectedTool === 'sketch_to_image'
  ) && (drawingColor !== null || selectedTool === 'erase');


  // Drag-drop is ALWAYS enabled when an image exists
  // Drag-drop should be DISABLED when drawing/sketching/blurring
  const isDragDropEnabled = !!shownImage &&
    selectedTool !== 'sketch_to_image' &&
    selectedTool !== 'draw' &&
    selectedTool !== 'erase' &&
    selectedTool !== 'add-text' &&
    !isBlurEnabled;


  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <StatusBar style="light" />

      {/* Top Bar */}
      {!isTextEditorOpen && (
        <View
          style={styles.topBar}
          onLayout={(event) => {
            const height = event.nativeEvent.layout.height;
            setTopBarHeight(height);
          }}
        >
          <TouchableOpacity
            style={styles.iconButton}
            onPress={() => {
              if (savedProjectId || savedItemId) {
                handleLeave();
              } else {
                setShowLeaveModal(true);
              }
            }}
          >
            <MaterialIcons name="arrow-back" size={22} color="#ffffff" />
          </TouchableOpacity>

          <View style={styles.topBarActions}>
            <ModeToggleSlider
              currentMode="ai"
              onModeChange={(mode) => {
                if (mode === 'manual') {
                  switchToManualMode();
                }
              }}
              disabled={loading}
            />

            <TouchableOpacity
              style={[styles.iconButton, !canUndo && styles.iconButtonDisabled]}
              onPress={handleUndo}
              disabled={!canUndo || loading}
            >
              <MaterialIcons name="undo" size={22} color={canUndo && !loading ? '#ffffff' : '#666'} />
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.iconButton, !canRedo && styles.iconButtonDisabled]}
              onPress={handleRedo}
              disabled={!canRedo || loading}
            >
              <MaterialIcons name="redo" size={22} color={canRedo && !loading ? '#ffffff' : '#666'} />
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.iconButton,
                showComparisonSlider && styles.iconButtonActive,
                !canShowSlider && styles.iconButtonDisabled
              ]}
              onPress={toggleComparisonSlider}
              disabled={!canShowSlider || loading}
            >
              <MaterialIcons
                name="compare"
                size={22}
                color={showComparisonSlider ? '#31a8ff' : (canShowSlider && !loading ? '#ffffff' : '#666')}
              />
            </TouchableOpacity>

            <ShareButton canvasRef={canvasRef} isDarkMode={true} />
          </View>
        </View>
      )}

      <View
        style={[
          styles.canvasContainer,
          {
            justifyContent: topBarHeight > 0 && bottomBarHeight > 0 ? 'flex-start' : 'center',
            paddingTop: topBarHeight > 0 && bottomBarHeight > 0 ? (screenHeight - topBarHeight - bottomBarHeight - canvasDimensions.height) / 2 : 0,
          }
        ]}
      >
        {shownImage ? (
          showComparisonSlider && previousImage ? (
            // Comparison slider mode - KEEP THIS AS IS, IT HAS ITS OWN PANRESPONDER
            <View style={{ position: 'relative' }}>
              <View style={[styles.comparisonContainer, { width: canvasDimensions.width, height: canvasDimensions.height }]}>
                <View style={[styles.imageWrapper, { width: canvasDimensions.width, height: canvasDimensions.height }]}>
                  {showColorAdjustment ? (
                    <FilteredImage
                      uri={currentImage}
                      adjustments={colorAdjustments}
                      width={canvasDimensions.width}
                      height={canvasDimensions.height}
                      resizeMode="contain"
                    />
                  ) : (
                    <Image
                      source={{ uri: currentImage }}
                      style={[styles.comparisonImage, { width: canvasDimensions.width, height: canvasDimensions.height }]}
                      resizeMode="contain"
                    />
                  )}
                </View>

                <View style={[
                  styles.imageWrapper,
                  {
                    width: canvasDimensions.width,
                    height: canvasDimensions.height,
                    position: 'absolute',
                    left: 0,
                    top: 0,
                  }
                ]}>
                  <View style={{
                    overflow: 'hidden',
                    width: canvasDimensions.width * sliderPosition,
                    height: '100%',
                  }}>
                    <Image
                      source={{ uri: previousImage }}
                      style={[styles.comparisonImage, { width: canvasDimensions.width, height: canvasDimensions.height }]}
                      resizeMode="contain"
                    />
                  </View>
                </View>

                <View
                  style={[
                    styles.sliderHandle,
                    {
                      left: canvasDimensions.width * sliderPosition - 22,
                      height: canvasDimensions.height,
                    }
                  ]}
                  {...panResponder.panHandlers}
                >
                  <View style={styles.sliderLine} />
                  <View style={styles.sliderCircle}>
                    <MaterialIcons name="compare" size={24} color="#ffffff" />
                  </View>
                </View>

                <View style={styles.labelContainer}>
                  {sliderPosition > 0.3 && (
                    <View style={[styles.label, { top: 10, left: 10 }]}>
                      <Text style={styles.labelText}>BEFORE</Text>
                    </View>
                  )}

                  {sliderPosition < 0.7 && (
                    <View style={[styles.label, { top: 10, right: 10 }]}>
                      <Text style={styles.labelText}>AFTER</Text>
                    </View>
                  )}
                </View>
              </View>

            </View>
          ) : (
            // Normal mode - SPLIT into two paths based on tool active
            // Always use PATH 1 when blur paths exist to prevent rerendering
            isDrawingEnabled || isTextToolActive || (isBlurEnabled || blurPaths.length > 0) ? (
              // PATH 1: Drawing/Text/Blur mode - NO GestureCoordinator
              <View style={{ position: 'relative' }}>
                {/* Text Tool Hint */}
                {isTextToolActive && shownImage && !isTextEditorOpen && (
                  <View style={styles.textToolHint}>
                    <Text style={styles.textToolHintText}>Tap on the image to add text</Text>
                  </View>
                )}
                <ViewShot
                  ref={canvasRef}
                  options={{ format: 'png', quality: 1.0 }}
                  style={{
                    width: canvasDimensions.width,
                    height: canvasDimensions.height,
                    backgroundColor: 'transparent',
                  }}
                >
                  {showSharpenUI && previewSharpenAmount !== null ? (
                    // Show only sharpened image when sharpen UI is active
                    <SharpenedImage
                      imageUri={shownImage}
                      width={canvasDimensions.width}
                      height={canvasDimensions.height}
                      amount={previewSharpenAmount}
                    />
                  ) : showColorAdjustment ? (
                    <FilteredImage
                      uri={shownImage}
                      adjustments={colorAdjustments}
                      width={canvasDimensions.width}
                      height={canvasDimensions.height}
                      resizeMode="contain"
                    />
                  ) : (
                    <Image
                      key={shownImage}
                      source={{ uri: shownImage }}
                      style={[styles.referenceImage, {
                        width: canvasDimensions.width,
                        height: canvasDimensions.height
                      }]}
                      resizeMode="contain"
                    />
                  )}

                  {/* Render layers */}
                  {layers.map((layer, index) =>
                    layer.visible ? (
                      <Image
                        key={layer.id}
                        source={{ uri: layer.uri }}
                        style={[styles.layerImage, {
                          width: canvasDimensions.width,
                          height: canvasDimensions.height,
                          zIndex: index + 1
                        }]}
                        resizeMode="contain"
                      />
                    ) : null
                  )}

                  {/* DrawingCanvas */}
                  {shownImage && isDrawingEnabled && (
                    <DrawingCanvas
                      baseImageUri={shownImage}
                      canvasWidth={canvasDimensions.width}
                      canvasHeight={canvasDimensions.height}
                      drawingColor={drawingColor || '#000000'}
                      isEraser={selectedTool === 'erase'}
                      enabled={isDrawingEnabled && !loading}
                      onPathsChange={handlePathsChange}
                      existingPaths={currentDrawingPaths}
                      onDrawingComplete={handleDrawingComplete}
                    />
                  )}

                  {/* TextOverlay */}
                  {shownImage && isTextToolActive && (
                    <TextOverlay
                      enabled={isTextToolActive && !loading}
                      canvasWidth={canvasDimensions.width}
                      canvasHeight={canvasDimensions.height}
                      onTextsChange={handleTextsChange}
                      existingTexts={textElements}
                      onTextEditorStateChange={setIsTextEditorOpen}
                    />
                  )}

                  {/* BlurPenImage - always render to persist blur strokes */}
                  {shownImage && (
                    <View
                      style={{ position: 'absolute', left: 0, top: 0 }}
                      pointerEvents={isBlurEnabled ? 'auto' : 'none'}
                    >
                      <BlurPenImage
                        imageUri={shownImage}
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
                </ViewShot>
              </View>
            ) : (
              // PATH 2: Zoom/Drag-drop mode - WITH GestureCoordinator
              <GestureCoordinator
                imageUri={shownImage}
                canvasWidth={canvasDimensions.width}
                canvasHeight={canvasDimensions.height}
                imageWidth={actualWidth || canvasDimensions.width}
                imageHeight={actualHeight || canvasDimensions.height}
                onComposeComplete={(newImageUri: any) => {
                  handleDragDropComplete(newImageUri);
                }}
                enabled={isDragDropEnabled && !loading}
                dndMode={dndActive}
              >
                <ViewShot
                  ref={canvasRef}
                  options={{ format: 'png', quality: 1.0 }}
                  style={{
                    width: canvasDimensions.width,
                    height: canvasDimensions.height,
                    backgroundColor: 'transparent',
                  }}
                >
                  {showSharpenUI && previewSharpenAmount !== null ? (
                    // Show only sharpened image when sharpen UI is active
                    <SharpenedImage
                      imageUri={shownImage}
                      width={canvasDimensions.width}
                      height={canvasDimensions.height}
                      amount={previewSharpenAmount}
                    />
                  ) : showColorAdjustment ? (
                    <FilteredImage
                      uri={shownImage}
                      adjustments={colorAdjustments}
                      width={canvasDimensions.width}
                      height={canvasDimensions.height}
                      resizeMode="contain"
                    />
                  ) : (
                    <Image
                      key={shownImage}
                      source={{ uri: shownImage }}
                      style={[styles.referenceImage, {
                        width: canvasDimensions.width,
                        height: canvasDimensions.height
                      }]}
                      resizeMode="contain"
                    />
                  )}

                  {/* Render layers */}
                  {layers.map((layer, index) =>
                    layer.visible ? (
                      <Image
                        key={layer.id}
                        source={{ uri: layer.uri }}
                        style={[styles.layerImage, {
                          width: canvasDimensions.width,
                          height: canvasDimensions.height,
                          zIndex: index + 1
                        }]}
                        resizeMode="contain"
                      />
                    ) : null
                  )}

                  {/* BlurPenImage - always render to persist blur strokes */}
                  {shownImage && (
                    <View
                      key="blur-layer-2"
                      style={{ position: 'absolute', left: 0, top: 0 }}
                      pointerEvents={isBlurEnabled ? 'auto' : 'none'}
                    >
                      <BlurPenImage
                        imageUri={shownImage}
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
                </ViewShot>
              </GestureCoordinator>
            )
          )
        ) : (
          // No image loaded
          <View style={{ position: 'relative' }}>
            <View style={[styles.canvas, { width: canvasDimensions.width, height: canvasDimensions.height }]}>
              {/* <Text style={{ color: '#999', fontSize: 16 }}>No image loaded</Text> */}
            </View>
          </View>
        )}

        {/* Loading overlay */}
        {loading && (
          <View style={{
            ...StyleSheet.absoluteFillObject,
            backgroundColor: 'rgba(0,0,0,0.50)',
            justifyContent: 'center',
            alignItems: 'center',
            zIndex: 1000,
          }}>
            <ActivityIndicator size="large" color="#31a8ff" />
            <Text style={{ color: '#ffffff', marginTop: 10, fontSize: 16, fontWeight: '500' }}>Processing...</Text>
          </View>
        )}

        {/* Layer controls */}
        {shownImage && !showAISidebar && !showSuggestions && !showReplicationModal && !showPosterResumeBox && !isTextEditorOpen && !showColorAdjustment && (
          <View style={styles.floatingLayerControls}>
            <TouchableOpacity
              style={styles.addLayerFloatingButton}
              onPress={handleAddLayer}
              disabled={loading}
            >
              <MaterialIcons name="add" size={28} color="rgba(255, 255, 255, 0.9)" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.viewLayersButton}
              onPress={() => setShowLayersModal(true)}
              disabled={loading}
            >
              <MaterialIcons name="layers" size={24} color="rgba(255, 255, 255, 0.9)" />
              {layers.length > 0 && (
                <View style={styles.layerCountBadge}>
                  <Text style={styles.layerCountText}>{layers.length}</Text>
                </View>
              )}
            </TouchableOpacity>
          </View>
        )}
      </View>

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

      {/* Bottom Bar */}
      {!showPromptModal && !showReplicationModal && !showColorAdjustment && !showSharpenUI && !isBlurEnabled && !showSuggestions && (
        <View
          style={styles.bottomBar}
          onLayout={(event) => {
            const height = event.nativeEvent.layout.height;
            setBottomBarHeight(height);
          }}
        >
          <View style={styles.bottomActions}>
            <TouchableOpacity
              style={[styles.bottomActionButton, showSuggestions && { backgroundColor: "#232325", borderRadius: 12 }]}
              onPress={() => setShowSuggestions(s => !s)}
              disabled={loading || !currentImage || !smartSuggestionsReady}
            >
              <Ionicons
                name="bulb-outline"
                size={24}
                color={showSuggestions ? "#31a8ff" : smartSuggestionsReady ? "#ffffff" : "#666666"}
              />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.bottomActionButton}
              onPress={() => {
                setShowReplicationModal(true);
                setShowIdeationModal(false);
                setShowRefineModal(false);
                setShowAIStudioModal(false);
                setShowFiltersModal(false);
              }}
              disabled={loading}
            >
              <MaterialIcons name="content-copy" size={24} color="#ffffff" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.bottomActionButton}
              onPress={() => {
                setShowIdeationModal(true);
                setShowReplicationModal(false);
                setShowRefineModal(false);
                setShowAIStudioModal(false);
                setShowFiltersModal(false);
              }}
              disabled={loading}
            >
              <MaterialIcons name="auto-awesome" size={24} color="#ffffff" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.bottomActionButton}
              onPress={() => {
                setShowRefineModal(true);
                setShowReplicationModal(false);
                setShowIdeationModal(false);
                setShowAIStudioModal(false);
                setShowFiltersModal(false);
              }}
              disabled={loading}
            >
              <MaterialIcons name="dashboard" size={24} color="#ffffff" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.bottomActionButton}
              onPress={() => {
                setShowAIStudioModal(true);
                setShowFiltersModal(false);
                setShowRefineModal(false);
                setShowReplicationModal(false);
                setShowIdeationModal(false);
              }}
              disabled={loading}
            >
              <MaterialIcons name="auto-fix-high" size={24} color="#ffffff" />
            </TouchableOpacity>
          </View>

          <View style={[styles.inputBarWrapper, loading && { opacity: 0.6 }]}>
            <View style={styles.inputBarWrapperInnerDivider}>

              <TouchableOpacity
                style={[
                  styles.uploadButton,
                  referenceImageForStyle && { backgroundColor: '#31a8ff', borderRadius: 12, padding: 6 }
                ]}
                onPress={handlePickReferenceImage}
                disabled={loading}
              >
                <MaterialIcons
                  name="add"
                  size={24}
                  color={referenceImageForStyle ? '#ffffff' : '#ffffff'}
                />
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.micButton,
                  isListening && {
                    backgroundColor: '#e84545',
                    borderRadius: 20,
                    padding: 8
                  }
                ]}
                onPress={handleMicPress}
                disabled={loading}
              >
                <MaterialIcons
                  name={isListening ? "mic" : "mic-none"}
                  size={24}
                  color="#ffffff"
                />
              </TouchableOpacity>
              {voiceError && (
                <Text style={[styles.errorText, { color: '#ff9800' }]}>
                  🎤 {voiceError}
                </Text>
              )}

              <TouchableOpacity
                style={styles.inputBar}
                activeOpacity={1}
                onPress={() => {
                  if (chatMessages.length === 0) {
                    setShowPromptModal(true);
                    setTimeout(() => promptInputRef.current?.focus(), 100);
                  } else {
                    // Normal flow for existing conversation
                    setShowPromptModal(true);
                  }
                }}
                disabled={loading}
              >
                <Text style={{ color: '#888', fontSize: 15 }}>
                  {loading ? 'Processing...' :
                    currentDrawingPaths.length > 0 ? `Send doodle` :
                      (promptText.length > 0 ? promptText : (referenceImageForStyle ? 'Reference selected' : 'Ask Photoshop'))}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.sendButton,
                  (canSendButton || referenceImageForStyle || currentDrawingPaths.length > 0) ? styles.sendButtonActive : null
                ]}
                onPress={() => {
                  if (currentDrawingPaths.length > 0) {
                    handleSend();
                  } else {
                    setShowPromptModal(true);
                  }
                }}
                disabled={!(canSendButton || referenceImageForStyle || currentDrawingPaths.length > 0) || loading}
              >
                <MaterialIcons name="send" size={20} color="#ffffff" />
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}

      {!showPromptModal && !loading && (
        <TouchableOpacity
          style={[
            styles.aiSidebarToggle,
            showAISidebar && styles.aiSidebarToggleOpen
          ]}
          onPress={() => setShowAISidebar(!showAISidebar)}
          disabled={loading}
        >
          <MaterialIcons
            name={showAISidebar ? "chevron-right" : "chevron-left"}
            size={20}
            color="rgba(255, 255, 255, 0.9)"
          />
        </TouchableOpacity>
      )}

      {/* Prompt Modal */}
      <Modal
        visible={showPromptModal}
        animationType="slide"
        transparent={true}
        onRequestClose={closePromptModal}
      >
        <TouchableWithoutFeedback onPress={closePromptModal}>
          <View style={styles.promptOverlay}>
            <TouchableWithoutFeedback>
              <View style={styles.promptPanel}>
                {chatMessages.length > 0 && (
                  <ScrollView
                    ref={chatScrollRef}
                    style={styles.chatScroll}
                    contentContainerStyle={styles.chatScrollContent}
                    keyboardShouldPersistTaps="handled"
                  >
                    {chatMessages.map((msg, idx) => (
                      <View
                        key={idx}
                        style={[
                          styles.chatBubble,
                          msg.from === 'user' ? styles.chatBubbleUser : styles.chatBubbleAI,
                        ]}
                      >
                        <Text
                          style={[
                            styles.chatText,
                            msg.from === 'user' ? styles.chatTextUser : styles.chatTextAI,
                          ]}
                        >
                          {msg.text}
                        </Text>
                      </View>
                    ))}
                  </ScrollView>
                )}

                {errorMsg && <Text style={styles.errorText}>{errorMsg}</Text>}

                {referenceImageForStyle && (
                  <View style={styles.referenceImagePreview}>
                    <Image source={{ uri: referenceImageForStyle }} style={styles.referenceImageThumbnail} />
                    <Text style={styles.referenceImageLabel}>Reference Image</Text>
                    {!loading && (
                      <TouchableOpacity onPress={removeReferenceImage} style={styles.removeReferenceButton}>
                        <MaterialIcons name="close" size={16} color="#ffffff" />
                      </TouchableOpacity>
                    )}
                  </View>
                )}

                <View style={styles.inputContainer}>
                  <TextInput
                    ref={promptInputRef}
                    style={[
                      styles.textInput,
                      isReferenceFromPlusButton && referenceImageForStyle && !isPosterMode && styles.textInputDisabled
                    ]}
                    placeholder={
                      isReferenceFromPlusButton && referenceImageForStyle && !isPosterMode
                        ? "Text input disabled for reference image style transfer"
                        : currentDrawingPaths.length > 0
                          ? "Add instructions (optional)"
                          : "Describe your edit..."
                    }
                    placeholderTextColor="#888"
                    value={promptText}
                    onChangeText={setPromptText}
                    multiline
                    editable={!loading && !(isReferenceFromPlusButton && referenceImageForStyle && !isPosterMode)}
                    autoFocus={chatMessages.length === 0}
                  />
                  <TouchableOpacity
                    style={[styles.sendButton, canSendButton || referenceImageForStyle || currentDrawingPaths.length > 0 ? styles.sendButtonActive : null]}
                    onPress={handleSend}
                    disabled={!(canSendButton || referenceImageForStyle || currentDrawingPaths.length > 0) || loading}
                  >
                    {loading ? (
                      <ActivityIndicator size="small" color="#ffffff" />
                    ) : (
                      <MaterialIcons name="send" size={20} color="#ffffff" />
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

      {/* Layers Modal */}
      <Modal
        visible={showLayersModal}
        animationType="fade"
        transparent={true}
        onRequestClose={() => setShowLayersModal(false)}
      >
        <TouchableWithoutFeedback onPress={() => setShowLayersModal(false)}>
          <View style={styles.modalOverlay}>
            <TouchableWithoutFeedback>
              <View style={styles.layersModal}>
                <View style={styles.layersHeader}>
                  <Text style={styles.layersTitle}>Layers ({layers.length})</Text>
                  <TouchableOpacity onPress={() => setShowLayersModal(false)}>
                    <MaterialIcons name="close" size={24} color="#ffffff" />
                  </TouchableOpacity>
                </View>

                {layers.length === 0 ? (
                  <View style={styles.emptyLayersContainer}>
                    <MaterialIcons name="layers-clear" size={64} color="#666" />
                    <Text style={styles.emptyLayersText}>No layers yet</Text>
                    <Text style={styles.emptyLayersSubtext}>Tap the + button to add a layer</Text>
                  </View>
                ) : (
                  <ScrollView keyboardShouldPersistTaps="handled" style={styles.layersList}>
                    {layers.map((layer, index) => (
                      <TouchableOpacity
                        key={layer.id}
                        style={styles.layerItem}
                        onPress={() => {
                          const newLayers = [...layers];
                          newLayers[index].visible = !newLayers[index].visible;
                          setLayers(newLayers);
                        }}
                      >
                        <Image source={{ uri: layer.uri }} style={styles.layerThumbnail} />
                        <View style={styles.layerInfo}>
                          <Text style={styles.layerName}>{layer.name}</Text>
                          <Text style={styles.layerStatus}>
                            {layer.visible ? 'Visible' : 'Hidden'}
                          </Text>
                        </View>
                        <TouchableOpacity
                          onPress={(e) => {
                            e.stopPropagation();
                            const newLayers = [...layers];
                            newLayers[index].visible = !newLayers[index].visible;
                            setLayers(newLayers);
                          }}
                        >
                          <MaterialIcons
                            name={layer.visible ? "visibility" : "visibility-off"}
                            size={24}
                            color={layer.visible ? "rgba(255, 255, 255, 0.9)" : "#666"}
                          />
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={(e) => {
                            e.stopPropagation();
                            setLayers(layers.filter(l => l.id !== layer.id));
                          }}
                          style={{ marginLeft: 12 }}
                        >
                          <MaterialIcons name="delete" size={24} color="#e84545" />
                        </TouchableOpacity>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                )}
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

      <AdjustmentSliderModal
        visible={showAdjustmentModal}
        onClose={handleAdjustmentModalClose}
        adjustmentType={currentAdjustmentType}
        onAdjust={handleAdjustImage}
        loading={adjustmentLoading}
      />

      {/* Blur Modal */}
      {isBlurEnabled && (
        <View style={styles.blurModalContent}>
          <View style={styles.blurModalHeader}>
            <Text style={styles.blurModalTitle}>Blur Tool</Text>
            <TouchableOpacity onPress={() => setIsBlurEnabled(false)}>
              <MaterialIcons name="close" size={24} color="#ffffff" />
            </TouchableOpacity>
          </View>

          <View style={styles.sliderContainer}>
            <View style={styles.sliderHeader}>
              <Text style={styles.sliderLabel}>Size</Text>
              <Text style={styles.sliderValue}>{blurSize}px</Text>
            </View>
            <Slider
              style={styles.slider}
              minimumValue={10}
              maximumValue={50}
              step={1}
              value={blurSize}
              onValueChange={(val) => setBlurSize(Math.round(val))}
              minimumTrackTintColor="#31a8ff"
              maximumTrackTintColor="#404040"
              thumbTintColor="#31a8ff"
            />
          </View>

          <View style={styles.blurModalFooter}>
            <Text style={styles.blurModalHint}>Draw on the image to blur</Text>
          </View>
        </View>
      )}

      {showAISidebar && (
        <>
          <TouchableWithoutFeedback onPress={() => setShowAISidebar(false)}>
            <View style={styles.sidebarBackdrop} />
          </TouchableWithoutFeedback>

          <AIToolsSidebar
            visible={showAISidebar}
            onClose={() => { setShowAISidebar(false); setSelectedTool(null); }}
            onToolSelect={handleToolSelect}
            selectedTool={selectedTool}
            onColorSelect={handleColorSelect}
            onAdjustmentSelect={handleAdjustmentSelect}
            onAspectRatioPress={handleAspectRatioPress}
            onTextToolPress={handleTextToolPress}
            onSelectToolPress={handleSelectToolPress}
            onSmartLassoPress={handleSmartLassoPress}
            // Open project selection modal so user can choose where to save
            onProjectsPress={async () => {
              console.log('📁 Open Save To Project modal from sidebar');
              setShowAISidebar(false);

              // Check if there's an image to save
              if (!currentImage) {
                Alert.alert('No Image', 'Please add an image first before saving to a project');
                return;
              }

              // If this image was already saved to a project, don't re-open the save modal
              if ((savedProjectId && savedItemId) || (projectId && itemId)) {
                console.log('ℹ️ Image already saved to project, skipping save modal');
                Alert.alert('Saved', 'This image is already saved to a project');
                return;
              }

              // If editing an existing item, show name input modal directly
              if (projectId && itemId) {
                setNewItemName(itemName || 'AI Edit');
                setShowSaveNameModal(true);
                return;
              }

              // For new items, show project selection (reuse existing logic from handleAddToProjects)
              try {
                const projects = await ProjectService.getProjects();
                setAvailableProjects(projects);
                setSelectedSaveProjectId(null);
                setNewProjectName('');
                setNewItemName('');
                setShowProjectSelectModal(true);
                setProjectsSelected(true);
              } catch (error) {
                console.error('❌ Error loading projects:', error);
                Alert.alert('Error', 'Failed to load projects');
              }
            }}
            // DnD controls
            onDnDToggle={() => setDndActive(prev => !prev)}
            dndActive={dndActive}
            samAvailable={!!sam.masks && sam.masks.length > 0}
            onSendDnD={async () => {
              // ... your existing DnD code
            }}
          />
        </>
      )}

      <ReplicationModal
        visible={showReplicationModal}
        onClose={() => { setShowReplicationModal(false); setSelectedTool(null); }}
        targetImage={currentImage}
        onReferenceImageSelected={(imageUri) => {
          setReferenceImageForStyle(imageUri);
          setIsReferenceFromPlusButton(false); // Allow text input when from replication modal
        }}
        onImageGenerated={(imageBase64, refinedPrompt) => {
          console.log('🎨 Replication complete, updating canvas with new image');
          console.log('📝 Refined prompt:', refinedPrompt);

          // Update the canvas with the generated image
          setCurrentImage(imageBase64);
          setPreviousImage(currentImage); // Save current for undo
          setHasRedoAvailable(false);

          // Update all related image states
          setCanvasImage(imageBase64);
          setOriginalImage(imageBase64);
          setCapturedCompositeImage(imageBase64);
          setSharedImage(imageBase64);
        }}
      />

      <ReferenceImageModal
        visible={showReferenceImageModal}
        onClose={() => {
          setShowReferenceImageModal(false);
          setTempReferenceImageUri(null);
        }}
        onImageSelected={(imageUri) => {
          setReferenceImageForStyle(imageUri);
          setIsReferenceFromPlusButton(true); // Block text input when from plus button
          setShowReferenceImageModal(false);
          setTempReferenceImageUri(null);
        }}
        initialImageUri={tempReferenceImageUri}
      />

      <SmartSuggestions
        visible={showSuggestions}
        onClose={() => { setShowSuggestions(false); setSelectedTool(null); }}
        canvasImageUri={currentImage}
        onApplyImage={handleApplySuggestionImage}
        onReadyChange={setSmartSuggestionsReady}
      />

      <AspectRatioModal
        visible={showAspectRatioModal}
        onClose={() => { setShowAspectRatioModal(false); setSelectedTool(null); }}
        onAspectRatioSelect={handleAspectRatioSelect}
      />

      <IdeationModal
        visible={showIdeationModal}
        onClose={() => { setShowIdeationModal(false); setSelectedTool(null); }}
      />

      <ControlAIModal
        visible={showControlAIModal}
        onClose={() => { setShowControlAIModal(false); setSelectedTool(null); }}
        targetImage={currentImage}
      />

      <AIStudioModal
        visible={showAIStudioModal}
        onClose={() => { setShowAIStudioModal(false); setSelectedTool(null); }}
        currentImage={currentImage}
      />

      {/* Filters Modal */}
      {currentImage && (
        <FiltersModal
          visible={showFiltersModal}
          onClose={() => { setShowFiltersModal(false); setSelectedTool(null); }}
          imageUri={currentImage}
          onFilterSelect={(filterId) => {
            console.log('🎨 Filter selected:', filterId);
            // TODO: Apply filter to image
          }}
        />
      )}

      {/* Image Refine Modal */}
      <ImageRefineModal
        visible={showRefineModal}
        onClose={() => { setShowRefineModal(false); setSelectedTool(null); }}
        onImageRefined={(refinedImageUri) => {
          console.log('✅ Image refined, updating canvas');
          setCurrentImage(refinedImageUri);
          setCanvasImage(refinedImageUri);
          setSharedImage(refinedImageUri);
          // Don't update generatedImage - keep the original INPUT image for future refinements
          setCapturedCompositeImage(refinedImageUri);
          addToHistory(refinedImageUri);
          setShowRefineModal(false);
        }}
      />

      {/* Poster MCQ Modal */}
      {posterMCQData && (
        <PosterMCQModal
          visible={showPosterMCQModal}
          onClose={() => {
            setShowPosterMCQModal(false);
            setShowPosterResumeBox(true);
          }}
          questions={posterMCQData.questions}
          onSubmit={handlePosterMCQSubmit}
          loading={posterLoading}
        />
      )}

      {/* Poster Resume Box */}
      {showPosterResumeBox && posterMCQData && (
        <View style={styles.posterResumeBox}>
          <TouchableOpacity
            style={styles.posterResumeContent}
            onPress={() => {
              setShowPosterResumeBox(false);
              setShowPosterMCQModal(true);
            }}
            activeOpacity={0.7}
          >
            <MaterialIcons name="rate-review" size={20} color="#31a8ff" />
            <Text style={styles.posterResumeText}>
              Resume Poster Customization ({posterMCQData.questions.length} questions)
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.posterResumeClose}
            onPress={() => {
              setShowPosterResumeBox(false);
              setPosterMCQData(null);
            }}
          >
            <MaterialIcons name="close" size={18} color="#8b949e" />
          </TouchableOpacity>
        </View>
      )}

      {/* Select Tool Overlay */}
      {shownImage && showSelectOverlay && (
        <SelectToolOverlay
          visible={showSelectOverlay}
          canvasWidth={canvasDimensions.width}
          canvasHeight={canvasDimensions.height}
          onSelectionCapture={handleSelectionCapture}
          onClose={() => setShowSelectOverlay(false)}
          imageUri={shownImage}
        />
      )}

      {shownImage && (
        <SmartLassoOverlay
          visible={showSmartLasso}
          onClose={() => setShowSmartLasso(false)}
          onSelectionCapture={handleLassoCapture}
          canvasWidth={canvasDimensions.width}
          canvasHeight={canvasDimensions.height}
          imageUri={shownImage}
        />
      )}

      {/* Sketch Color Selection Modal */}
      <SketchColorModal
        visible={showSketchColorModal}
        onClose={() => setShowSketchColorModal(false)}
        onColorSelect={handleSketchColorSelect}
      />

      {/* Color Adjustment Panel */}
      {currentImage && (
        <ColorAdjustmentPanel
          visible={showColorAdjustment}
          onClose={() => {
            setShowColorAdjustment(false);
            setColorAdjustments({ ...defaultAdjustments });
            setSelectedTool(null);
          }}
          onApply={handleColorAdjustmentApply}
          onPreview={handleColorPreview}
          imageUri={currentImage}
        />
      )}

      {/* Crop Modal */}
      {currentImage && (
        <CropModal
          visible={showCropModal}
          onClose={() => {
            setShowCropModal(false);
            setSelectedTool(null);
          }}
          onApplyCrop={handleCropApply}
          canvasWidth={canvasDimensions.width}
          canvasHeight={canvasDimensions.height}
          imageUri={currentImage}
        />
      )}

      <Modal visible={showLeaveModal} transparent animationType="fade" onRequestClose={() => setShowLeaveModal(false)}>
        <TouchableWithoutFeedback onPress={() => setShowLeaveModal(false)}>
          <View style={styles.modalOverlay}>
            <TouchableWithoutFeedback>
              <View style={styles.leaveModal}>
                <TouchableOpacity
                  style={styles.modalCloseButton}
                  onPress={() => setShowLeaveModal(false)}
                >
                  <MaterialIcons name="close" size={24} color="#ffffff" />
                </TouchableOpacity>

                <Text style={styles.leaveModalTitle}>Leave Editor?</Text>
                <TouchableOpacity
                  onPress={handleAddToProjects}
                  style={[styles.saveNameInput, styles.addToProjectButton]}
                  activeOpacity={0.85}
                >
                  <Text style={styles.saveLeaveButtonText}>Add To Project</Text>
                </TouchableOpacity>
                <TextInput
                  style={styles.saveNameInput}
                  value={newItemName}
                  onChangeText={setNewItemName}
                  placeholder="Edit name"
                  placeholderTextColor="#888"
                />
                <View style={styles.leaveModalButtons}>
                  <TouchableOpacity
                    onPress={handleLeave}
                    style={styles.leaveButton}
                  >
                    <Text style={styles.leaveButtonText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={handleSave}
                    style={styles.saveLeaveButton}
                  >
                    <Text style={styles.saveLeaveButtonText}>Save</Text>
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
                <Text style={styles.saveNameTitle}>Save To Project</Text>
                <Text style={styles.saveNameSubtitle}>Select a project to save your edit</Text>

                <ScrollView keyboardShouldPersistTaps="handled" style={styles.projectList} showsVerticalScrollIndicator={false}>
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

      {currentDrawingPaths.length > 0 && (
        <ViewShot
          ref={doodleOnlyRef}
          options={{ format: 'png', quality: 1.0 }}
          style={{
            position: 'absolute',
            left: -10000,
            top: -10000,
            width: canvasDimensions.width,
            height: canvasDimensions.height,
            backgroundColor: '#ffffff',
          }}
        >
          <DoodleOnlyCanvas
            canvasWidth={canvasDimensions.width}
            canvasHeight={canvasDimensions.height}
            paths={currentDrawingPaths}
          />
        </ViewShot>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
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
    // paddingVertical: 2,
    backgroundColor: '#1a1a1a',
    borderBottomWidth: 1,
    borderBottomColor: '#333',
    borderRadius: 50,
    zIndex: 1000,
    position: 'relative',
  },
  iconButton: {
    padding: 6,
    borderRadius: 8,
  },
  iconButtonActive: {
    backgroundColor: 'rgba(26, 115, 232, 0.2)',
  },
  iconButtonDisabled: {
    opacity: 0.3,
  },
  topBarActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  modeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#333',
  },
  modeButtonActive: {
    backgroundColor: '#31a8ff',
  },
  modeButtonText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '600',
  },
  canvasContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 10,
  },
  canvas: {
    backgroundColor: '#ffffff',
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 4,
  },
  referenceImage: {
    width: '100%',
    height: '100%',
    borderRadius: 8,
  },
  layerImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    borderRadius: 8,
  },
  floatingLayerControls: {
    position: 'absolute',
    bottom: 160,
    right: 16,
    flexDirection: 'column',
    gap: 12,
    zIndex: 5,
  },
  addLayerFloatingButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(26, 26, 26, 0.6)',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  viewLayersButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(26, 26, 26, 0.6)',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  layerCountBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    backgroundColor: '#e84545',
    borderRadius: 10,
    minWidth: 20,
    height: 20,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 6,
  },
  layerCountText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: 'bold',
  },
  bottomBar: {
    backgroundColor: '#000000ff',
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    paddingBottom: 8,
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 50,
  },
  bottomActions: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 24,
    paddingHorizontal: 20,
    marginBottom: 12,
    paddingTop: 12,
  },
  bottomActionButton: {
    padding: 8,
  },
  aiSidebarToggle: {
    position: 'absolute',
    right: 0,
    top: '45%',
    transform: [{ translateY: -160 }],
    width: 30,
    height: 50,
    borderTopLeftRadius: 12,
    borderBottomLeftRadius: 12,
    borderTopRightRadius: 0,
    borderBottomRightRadius: 0,
    backgroundColor: '#1a1a1a',
    borderWidth: 1,
    borderColor: '#303030',
    borderRightWidth: 0,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: -2, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 8,
    zIndex: 100,
    borderRightColor: 'transparent',
  },
  aiSidebarToggleOpen: {
    right: 82,
    borderRightWidth: 1,
    borderTopRightRadius: 0,
    borderBottomRightRadius: 0,
    backgroundColor: 'transparent',
  },
  inputBarWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginHorizontal: 8,
    gap: 8,
    backgroundColor: '#1a1a1a',
    borderTopRightRadius: 24,
    borderTopLeftRadius: 24,
    marginBottom: 8,
    marginTop: 4,
  },
  inputBarWrapperInnerDivider: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
    backgroundColor: '#2d2d2d',
    borderRadius: 24,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  inputBar: {
    flex: 1,
    justifyContent: 'center',
    height: 40,
    paddingHorizontal: 8,
    borderRadius: 18,
    backgroundColor: '#2d2d2d6a',
  },
  micButton: {
    padding: 4,
  },
  uploadButton: {
    padding: 4,
  },
  sendButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#2d2d2d6a',
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendButtonActive: {
    backgroundColor: '#31a8ff',
  },
  promptOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.50)',
    justifyContent: 'flex-end',
  },
  promptPanel: {
    backgroundColor: '#19191b',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    paddingTop: 16,
  },
  chatScroll: {
    paddingHorizontal: 16,
    paddingTop: 12,
    maxHeight: screenHeight * 0.4,
  },
  chatScrollContent: {
    paddingBottom: 12,
  },
  chatBubble: {
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginVertical: 5,
    maxWidth: '85%',
  },
  chatBubbleUser: {
    backgroundColor: '#31a8ff',
    alignSelf: 'flex-end',
  },
  chatBubbleAI: {
    backgroundColor: '#2f2f31',
    alignSelf: 'flex-start',
  },
  chatText: {
    fontSize: 15,
    lineHeight: 20,
  },
  chatTextUser: {
    color: '#ffffff',
  },
  chatTextAI: {
    color: '#e8e8e8',
  },
  errorText: {
    color: '#ff4444',
    textAlign: 'center',
    fontSize: 13,
    marginTop: 8,
    marginBottom: 8,
    paddingHorizontal: 16,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 12,
    marginBottom: 12,
    marginTop: 8,
    borderRadius: 24,
    paddingHorizontal: 12,
    paddingVertical: 6,
    gap: 8,
    backgroundColor: '#2a2a2c',
  },
  textInput: {
    flex: 1,
    fontSize: 15,
    maxHeight: 80,
    paddingVertical: 8,
    paddingHorizontal: 4,
    color: '#ffffff',
  },
  textInputDisabled: {
    opacity: 0.5,
    backgroundColor: '#1a1a1a',
  },
  referenceImagePreview: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 12,
    marginTop: 12,
    marginBottom: 8,
    gap: 12,
    position: 'relative',
  },
  referenceImageThumbnail: {
    width: 60,
    height: 60,
    borderRadius: 8,
    backgroundColor: '#2a2a2c',
  },
  referenceImageLabel: {
    color: '#31a8ff',
    fontSize: 12,
    flex: 1,
  },
  removeReferenceButton: {
    position: 'absolute',
    right: -8,
    top: -8,
    backgroundColor: '#e84545',
    borderRadius: 16,
    padding: 6,
    width: 32,
    height: 32,
    justifyContent: 'center',
    alignItems: 'center',
  },
  comparisonContainer: {
    position: 'relative',
    borderRadius: 8,
    overflow: 'hidden',
  },
  imageWrapper: {
    position: 'relative',
  },
  comparisonImage: {
    borderRadius: 8,
  },
  sliderHandle: {
    position: 'absolute',
    width: 44,
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
    top: 0,
  },
  sliderLine: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 3,
    backgroundColor: '#31a8ff',
  },
  sliderCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#31a8ff',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
  },
  labelContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    pointerEvents: 'none',
  },
  label: {
    position: 'absolute',
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  labelText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: 'bold',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  layersModal: {
    backgroundColor: '#1a1a1a',
    borderRadius: 16,
    width: '90%',
    maxWidth: 400,
    maxHeight: '70%',
  },
  layersHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#333',
  },
  layersTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#ffffff',
  },
  emptyLayersContainer: {
    padding: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyLayersText: {
    color: '#999',
    fontSize: 16,
    fontWeight: '600',
    marginTop: 16,
  },
  emptyLayersSubtext: {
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
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#2a2a2a',
  },
  layerThumbnail: {
    width: 60,
    height: 60,
    borderRadius: 8,
    backgroundColor: '#2a2a2c',
  },
  layerInfo: {
    flex: 1,
  },
  layerName: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 4,
  },
  layerStatus: {
    color: '#999',
    fontSize: 12,
  },
  leaveModal: {
    backgroundColor: '#1a1a1a',
    borderRadius: 16,
    padding: 24,
    width: '85%',
    maxWidth: 400,
    position: 'relative',
  },
  modalCloseButton: {
    position: 'absolute',
    top: 16,
    right: 16,
    padding: 4,
    zIndex: 1,
  },
  leaveModalTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#ffffff',
    marginBottom: 12,
    marginTop: 8,
  },
  leaveModalText: {
    fontSize: 14,
    color: '#cccccc',
    marginBottom: 24,
  },
  addToProjectButton: {
    backgroundColor: '#31a8ff',
    borderColor: '#31a8ff',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  leaveModalButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  leaveButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: '#e84545',
    alignItems: 'center',
  },
  leaveButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
  },
  saveLeaveButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    backgroundColor: '#31a8ff',
    alignItems: 'center',
  },
  saveLeaveButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
  },
  sidebarBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'transparent',
    zIndex: 98,
  },
  posterResumeBox: {
    position: 'absolute',
    bottom: 100,
    left: 20,
    right: 20,
    backgroundColor: '#161b22',
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
    borderWidth: 1,
    borderColor: '#30363d',
    zIndex: 1000,
  },
  posterResumeContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  posterResumeButton: {
    flex: 1,
    flexDirection: 'column',
    gap: 4,
  },
  posterResumeText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '600',
  },
  posterResumeSubtext: {
    color: '#8b949e',
    fontSize: 12,
  },
  posterResumeClose: {
    padding: 8,
    marginLeft: 8,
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
  blurModalContent: {
    backgroundColor: '#1a1a1a',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingTop: 12,
    paddingBottom: 20,
    paddingHorizontal: 20,
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 100,
  },
  blurModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  blurModalTitle: {
    color: '#ffffff',
    fontSize: 20,
    fontWeight: '600',
  },
  sliderContainer: {
    marginVertical: 8,
  },
  sliderHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sliderLabel: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '500',
  },
  sliderValue: {
    color: '#31a8ff',
    fontSize: 16,
    fontWeight: '600',
  },
  slider: {
    width: '100%',
    height: 40,
  },
  blurModalFooter: {
    marginTop: 8,
    alignItems: 'center',
  },
  blurModalHint: {
    color: '#888',
    fontSize: 14,
    textAlign: 'center',
  },
  sharpenOverlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'transparent',
  },
  sharpenUIContainer: {
    backgroundColor: '#000000',
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    paddingBottom: 8,
  },
  sharpenHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
  },
  sharpenCloseButton: {
    padding: 8,
  },
  sharpenTitle: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '600',
    flex: 1,
    textAlign: 'center',
    marginLeft: -32, // Offset the close button width to center the title
  },
  sharpenActions: {
    flexDirection: 'row',
    gap: 12,
  },
  sharpenActionButton: {
    padding: 8,
  },
  sharpenSliderContainer: {
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  sharpenLabel: {
    color: '#ffffff',
    fontSize: 16,
    marginBottom: 8,
    textAlign: 'center',
  },
  sharpenSlider: {
    width: '100%',
    height: 40,
  },
  sharpenLabelsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  sharpenSliderLabel: {
    color: '#999',
    fontSize: 12,
  },
});