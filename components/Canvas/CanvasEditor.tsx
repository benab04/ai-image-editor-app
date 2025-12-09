import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import Slider from '@react-native-community/slider';
import * as ImagePicker from 'expo-image-picker';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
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
  View,
  useWindowDimensions
} from 'react-native';
import { SafeAreaView } from "react-native-safe-area-context";
import ViewShot from 'react-native-view-shot';
import { useCameraFlow } from '../../contexts/CameraFlowContext';
import { useCanvas } from '../../contexts/CanvasContext';
import { useDoodle } from '../../contexts/DoodleContext';
import { useEditor } from '../../contexts/EditorContext';
import { useImage } from '../../contexts/ImageContext';
import { usePromptSaving } from '../../contexts/PromptSavingContext';
import { AspectRatioService } from '../../services/AspectRatioService';
import { DoodleService } from '../../services/DoodleService';
import whiteimg from '../assets/images/white_image.jpeg';

import toast from 'react-hot-toast';
import { MESSAGE_SETS, useAnimatedMessages } from '../../hooks/useAnimatedMessages';
import { addNewPrompt } from '../../services/ImageRefineService';
import LayerSegmentationService from '../../services/LayerSegmentationService';
import LayersTextPromptService from '../../services/LayersTextPromptService';
import { GenerateResponse, PosterService } from '../../services/PosterService';
import { StyleTransferByTextandImageService } from '../../services/StyleTransferByTextandImageService';
import { compositeLayersOnBlackCanvas } from '../../utils/imageComposition';
import { getImageForApiCall } from '../../utils/layerImageSelector';
import { convertSegmentedLayersToLayers } from '../../utils/layerUtils';
import { combineMasks } from '../../utils/maskComposition';
import { clearCanvasSessionId, getOrCreateCanvasSessionId } from '../../utils/sessionUtils';
import DoodleLoading from '../Loading Screens/DoodleLoading';
import LayerSegmentationLoading from '../Loading Screens/LayerSegmentationLoading';
import PosterLoading from '../Loading Screens/PosterLoading';
import ReplicationLoading from '../Loading Screens/ReplicationLoading';
import StyleTransferByTextLoading from '../Loading Screens/StyleTransferByTextLoading';
import AIToolsModal from './AIToolsModal';
import AspectRatioModal from './AspectRatioModal';
import BlurPenImage, { BlurPathData } from './BlurPenImage';
import ColorAdjustmentPanel, { ColorAdjustments, defaultAdjustments } from './ColorAdjustmentPanel';
import ControlAIModal from './ControlAIModal';
import DoodleOnlyCanvas from './DoodleOnlyCanvas';
import DrawingCanvas, { PathData } from './DrawingCanvas';
import FilteredImage from './FilteredImage';
import FiltersModal from './FiltersModal';
import GestureCoordinator from './GestureCoordinator';
import ImageRefineModal from './ImageRefineModal';
import LayersComposition from './LayersComposition';
import LayerThumbnail from './LayerThumbnail';
import CropModal from './Manual Editor Tools/CropModal';
import LayersModal from './Manual Editor Tools/LayersModal';
import SelectToolOverlay from './Manual Editor Tools/SelectToolOverlay';
import PosterMCQModal from './PosterMCQModal';
import PromptInputModal from './PromptInputModal';
import ReferenceImageModal from './ReferenceImageModal';
import ReplicationModal from './ReplicationModal';
import ShareModal from './ShareModal';
import SharpenModal from './SharpenModal';
import SketchColorModal from './SketchColorModal';
import SmartSuggestions from './SmartSuggestions';
import TextOverlay, { TextElement } from './TextOverlay';
import ZoomableCanvasView from './ZoomableCanvasView';

type ChatMessage = {
  from: 'user' | 'ai';
  text: string;
};

export default function CanvasEditor({ canvasSize, dimensions }: { canvasSize: string, dimensions: string }) {
  // Use responsive window dimensions hook
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const [promptText, setPromptText] = useState<string>('');
  const [showReplicationModal, setShowReplicationModal] = useState(false);
  const [showReplicationLoading, setShowReplicationLoading] = useState(false);
  const [showAISidebar, setShowAISidebar] = useState(false);
  const [showAdvancedModeModal, setShowAdvancedModeModal] = useState(false);
  const [showPromptModal, setShowPromptModal] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [showAspectRatioModal, setShowAspectRatioModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const [doodleProcessing, setDoodleProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [canSendButton, setCanSendButton] = useState(false);
  const [showComparisonSlider, setShowComparisonSlider] = useState(false);
  const [showLayersModal, setShowLayersModal] = useState(false);
  const [currentMode, setCurrentMode] = useState<'ai' | 'manual'>('ai'); // 'ai' = Basic, 'manual' = Advanced

  const [previousImage, setPreviousImage] = useState<string | null>(null);
  const [currentImage, setCurrentImage] = useState<string | null>(null);
  const [firstOriginalImage, setFirstOriginalImage] = useState<string | null>(null); // Track very first image for drag-drop slider
  const [hasRedoAvailable, setHasRedoAvailable] = useState(false);
  const [referenceImageForStyle, setReferenceImageForStyle] = useState<string | null>(null);
  const [isReferenceFromPlusButton, setIsReferenceFromPlusButton] = useState(false);
  const [sliderPosition, setSliderPosition] = useState(0.1);

  // Aspect ratio history for undo/redo
  const [aspectRatioHistory, setAspectRatioHistory] = useState<string[]>([dimensions]);
  const [aspectRatioIndex, setAspectRatioIndex] = useState(0);

  // Layer management
  const [layers, setLayers] = useState<{ id: string; uri: string; maskUri?: string; name: string; visible: boolean; opacity: number }[]>([]);
  const [selectedLayer, setSelectedLayer] = useState<{ id: string; uri: string; maskUri?: string; name: string; visible: boolean; opacity: number } | null>(null);
  const [deletedLayersHistory, setDeletedLayersHistory] = useState<{ id: string; uri: string; maskUri?: string; name: string; visible: boolean; opacity: number; deletedAt: number }[]>([]);
  const [layer0Visible, setLayer0Visible] = useState<boolean>(true);
  const [hasLayerized, setHasLayerized] = useState<boolean>(false); // Track if layerize has been pressed
  const [isolatedLayerId, setIsolatedLayerId] = useState<string | null>(null);
  const [canvasSessionId, setCanvasSessionId] = useState<string | null>(null);
  const [baseLayer0Image, setBaseLayer0Image] = useState<string | null>(null); // Store the original Layer 0 image that never changes

  // Handle layer deletion with undo support
  const handleDeleteLayer = (layerId: string, deletedLayer: { id: string; uri: string; maskUri?: string; name: string; visible: boolean; opacity: number }) => {
    // Add to deleted history for undo
    setDeletedLayersHistory(prev => [...prev, { ...deletedLayer, deletedAt: Date.now() }]);
  };

  // Handle undo delete
  const handleUndoDelete = () => {
    if (deletedLayersHistory.length > 0) {
      const lastDeleted = deletedLayersHistory[deletedLayersHistory.length - 1];
      // Restore the layer at the end
      setLayers(prev => {
        const updated = [...prev, { ...lastDeleted }];
        // Update all layer names to reflect correct indices
        return updated.map((layer, index) => ({
          ...layer,
          name: `Layer ${index + 1}`,
        }));
      });
      // Remove from history
      setDeletedLayersHistory(prev => prev.slice(0, -1));
    }
  };

  const [showPromptInputModal, setShowPromptInputModal] = useState(false);
  const [editingLoading, setEditingLoading] = useState(false);
  const [composeLoading, setComposeLoading] = useState(false);
  const [mergeLoading, setMergeLoading] = useState(false);
  const [isBlankCanvas, setIsBlankCanvas] = useState(false);

  // Drawing states
  const [selectedTool, setSelectedTool] = useState<string | null>(null);
  const [drawingColor, setDrawingColor] = useState<string | null>(null);
  const [sketchBrushSize, setSketchBrushSize] = useState<number>(4);
  const [currentDrawingPaths, setCurrentDrawingPaths] = useState<PathData[]>([]);
  const [pendingDoodle, setPendingDoodle] = useState<PathData[] | null>(null);
  const [transform, setTransform] = useState({ scale: 1, translateX: 0, translateY: 0 });

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const chatAppearAnim = useRef(new Animated.Value(0)).current;
  const chatScrollRef = useRef<ScrollView | null>(null);
  const canvasRef = useRef<any>(null);
  const doodleOnlyRef = useRef<any>(null);
  const promptInputRef = useRef<any>(null);

  const router = useRouter();
  const { cameraImage, setCameraImage } = useCameraFlow();
  const { clear, projectId, itemId, itemName, imageUri: paramImageUri } = useLocalSearchParams<{
    clear?: string;
    projectId?: string;
    itemId?: string;
    projectName?: string;
    itemName?: string;
    imageUri?: string;
  }>();
  const { sharedImage, setSharedImage } = useImage();
  const { setSavedPrompt, setGeneratedImage } = usePromptSaving();

  const {
    setEditorMode,
    canvasImage,
    setCanvasImage,
    setReferenceImage,
    addToHistory,
    textElements,
    setTextElements,
    canRedo: canRedoFromContext,
  } = useEditor();

  const { initialMode, disabledButtons } = useCanvas();

  const { clearAllState } = useEditor();
  const { clearCameraFlow } = useCameraFlow();
  const { clearCanvasData } = useCanvas();
  const { clearAllDoodle } = useDoodle();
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

  const [isTextToolActive, setIsTextToolActive] = useState(false);
  const [isTextEditorOpen, setIsTextEditorOpen] = useState(false);

  const [showIdeationModal, setShowIdeationModal] = useState(false);
  const [showControlAIModal, setShowControlAIModal] = useState(false);
  const [showAIStudioModal, setShowAIStudioModal] = useState(false);
  const [hideBottomActions, setHideBottomActions] = useState(false);
  const [showRefineModal, setShowRefineModal] = useState(false);
  const [initialRefinePrompt, setInitialRefinePrompt] = useState<string | null>(null);
  const [initialRefineSliderValue, setInitialRefineSliderValue] = useState<number | null>(null);
  const [hasKkRequestMade, setHasKkRequestMade] = useState(false);
  const [prevPrompts, setPrevPrompts] = useState<string[]>([]); // All previous prompts from /api/v1/kk/add
  const [prevSliders, setPrevSliders] = useState<number[]>([]); // All previous slider values (0-1 range)
  const [originalImageForKk, setOriginalImageForKk] = useState<string | null>(null); // Original image for /api/v1/kk/process
  const [showSelectOverlay, setShowSelectOverlay] = useState(false);
  const [showSketchColorModal, setShowSketchColorModal] = useState(false);
  const [showCropModal, setShowCropModal] = useState(false);
  const [showFiltersModal, setShowFiltersModal] = useState(false);
  const [showSharpenModal, setShowSharpenModal] = useState(false);

  const [showSmartLasso, setShowSmartLasso] = useState(false);
  const [showReferenceImageModal, setShowReferenceImageModal] = useState(false);
  const [tempReferenceImageUri, setTempReferenceImageUri] = useState<string | null>(null);
  const [showShareModal, setShowShareModal] = useState(false);

  // Color adjustment states
  const [showColorAdjustment, setShowColorAdjustment] = useState(false);
  const [colorAdjustments, setColorAdjustments] = useState<ColorAdjustments>({ ...defaultAdjustments });

  // Poster mode states
  const [isPosterMode, setIsPosterMode] = useState(false);
  const [isPosterActive, setIsPosterActive] = useState(false);
  const [posterMCQData, setPosterMCQData] = useState<GenerateResponse | null>(null);
  const [showPosterMCQModal, setShowPosterMCQModal] = useState(false);
  const [posterLoading, setPosterLoading] = useState(false);
  const [showPosterResumeBox, setShowPosterResumeBox] = useState(false);
  const [posterGeneratedImage, setPosterGeneratedImage] = useState<string | null>(null);
  const [posterTextQuestion, setPosterTextQuestion] = useState<any>(null);
  const [posterSessionId, setPosterSessionId] = useState<string | null>(null);
  const [isTextOverlayStage, setIsTextOverlayStage] = useState(false);
  const [dndComposing, setDndComposing] = useState(false);
  const [isDragDropDragging, setIsDragDropDragging] = useState(false);
  const [isDragDropModeActive, setIsDragDropModeActive] = useState(false);

  // Animated messages state
  const [currentApiType, setCurrentApiType] = useState<'replication' | 'doodle' | 'styleTransfer' | 'poster' | 'layerSegmentation' | null>(null);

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
    // console.log('🔄 Blur refs updated - index:', blurHistoryIndex, 'history length:', blurHistory.length);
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
  // Redo should only be enabled if we're not at the end of main edit history AND there's something to redo
  // After a new action (like crop), we're at the end of history, so redo should be disabled
  const canRedo = (canRedoBlur || hasRedoAvailable || canRedoDoodle) && canRedoFromContext;



  // Animated messages hook
  const animatedMessages = useAnimatedMessages({
    messages: currentApiType ? MESSAGE_SETS[currentApiType] : [],
    onMessageComplete: (message) => {
      setChatMessages(msgs => [...msgs, { from: 'ai', text: message }]);
    },
    onAllComplete: () => {
      console.log('✅ All animated messages complete');
    },
    enabled: currentApiType !== null && (loading || posterLoading || doodleProcessing),
  });

  // Handler for applying Smart Suggestions processed images
  const handleApplySuggestionImage = (imageBase64: string) => {
    console.log('🎨 Applying Smart Suggestion result to canvas');

    // Convert base64 to data URI if not already
    const dataUri = imageBase64.startsWith('data:')
      ? imageBase64
      : `data:image/jpeg;base64,${imageBase64}`;

    // Set previous image BEFORE updating current image to enable comparison slider
    // This allows users to compare the before/after using the slider
    setPreviousImage(currentImage);
    setCurrentImage(dataUri);
    setHasRedoAvailable(false);

    // Enable comparison slider so user can see the change
    setShowComparisonSlider(true);
    console.log('✅ Previous image set for comparison slider - slider should now be enabled');

    setCanvasImage(dataUri);
    addToHistory(dataUri);

    // Update PromptSavingContext so ImageRefineModal slider can work
    setGeneratedImage(dataUri);
    setSavedPrompt('enhance image'); // Set a default prompt for SmartSuggestions

    console.log('✅ Smart Suggestion image applied to canvas');
  };

  const handleTextToolPress = () => {
    // Toggle text tool if already active
    if (selectedTool === 'add-text') {
      console.log('📝 Text tool deactivated');
      setIsTextToolActive(false);
      setSelectedTool(null);
      setShowAISidebar(false);
      return;
    }

    console.log('📝 Text tool activated');
    setIsTextToolActive(true);
    setSelectedTool('add-text');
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

  const handleSketchColorSelect = (color: string, brushSize: number) => {
    console.log('🎨 Sketch color selected:', color, 'Brush size:', brushSize);
    setDrawingColor(color);
    setSketchBrushSize(brushSize);
    setSelectedTool('sketch_to_image');
    setIsTextToolActive(false);
    setIsPosterMode(false); // Ensure poster mode is off

    const existingPaths = getCurrentPaths();
    console.log('📝 Loading existing paths for sketch_to_image:', existingPaths.length);
    setCurrentDrawingPaths(existingPaths);

    // Ensure drawing is enabled
    console.log('✅ Sketch-to-image enabled with color:', color, 'and brush size:', brushSize);
  };

  const handleTextsChange = (texts: TextElement[]) => {
    console.log('📝 Text elements updated:', texts.length);
    setTextElements(texts);
  };

  const handleMicPress = () => {
    // Voice recognition functionality removed - icon kept for future implementation
    console.log('🎤 Mic button pressed - feature not yet implemented');
  };

  const handleAdjustmentSelect = (
    adjustmentType: 'sharpen' | 'blur'
  ) => {
    console.log('🎨 Adjustment selected:', adjustmentType);

    if (adjustmentType === 'sharpen') {
      console.log('✨ Opening sharpen modal');
      setShowSharpenModal(true);
    } else if (adjustmentType === 'blur') {
      console.log('🌫️ Activating blur pen mode');
      setIsBlurEnabled(true);
      setSelectedTool(null);
      setIsTextToolActive(false);
    }

    setShowAISidebar(false);
  };







  const handleApplySharpen = (sharpenedImageUri: string) => {
    console.log('✨ Applying sharpened image');

    setPreviousImage(currentImage);
    setCurrentImage(sharpenedImageUri);
    setHasRedoAvailable(false);

    setCanvasImage(sharpenedImageUri);
    addToHistory(sharpenedImageUri);
    setOriginalImage(sharpenedImageUri);
    setCapturedCompositeImage(sharpenedImageUri);
    setSharedImage(sharpenedImageUri);

    setShowSharpenModal(false);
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
      let errMessage = error.message || 'Failed to change aspect ratio';

      // Handle network errors
      if (error.code === 'ERR_NETWORK' || error.code === 'ERR_NETWORK_CHANGED' ||
        error.message?.includes('Network Error') || error.message?.includes('ERR_NETWORK_CHANGED') ||
        error.message?.includes('net::ERR_NETWORK_CHANGED')) {
        errMessage = "Network error. Please try again.";
      } else if (error.code === 'ECONNABORTED' || error.message?.includes('timeout')) {
        errMessage = "Request timeout. Please try again.";
      }

      console.error('❌ Error changing aspect ratio:', error);
      setErrorMsg(errMessage);
      toast.error(errMessage);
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
    // console.log('🟦 Blur paths changed:', newPaths.length);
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



  // Handle drag-drop compose completion
  const handleDragDropComplete = (newImageUri: string) => {
    console.log('✅ Drag-drop compose completed');

    // Save the FIRST original image (before any drag-drop operations) for slider comparison
    if (!firstOriginalImage && currentImage) {
      setFirstOriginalImage(currentImage);
      console.log('💾 Saved first original image for slider comparison');
    }

    // Only update previousImage if the image actually changed (not a failed operation returning the same image)
    if (newImageUri !== currentImage) {
      setPreviousImage(currentImage); // Compare with previous iteration, not first original
      setCurrentImage(newImageUri);
      setHasRedoAvailable(false);

      setCanvasImage(newImageUri);
      addToHistory(newImageUri);
      setOriginalImage(newImageUri);
      setCapturedCompositeImage(newImageUri);
      setSharedImage(newImageUri);
    } else {
      console.log('⚠️ Operation returned the same image - not updating state');
    }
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

  // Watch sharedImage directly to handle images from external sources (like AdobeStockModal)
  useEffect(() => {
    if (sharedImage && sharedImage !== currentImage && sharedImage !== canvasImage) {
      console.log('🖼️ Shared image changed from external source (e.g., AdobeStockModal)');

      // Only update if we don't already have this image
      if (!currentImage || (currentImage !== sharedImage && !currentImage.includes(sharedImage) && !sharedImage.includes(currentImage))) {
        console.log('✅ Loading shared image into canvas');
        setOriginalImage(sharedImage);
        setCurrentImage(sharedImage);
        setPreviousImage(null);
        setHasRedoAvailable(false);
        setReferenceImage(sharedImage);
        setCapturedCompositeImage(sharedImage);
        setIsBlankCanvas(false);
        addToHistory(sharedImage);
        setCanvasImage(sharedImage);
      }
    }
  }, [sharedImage, currentImage, canvasImage]);

  useEffect(() => {
    const existingPaths = getCurrentPaths();
    if (existingPaths.length > 0) {
      // console.log('🎨 Loading existing paths from doodle history:', existingPaths.length);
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

    // Reset drag-drop mode when other tools are selected
    if (toolId !== 'drag-drop') {
      setIsDragDropModeActive(false);
    }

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
      setShowAISidebar(false);
      return;
    }

    // Handle sharpen tool
    if (toolId === 'sharpen') {
      console.log('✨ Sharpen tool activated');
      setShowSharpenModal(true);
      return;
    }

    // Handle blur tool
    if (toolId === 'blur') {
      console.log('🌫️ Blur tool activated');
      setIsBlurEnabled(true);
      setSelectedTool(null);
      setIsTextToolActive(false);
      return;
    }

    // Handle poster mode
    if (toolId === 'poster') {
      console.log('🎨 Poster mode toggled');
      // Toggle poster mode on/off
      const newPosterMode = !isPosterMode;
      setIsPosterMode(newPosterMode);
      setIsPosterActive(newPosterMode);
      setSelectedTool(newPosterMode ? 'poster' : null);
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
    } catch (error: any) {
      let errMessage = 'Failed to apply color adjustments. Please try again.';

      // Handle network errors
      if (error.code === 'ERR_NETWORK' || error.code === 'ERR_NETWORK_CHANGED' ||
        error.message?.includes('Network Error') || error.message?.includes('ERR_NETWORK_CHANGED') ||
        error.message?.includes('net::ERR_NETWORK_CHANGED')) {
        errMessage = "Network error. Please try again.";
      } else if (error.code === 'ECONNABORTED' || error.message?.includes('timeout')) {
        errMessage = "Request timeout. Please try again.";
      } else if (error.message) {
        errMessage = error.message;
      }

      console.error('❌ Error applying color adjustments:', error);
      setShowColorAdjustment(false);
      toast.error(errMessage);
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
        setHasRedoAvailable(false); // Clear redo availability after new action
        setCanvasImage(result.uri);
        addToHistory(result.uri); // This will clear future history and set historyIndex to end
        setOriginalImage(result.uri);
        setCapturedCompositeImage(result.uri);
        setSharedImage(result.uri);
        // Clear blur and doodle redo history after crop (new action)
        // Note: canRedoBlur and canRedoDoodle will be false if their histories are empty
      }

      setShowCropModal(false);
    } catch (error: any) {
      let errMessage = 'Failed to crop image. Please try again.';

      // Handle network errors
      if (error.code === 'ERR_NETWORK' || error.code === 'ERR_NETWORK_CHANGED' ||
        error.message?.includes('Network Error') || error.message?.includes('ERR_NETWORK_CHANGED') ||
        error.message?.includes('net::ERR_NETWORK_CHANGED')) {
        errMessage = "Network error. Please try again.";
      } else if (error.code === 'ECONNABORTED' || error.message?.includes('timeout')) {
        errMessage = "Request timeout. Please try again.";
      } else if (error.message) {
        errMessage = error.message;
      }

      console.error('❌ Error applying crop:', error);
      toast.error(errMessage);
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

  // Track recent drawing end to avoid accidental segmentation immediately after drawing
  const lastDrawingEndRef = useRef<number | null>(null);

  const wrappedHandleDrawingComplete = (newPaths: PathData[]) => {
    handleDrawingComplete(newPaths);
    lastDrawingEndRef.current = Date.now();
  };

  const captureDoodleImage = async (): Promise<string | null> => {
    try {
      console.log('📸 Attempting to capture composite image...');

      // On web, use web-compatible method to generate composite
      if (Platform.OS === 'web') {
        if (!currentImage) {
          console.error('❌ No base image available for composite capture');
          return null;
        }

        // If no drawing paths, just return the base image
        if (!currentDrawingPaths || currentDrawingPaths.length === 0) {
          console.log('⚠️ No drawing paths, returning base image as composite');
          return currentImage;
        }

        try {
          const { generateCompositeImageWeb } = await import('../../utils/doodleUtils');
          const compositeUri = await generateCompositeImageWeb(
            currentImage,
            currentDrawingPaths,
            canvasDimensions.width,
            canvasDimensions.height
          );
          console.log('✅ Generated composite image on web:', compositeUri.substring(0, 100));
          return compositeUri;
        } catch (error) {
          console.error('❌ Error generating composite image on web:', error);
          console.log('⚠️ Using current image as fallback for composite');
          return currentImage;
        }
      }

      // On native, use ViewShot
      if (!canvasRef.current) {
        console.error('❌ Canvas ref is not available');
        return currentImage || null;
      }

      await new Promise(resolve => setTimeout(resolve, 200));

      const viewShotRef = canvasRef.current;
      if (viewShotRef && viewShotRef.capture) {
        const uri = await viewShotRef.capture();
        console.log('✅ Captured composite image (native):', uri.substring(0, 100));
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

  const captureDoodleOnly = async (): Promise<string | null> => {
    try {
      console.log('📸 Attempting to capture doodle-only...');

      // On web, generate the doodle-only image programmatically from paths
      if (Platform.OS === 'web') {
        if (currentDrawingPaths.length === 0) {
          console.warn('⚠️ No drawing paths available for doodle-only capture');
          return null;
        }

        try {
          const { generateDoodleOnlyImageWeb } = await import('../../utils/doodleUtils');
          const doodleOnlyUri = await generateDoodleOnlyImageWeb(
            currentDrawingPaths,
            canvasDimensions.width,
            canvasDimensions.height
          );
          console.log('✅ Generated doodle-only image on web:', doodleOnlyUri.substring(0, 100));
          return doodleOnlyUri;
        } catch (error) {
          console.error('❌ Error generating doodle-only image on web:', error);
          return null;
        }
      }

      // On native, use ViewShot
      if (!doodleOnlyRef.current) {
        console.error('❌ Doodle-only ref is not available');
        return null;
      }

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
    if (currentDrawingPaths.length === 0) return;

    // Only check layers if layers exist (hasLayerized is true)
    let imageResult: { imageUri: string | null; errorMessage: string | null } | null = null;
    if (hasLayerized && layers.length > 0) {
      // Check layer visibility and get the image to use
      imageResult = getImageForApiCall(layers, layer0Visible, originalImage || currentImage);
      if (!imageResult.imageUri) {
        toast.error(imageResult.errorMessage || 'Select 1 layer');
        return;
      }
    }

    setLoading(true);
    setCurrentApiType('doodle');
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

      const originalImg = imageResult?.imageUri || originalImage || currentImage;
      if (!originalImg) {
        console.warn('⚠️ No image available for doodle processing');
        return;
      }

      console.log('✅ All two images captured successfully');
      console.log('  📦 Original:', originalImg.substring(0, 50));
      console.log('  📦 Composite:', compositeImageUri.substring(0, 50));

      const result = await DoodleService.processDoodle(
        originalImg,
        compositeImageUri,
        doodleOnlyImageUri
      );

      if (result.success && result.imageUri) {
        console.log('✅ Doodle processed successfully');
        console.log('🖼️ Result image URI:', result.imageUri.substring(0, 100) + '...');
        console.log('🖼️ Result image URI length:', result.imageUri.length);
        console.log('🖼️ Result image URI type:', result.imageUri.startsWith('data:') ? 'data URI' : 'other');

        // Validate the image URI before setting
        if (!result.imageUri || result.imageUri.trim().length === 0) {
          throw new Error('Received empty image URI from doodle processing');
        }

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

        console.log('✅ All state updated with result image');
      } else {
        const errMessage = result.errorMessage || "Could not process doodle.";
        console.error('❌ Doodle processing failed:', errMessage);
        setErrorMsg(errMessage);
        setChatMessages(msgs => [...msgs, { from: "ai", text: errMessage }]);
        toast.error(errMessage);
      }
    } catch (err: any) {
      let errMessage = "Doodle processing failed. Please try again.";

      // Handle specific error types
      if (err.code === 'ERR_NETWORK' || err.code === 'ERR_NETWORK_CHANGED' ||
        err.message?.includes('Network Error') || err.message?.includes('ERR_NETWORK_CHANGED') ||
        err.message?.includes('net::ERR_NETWORK_CHANGED')) {
        errMessage = "Network error. Please try again.";
      } else if (err.code === 'ECONNABORTED' || err.message?.includes('timeout')) {
        errMessage = "Request timeout. Please try again.";
      } else if (err.message) {
        errMessage = err.message;
      }

      console.error('❌ Error processing doodle:', err);
      setErrorMsg(errMessage);
      setChatMessages(msgs => [...msgs, { from: "ai", text: errMessage }]);
      toast.error(errMessage);
    } finally {
      setLoading(false);
      setCurrentApiType(null);
      animatedMessages.reset();
    }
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
    setHasLayerized(false); // Reset layerize state when canvas is cleared
    setBaseLayer0Image(null); // Clear base Layer 0 image when canvas is cleared
    setTextElements([]);
    setIsTextToolActive(false);
    // Clear old generated images
    setPosterGeneratedImage(null);
    setPosterMCQData(null);
    setShowPosterMCQModal(false);
    setIsPosterMode(false);
    setIsPosterActive(false);
    setIsTextOverlayStage(false);
    setPosterTextQuestion(null);
    setPosterSessionId(null);
  }

  useEffect(() => { if (clear === '1') clearCanvasState(); }, [clear]);
  useEffect(() => { if (initialMode) setEditorMode(initialMode); }, [initialMode]);

  // Clear old generated images when component unmounts or when navigating away
  useEffect(() => {
    return () => {
      // Cleanup: clear old generated images when component unmounts
      setPosterGeneratedImage(null);
      setPosterMCQData(null);
      setShowPosterMCQModal(false);
    };
  }, []);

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

      // Note: Layerize button should be pressed manually to segment image
      // Removed automatic segmentation call
    }
  }, [cameraImage]);

  // Load image from URL params when opening a saved project
  useEffect(() => {
    if (paramImageUri) {
      console.log('📁 Loading image from saved project:', paramImageUri.substring(0, 50));
      console.log('  🗂️ Project ID:', projectId);
      console.log('  🗂️ Item ID:', itemId);

      // Load image data asynchronously if it's a file path
      (async () => {
        try {
          let imageData = paramImageUri;

          console.log('🖼️ Setting image data, length:', imageData.length);
          setOriginalImage(imageData);
          setCurrentImage(imageData);
          setPreviousImage(null);
          setHasRedoAvailable(false);
          setReferenceImage(imageData);
          addToHistory(imageData);
          setIsBlankCanvas(false);

          clearDoodleHistory();
          setCurrentDrawingPaths([]);
          setPendingDoodle(null);

          setCapturedCompositeImage(imageData);
          setSharedImage(imageData);

          console.log('✅ Project image loaded successfully');
        } catch (error) {
          console.error('❌ Error loading project image:', error);
        }
      })();
    }
  }, [paramImageUri, projectId, itemId]);

  // Initialize blank canvas ONLY on first load without any image
  const [hasInitialized, setHasInitialized] = useState(false);
  const [isInitializing, setIsInitializing] = useState(false);

  useEffect(() => {
    // Skip if already initialized or currently initializing
    if (hasInitialized || isInitializing) return;

    const initializeBlankCanvas = async () => {
      // Only create blank canvas if we have absolutely no images at all
      // Check canvasImage from context as well (it might be set before currentImage state updates)
      const hasAnyImage = currentImage || cameraImage || paramImageUri || sharedImage || originalImage || canvasImage;

      if (hasAnyImage) {
        // If we have any image, don't create blank canvas
        console.log('📸 Image exists, skipping blank canvas creation');
        setHasInitialized(true);
        return;
      }

      // Only create blank canvas if dimensions are set (meaning user selected an option)
      if (!dimensions) {
        console.log('⏳ Waiting for dimensions to be set...');
        // Show white image immediately while waiting for dimensions
        if (!currentImage) {
          setCurrentImage(whiteimg);
        }
        return;
      }

      // Show white image immediately while generating blank canvas
      if (!currentImage) {
        setCurrentImage(whiteimg);
      }

      try {
        setIsInitializing(true);
        console.log('📄 Initializing blank canvas with dimensions:', dimensions);
        const { generateBlankCanvas } = await import('../../utils/imageUtils');
        const blankCanvasUri = await generateBlankCanvas(dimensions);

        console.log('✅ Blank canvas initialized:', blankCanvasUri.substring(0, 50));

        // Set all states at once to prevent multiple re-renders
        setCurrentImage(blankCanvasUri);
        setOriginalImage(blankCanvasUri);
        setReferenceImage(blankCanvasUri);
        setCapturedCompositeImage(blankCanvasUri);
        setSharedImage(blankCanvasUri);
        setIsBlankCanvas(true);
        addToHistory(blankCanvasUri);

        setHasInitialized(true);
        setIsInitializing(false);
      } catch (error) {
        console.error('❌ Failed to initialize blank canvas:', error);
        // Keep white image if generation fails
        if (!currentImage) {
          setCurrentImage(whiteimg);
        }
        setHasInitialized(true);
        setIsInitializing(false);
      }
    };

    initializeBlankCanvas();
  }, [dimensions, currentImage, cameraImage, paramImageUri, sharedImage, originalImage, canvasImage, hasInitialized, isInitializing]);

  // Generate canvas session ID when screen is focused
  useFocusEffect(
    useCallback(() => {
      // Clear any existing session ID first, then generate a new one
      clearCanvasSessionId().then(() => {
        getOrCreateCanvasSessionId().then((sessionId) => {
          setCanvasSessionId(sessionId);
          console.log('🎨 Canvas session ID generated:', sessionId);
        });
      });

      // Cleanup: clear session ID when screen loses focus
      return () => {
        clearCanvasSessionId();
        setCanvasSessionId(null);
      };
    }, [])
  );

  const handleLeave = useCallback(() => {
    // Clear canvas session ID when leaving
    clearCanvasSessionId();
    setCanvasSessionId(null);
    clearAllState();
    clearCameraFlow();
    clearCanvasData();
    clearAllDoodle();
    // Clear old generated images
    setPosterGeneratedImage(null);
    setPosterMCQData(null);
    setShowPosterMCQModal(false);
    setIsPosterMode(false);
    setIsPosterActive(false);
    setIsTextOverlayStage(false);
    setPosterTextQuestion(null);
    setPosterSessionId(null);
    router.replace('/');
  }, [clearAllState, clearCameraFlow, clearCanvasData, clearAllDoodle, router]);

  useEffect(() => {
    const backAction = () => {
      // Clear canvas session ID when back button is pressed
      handleLeave();
      return true;
    };

    const backHandler = BackHandler.addEventListener('hardwareBackPress', backAction);

    return () => {
      backHandler.remove();
      // Clear session ID when component unmounts
      clearCanvasSessionId();
      setCanvasSessionId(null);
    };
  }, [handleLeave]);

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

  // Sync hideBottomActions with showAIStudioModal
  useEffect(() => {
    setHideBottomActions(showAIStudioModal);
  }, [showAIStudioModal]);

  const handleSend = async () => {
    // If there are drawing paths, process doodle regardless of canSendButton
    if (currentDrawingPaths.length > 0) {
      await handleSendDoodle();
      return;
    }

    // For other operations, check canSendButton
    if (!canSendButton) return;

    const userPrompt = promptText.trim();
    // In poster mode, require a prompt
    if (isPosterMode && !userPrompt) {
      setErrorMsg('Please enter a prompt for poster generation');
      return;
    }
    if (!userPrompt && !referenceImageForStyle && !isPosterMode) return;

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

      let result;
      try {
        // Call API with ref image as null and prompt from user
        result = await PosterService.uploadImageAndGetQuestions(
          currentImage,
          userPrompt,
          null // reference image is always null for poster
        );
      } catch (error: any) {
        let errMessage = "Network error. Please try again.";

        // Handle network errors
        if (error.code === 'ERR_NETWORK' || error.code === 'ERR_NETWORK_CHANGED' ||
          error.message?.includes('Network Error') || error.message?.includes('ERR_NETWORK_CHANGED') ||
          error.message?.includes('net::ERR_NETWORK_CHANGED')) {
          errMessage = "Network error. Please try again.";
        } else if (error.code === 'ECONNABORTED' || error.message?.includes('timeout')) {
          errMessage = "Request timeout. Please try again.";
        } else if (error.message) {
          errMessage = error.message;
        }

        console.error('❌ Error uploading image and getting questions:', error);
        setErrorMsg(errMessage);
        setChatMessages((msgs: ChatMessage[]) => [...msgs, { from: "ai", text: errMessage }]);
        toast.error(errMessage);
        setLoading(false);
        return;
      }

      if (result && result.success && result.data && Array.isArray(result.data.questions)) {
        console.log('✅ Got MCQ questions:', result.data.questions.length);
        console.log('✅ Full questions data:', JSON.stringify(result.data.questions, null, 2));

        // Transform questions to ensure options are in the correct format
        console.log('🔍 Raw API response:', JSON.stringify(result.data, null, 2));

        const transformedQuestions = result.data.questions.map((q: any, qIdx: number) => {
          // Deep clone the question to avoid mutating the original
          const question = { ...q };

          // If options is an array, ensure it's in the correct format
          if (Array.isArray(question.options) && question.options.length > 0) {
            const firstOption = question.options[0];

            // Check if options are already in the correct format (array of objects with key, value, effect)
            if (firstOption && typeof firstOption === 'object' && firstOption.key !== undefined && firstOption.value !== undefined) {
              // Already in correct format - preserve structure exactly as-is
              question.options = question.options.map((opt: any) => {
                return {
                  key: String(opt.key || '').trim(),
                  value: String(opt.value || '').trim(),
                  effect: String(opt.effect || '').trim()
                };
              });
            } else if (typeof firstOption === 'string') {
              // Options are strings - convert to object format
              question.options = question.options.map((opt: string, idx: number) => {
                return {
                  key: String.fromCharCode(65 + idx),
                  value: String(opt).trim(),
                  effect: ''
                };
              });
            } else {
              // Fallback: try to extract from object structure
              question.options = question.options.map((opt: any, idx: number) => {
                return {
                  key: String(opt.key || String.fromCharCode(65 + idx)).trim(),
                  value: String(opt.value || opt.text || opt.label || '').trim(),
                  effect: String(opt.effect || opt.description || '').trim()
                };
              });
            }
          }

          console.log(`✅ Question ${qIdx + 1} (${question.id}): ${question.options?.length || 0} options`);
          if (question.options && question.options.length > 0) {
            question.options.forEach((opt: any, idx: number) => {
              console.log(`   Option ${idx + 1}: key="${opt.key}", value="${(opt.value || '').substring(0, 80)}"`);
            });
          }

          return question;
        });

        console.log('✅ Transformed questions:', JSON.stringify(transformedQuestions, null, 2));

        setPosterMCQData({
          ...result.data,
          questions: transformedQuestions
        });
        setShowPosterMCQModal(true);
      } else if (result && result.data && !Array.isArray(result.data.questions)) {
        // Handle case where result exists but questions are missing or not an array
        console.error("❌ Questions data is missing or not an array", result.data);
        const errMessage = "Failed to load or parse questions from the server.";
        setErrorMsg(errMessage);
        toast.error(errMessage);
        setLoading(false);
        return;
      } else if (result) {
        // Ensure error message is always a string (not an object)
        let errMessage: any = result.errorMessage || 'Failed to get poster questions';

        // Convert to string if it's not already (handle Pydantic validation errors)
        if (typeof errMessage !== 'string') {
          if (Array.isArray(errMessage)) {
            errMessage = (errMessage as any[]).map((err: any) => {
              if (typeof err === 'object' && err.msg) {
                const loc = Array.isArray(err.loc) ? err.loc.join('.') : '';
                return `${loc ? loc + ': ' : ''}${err.msg}`;
              }
              return String(err);
            }).join('; ');
          } else if (typeof errMessage === 'object' && errMessage !== null) {
            // Handle error objects
            if ('msg' in errMessage && typeof (errMessage as any).msg === 'string') {
              errMessage = (errMessage as any).msg;
            } else {
              errMessage = JSON.stringify(errMessage);
            }
          } else {
            errMessage = String(errMessage);
          }
        }

        setErrorMsg(errMessage);
        setChatMessages((msgs: ChatMessage[]) => [...msgs, { from: "ai", text: errMessage }]);
        toast.error(errMessage);
        setIsPosterActive(false);
        setIsPosterMode(false);
      } else {
        // Handle case where result is null/undefined
        const errMessage = 'Failed to get poster questions';
        setErrorMsg(errMessage);
        setChatMessages((msgs: ChatMessage[]) => [...msgs, { from: "ai", text: errMessage }]);
        toast.error(errMessage);
        setIsPosterActive(false);
        setIsPosterMode(false);
      }

      setLoading(false);
      return;
    }

    // NORMAL MODE: Continue with existing flow
    const userPromptForNormal = promptText.trim();
    setLoading(true);
    setErrorMsg(null);
    setPromptText('');

    if (userPromptForNormal) {
      setChatMessages((msgs: ChatMessage[]) => [...msgs, { from: "user", text: userPromptForNormal }]);
    }

    if (currentImage) {
      await handleImageEditing(userPromptForNormal);
    } else {
      await handleCanvasGeneration(userPromptForNormal);
    }

    setLoading(false);
  };

  const handlePosterGeneration = () => {
    if (!currentImage) {
      setErrorMsg('Please add an image first');
      return;
    }
    const newPosterState = !isPosterActive;
    console.log('🎨 Poster toggle:', isPosterActive, '->', newPosterState);
    setIsPosterActive(newPosterState);
    setIsPosterMode(newPosterState);
    setSelectedTool(newPosterState ? 'poster' : null);

    if (!newPosterState) {
      setPromptText('');
    }

    setErrorMsg(null);
  };

  const handlePosterMCQSubmit = async (answers: Record<string, string>) => {
    if (!posterMCQData) return;

    setPosterLoading(true);
    setCurrentApiType('poster');
    console.log('📤 Submitting poster MCQ answers...');

    // Check if this is text overlay stage
    if (isTextOverlayStage) {
      console.log('📝 Text Overlay Stage - Answers:', answers);
      console.log('📝 Text Overlay Stage - Session ID:', posterSessionId || posterMCQData.session_id);
      console.log('📝 Text Overlay Stage - Questions:', posterMCQData.questions);

      let result;
      try {
        result = await PosterService.applyTextOverlay(
          answers,
          posterSessionId || posterMCQData.session_id,
          posterMCQData.questions
        );
      } catch (error: any) {
        let errMessage = "Network error. Please try again.";

        // Handle network errors
        if (error.code === 'ERR_NETWORK' || error.code === 'ERR_NETWORK_CHANGED' ||
          error.message?.includes('Network Error') || error.message?.includes('ERR_NETWORK_CHANGED') ||
          error.message?.includes('net::ERR_NETWORK_CHANGED')) {
          errMessage = "Network error. Please try again.";
        } else if (error.code === 'ECONNABORTED' || error.message?.includes('timeout')) {
          errMessage = "Request timeout. Please try again.";
        } else if (error.message) {
          errMessage = error.message;
        }

        console.error('❌ Error applying text overlay:', error);
        setErrorMsg(errMessage);
        toast.error(errMessage);
        setPosterLoading(false);
        return;
      }

      if (result.success && result.image_base64) {
        console.log('✅ Text overlay applied successfully!');

        // Update canvas with final image
        const finalImageUri = result.image_base64;

        setPreviousImage(currentImage);
        setCurrentImage(finalImageUri);
        setHasRedoAvailable(false);

        setCanvasImage(finalImageUri);
        addToHistory(finalImageUri);
        setOriginalImage(finalImageUri);
        setCapturedCompositeImage(finalImageUri);
        setSharedImage(finalImageUri);

        setChatMessages(msgs => [
          ...msgs,
          { from: 'ai', text: 'Text overlay applied successfully! 🎉' }
        ]);

        // Reset all poster states
        setShowPosterMCQModal(false);
        setIsPosterMode(false);
        setIsPosterActive(false);
        setIsTextOverlayStage(false);
        setPosterGeneratedImage(null);
        setPosterTextQuestion(null);
        setPosterSessionId(null);
      } else {
        const errMessage = result.errorMessage || 'Failed to apply text overlay';
        setErrorMsg(errMessage);
        toast.error(errMessage);
      }

      setPosterLoading(false);
      return;
    }

    // Convert answers object to array format: { id: string; answer: string }[]
    const answersArray = Object.entries(answers).map(([id, answer]) => ({
      id,
      answer: String(answer)
    }));

    const result = await PosterService.submitAnswers(
      posterMCQData.session_id,
      answersArray
    );

    if (result.success) {
      // Check if there are follow-up questions
      if (result.hasFollowUpQuestions && result.followUpQuestions) {
        console.log('🔄 Received follow-up questions, showing MCQ modal again...');

        setPosterMCQData({
          session_id: result.sessionId || posterMCQData.session_id,
          questions: result.followUpQuestions,
          message: 'Follow-up questions',
        });

        setPosterLoading(false);
        return;
      }

      // Check if there's a text overlay question
      if (result.stage === 'text_question' && result.text_question && result.generated_image_base64) {
        console.log('📝 Text overlay stage reached');

        // Store the generated image and text question
        setPosterGeneratedImage(result.generated_image_base64);
        setPosterTextQuestion(result.text_question);
        setPosterSessionId(posterMCQData.session_id);
        setIsTextOverlayStage(true);

        // Show the image on canvas
        const generatedImageUri = result.generated_image_base64;
        setPreviousImage(currentImage);
        setCurrentImage(generatedImageUri);
        setCanvasImage(generatedImageUri);
        addToHistory(generatedImageUri);

        // Update modal to show text decision
        setPosterMCQData({
          session_id: posterMCQData.session_id,
          questions: [], // No questions yet, just the text decision
          message: result.message || 'Image generated',
        });

        setPosterLoading(false);
        return;
      }

      // No follow-up questions or text overlay, show the generated image
      if (result.generated_image_base64) {
        console.log('✅ Poster generated successfully!');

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
        setIsPosterMode(false);
        setIsPosterActive(false);
      }
    } else {
      const errMessage = result.errorMessage || 'Failed to generate poster';
      setErrorMsg(errMessage);
      setIsPosterActive(false);
      toast.error(errMessage);
    }

    setPosterLoading(false);
    setCurrentApiType(null);
    animatedMessages.reset();
  };

  const handleTextDecision = async (answer: string) => {
    if (!posterSessionId) return;

    setPosterLoading(true);
    console.log('📤 Handling text decision:', answer);

    // If user chose "No" (option B), close the modal and finish
    if (answer === 'B') {
      console.log('✅ User chose not to add text, finishing...');

      setChatMessages(msgs => [
        ...msgs,
        { from: 'ai', text: 'Poster completed! 🎉' }
      ]);

      setShowPosterMCQModal(false);
      setIsPosterMode(false);
      setIsPosterActive(false);
      setIsTextOverlayStage(false);
      setPosterGeneratedImage(null);
      setPosterTextQuestion(null);
      setPosterSessionId(null);
      setPosterLoading(false);
      return;
    }

    // User chose "Yes" (option A), get text overlay questions
    let result;
    try {
      result = await PosterService.handleTextDecision(answer, posterSessionId);
    } catch (error: any) {
      let errMessage = "Network error. Please try again.";

      // Handle network errors
      if (error.code === 'ERR_NETWORK' || error.code === 'ERR_NETWORK_CHANGED' ||
        error.message?.includes('Network Error') || error.message?.includes('ERR_NETWORK_CHANGED') ||
        error.message?.includes('net::ERR_NETWORK_CHANGED')) {
        errMessage = "Network error. Please try again.";
      } else if (error.code === 'ECONNABORTED' || error.message?.includes('timeout')) {
        errMessage = "Request timeout. Please try again.";
      } else if (error.message) {
        errMessage = error.message;
      }

      console.error('❌ Error handling text decision:', error);
      setErrorMsg(errMessage);
      toast.error(errMessage);
      setPosterLoading(false);
      return;
    }

    if (result.success && result.needs_more_info && result.questions) {
      console.log('📝 Received text overlay questions:', result.questions.length);
      console.log('📝 Full questions data:', JSON.stringify(result.questions, null, 2));

      // Transform questions to ensure options are in the correct format
      const transformedQuestions = result.questions.map((q: any) => {
        // If options is an array, ensure it's in the correct format
        if (Array.isArray(q.options) && q.options.length > 0) {
          // Check if options are already in the correct format (array of objects with key, value, effect)
          const firstOption = q.options[0];

          if (firstOption && typeof firstOption === 'object' && firstOption.key && firstOption.value !== undefined) {
            // Already in correct format - just normalize and preserve structure
            q.options = q.options.map((opt: any, idx: number) => {
              // Ensure we preserve the key from the API response
              const key = String(opt.key || String.fromCharCode(65 + idx)).trim();
              // Preserve value exactly as provided (don't clean it)
              const value = String(opt.value || '').trim();
              // Preserve effect if provided
              const effect = String(opt.effect || '').trim();

              return {
                key: key,
                value: value,
                effect: effect
              };
            });
          } else if (typeof firstOption === 'string') {
            // Options are strings - convert to object format
            q.options = q.options.map((opt: string, idx: number) => {
              const key = String.fromCharCode(65 + idx); // A, B, C, ...
              let cleanValue = String(opt).trim();

              // Remove key prefix if it exists (e.g., "A. ")
              const keyPrefixPattern = new RegExp(`^${key}\\.\\s*`, 'i');
              cleanValue = cleanValue.replace(keyPrefixPattern, '');

              return {
                key: key,
                value: cleanValue,
                effect: ''
              };
            });
          } else {
            // Fallback: try to extract from object structure
            q.options = q.options.map((opt: any, idx: number) => {
              const key = String(opt.key || String.fromCharCode(65 + idx)).trim();
              const value = String(opt.value || opt.text || opt.label || opt || '').trim();
              const effect = String(opt.effect || opt.description || '').trim();

              return {
                key: key,
                value: value,
                effect: effect
              };
            });
          }
        }
        return q;
      });

      console.log('📝 Transformed questions:', JSON.stringify(transformedQuestions, null, 2));

      // Update modal with text overlay questions - keep isTextOverlayStage as true
      setPosterMCQData({
        session_id: posterSessionId,
        questions: transformedQuestions,
        message: result.message || 'Customize text overlay',
      });

      // Ensure modal stays open and isTextOverlayStage remains true
      setShowPosterMCQModal(true);
      setPosterLoading(false);
    } else {
      const errMessage = result.errorMessage || 'Failed to get text questions';
      setErrorMsg(errMessage);
      alert(errMessage);
    }

    setPosterLoading(false);
  };

  const handleImageEditing = async (userPrompt: string) => {
    // NEW: When layers exist and user types in text box, compose visible layers and send to /edit
    // This handles the case when user types in text box while layers are active
    if (layers.length > 0 && userPrompt && !referenceImageForStyle) {
      console.log('🎨 Layers mode active: Composing visible layers and sending to /edit');
      console.log('🔍 hasLayerized:', hasLayerized, 'layers.length:', layers.length, 'userPrompt:', userPrompt);

      try {
        setLoading(true);
        setCurrentApiType('styleTransfer');

        // Get all visible layers (including layer0 if visible)
        const layer0: { id: string; uri: string; maskUri?: string; name: string; visible: boolean; opacity: number } | null =
          (baseLayer0Image || originalImage || currentImage) ? {
            id: 'layer-0',
            uri: baseLayer0Image || originalImage || currentImage || '',
            name: 'Layer 0',
            visible: layer0Visible,
            opacity: 100,
          } : null;

        const allLayers = layer0 ? [layer0, ...layers] : layers;
        const visibleLayers = allLayers.filter(l => l.visible);

        console.log('🔍 Total layers:', allLayers.length, 'Visible layers:', visibleLayers.length);
        console.log('🔍 Layer0 visible:', layer0Visible, 'Non-layer0 visible:', layers.filter(l => l.visible).length);

        if (visibleLayers.length === 0) {
          toast.error('Please make at least one layer visible');
          setLoading(false);
          setCurrentApiType(null);
          return;
        }

        // Get image dimensions from base Layer 0 or first visible layer
        const imageForDimensions = baseLayer0Image || originalImage || currentImage || visibleLayers[0].uri;
        if (!imageForDimensions) {
          toast.error('No image available for composition');
          setCurrentApiType(null);
          return;
        }

        const imageDimensions = await new Promise<{ width: number; height: number }>((resolve, reject) => {
          Image.getSize(
            imageForDimensions,
            (width, height) => resolve({ width, height }),
            (error) => reject(error)
          );
        });

        // Build array of visible layer URIs for composition
        const visibleLayerUris: string[] = [];
        if (layer0Visible && layer0) {
          visibleLayerUris.push(layer0.uri);
        }
        visibleLayerUris.push(...visibleLayers.filter(l => l.id !== 'layer-0').map(l => l.uri));

        // Compose all visible layers into a single image
        console.log(`🎨 Composing ${visibleLayerUris.length} visible layers for /edit API call`);
        const composedImage = await compositeLayersOnBlackCanvas(
          visibleLayerUris,
          imageDimensions.width,
          imageDimensions.height
        );

        // Send composed image to /edit endpoint
        console.log('📤 Sending composed visible layers to /api/v1/edit');
        const editResult = await LayerSegmentationService.editLayer(
          composedImage,
          userPrompt
        );

        if (!editResult || !editResult.mask_image) {
          throw new Error('No image returned from /edit API');
        }

        const editedImageUri = LayerSegmentationService.base64ToDataUri(editResult.mask_image);
        console.log('✅ Received edited image from /edit API');

        // Determine if multiple layers or single layer were involved
        // Count non-layer0 visible layers
        const nonLayer0VisibleLayers = visibleLayers.filter(l => l.id !== 'layer-0');
        // Multiple layers if: more than 1 non-layer0 layer, OR layer0 + at least 1 other layer
        const isMultipleLayers = nonLayer0VisibleLayers.length > 1 || (layer0Visible && nonLayer0VisibleLayers.length > 0);

        if (isMultipleLayers) {
          // Multiple layers involved: add response as a new layer
          console.log('➕ Multiple layers involved: Adding edited image as new layer');
          const newLayerId = `layer-${Date.now()}`;
          const newLayer = {
            id: newLayerId,
            uri: editedImageUri,
            maskUri: editedImageUri,
            name: `Edited Layer ${layers.length + 1}`,
            visible: true,
            opacity: 100,
          };
          setLayers(prev => [...prev, newLayer]);

          // Re-compose all visible layers including the new one
          const updatedVisibleLayerUris: string[] = [];
          if (layer0Visible && layer0) {
            updatedVisibleLayerUris.push(layer0.uri);
          }
          updatedVisibleLayerUris.push(...layers.filter(l => l.visible).map(l => l.uri));
          updatedVisibleLayerUris.push(editedImageUri);

          const finalComposedImage = await compositeLayersOnBlackCanvas(
            updatedVisibleLayerUris,
            imageDimensions.width,
            imageDimensions.height
          );

          setPreviousImage(currentImage);
          setCurrentImage(finalComposedImage);
          setHasRedoAvailable(false);
          setCanvasImage(finalComposedImage);
          addToHistory(finalComposedImage);
          setCapturedCompositeImage(finalComposedImage);
          setSharedImage(finalComposedImage);
        } else {
          // Single layer involved: replace that layer
          console.log('🔄 Single layer involved: Replacing layer with edited image');
          // If only layer0 is visible, or only one non-layer0 layer is visible
          const targetLayer = nonLayer0VisibleLayers.length === 1
            ? nonLayer0VisibleLayers[0]
            : (layer0Visible && nonLayer0VisibleLayers.length === 0 && layer0 ? layer0 : null);

          if (targetLayer && targetLayer.id !== 'layer-0') {
            // Replace the specific layer
            const updatedLayers = layers.map(layer => {
              if (layer.id === targetLayer.id) {
                return { ...layer, uri: editedImageUri, maskUri: editedImageUri };
              }
              return layer;
            });
            setLayers(updatedLayers);

            // Re-compose all visible layers
            const updatedVisibleLayerUris: string[] = [];
            if (layer0Visible && layer0) {
              updatedVisibleLayerUris.push(layer0.uri);
            }
            updatedVisibleLayerUris.push(...updatedLayers.filter(l => l.visible).map(l => l.uri));

            const finalComposedImage = await compositeLayersOnBlackCanvas(
              updatedVisibleLayerUris,
              imageDimensions.width,
              imageDimensions.height
            );

            setPreviousImage(currentImage);
            setCurrentImage(finalComposedImage);
            setHasRedoAvailable(false);
            setCanvasImage(finalComposedImage);
            addToHistory(finalComposedImage);
            setCapturedCompositeImage(finalComposedImage);
            setSharedImage(finalComposedImage);
          } else if (targetLayer && targetLayer.id === 'layer-0') {
            // Editing Layer 0: update base image
            setPreviousImage(currentImage);
            setCurrentImage(editedImageUri);
            setHasRedoAvailable(false);
            setCanvasImage(editedImageUri);
            addToHistory(editedImageUri);
            setOriginalImage(editedImageUri);
            setBaseLayer0Image(editedImageUri);
            setCapturedCompositeImage(editedImageUri);
            setSharedImage(editedImageUri);
          }
        }

        setChatMessages(msgs =>
          [...msgs, { from: 'ai', text: 'Layers edited successfully!' }]
        );
        setShowPromptModal(false);
        setLoading(false);
        setCurrentApiType(null);
        animatedMessages.reset();
        return;
      } catch (err: any) {
        let errMessage = "Layer editing failed. Please try again.";
        if (err.code === 'ERR_NETWORK' || err.code === 'ERR_NETWORK_CHANGED' ||
          err.message?.includes('Network Error') || err.message?.includes('ERR_NETWORK_CHANGED') ||
          err.message?.includes('net::ERR_NETWORK_CHANGED')) {
          errMessage = "Network error. Please try again.";
        } else if (err.message) {
          errMessage = err.message;
        }
        console.error('❌ Error in layers mode editing:', err);
        toast.error(errMessage);
        setChatMessages((msgs: ChatMessage[]) => [...msgs, { from: "ai", text: errMessage }]);
        setLoading(false);
        setCurrentApiType(null);
        animatedMessages.reset();
        return;
      }
    }

    // If layers exist, use the new layers_text_prompt service
    if (hasLayerized && layers.length > 0 && userPrompt && !referenceImageForStyle) {
      // Check layer visibility and get the layer to use
      const imageResult = getImageForApiCall(layers, layer0Visible, originalImage || currentImage);
      if (!imageResult.imageUri) {
        toast.error(imageResult.errorMessage || 'Select 1 layer');
        return;
      }

      // Find the selected/visible layer
      const layer0: { id: string; uri: string; maskUri?: string; name: string; visible: boolean; opacity: number } | null = (originalImage || currentImage) ? {
        id: 'layer-0',
        uri: originalImage || currentImage || '',
        name: 'Layer 0',
        visible: layer0Visible,
        opacity: 100,
      } : null;

      const allLayers = layer0 ? [layer0, ...layers] : layers;
      const visibleLayers = allLayers.filter(l => l.visible);

      let targetLayer: { id: string; uri: string; maskUri?: string; name: string; visible: boolean; opacity: number } | null = null;
      if (visibleLayers.length === 1) {
        targetLayer = visibleLayers[0];
      } else if (layer0Visible && layer0 && visibleLayers.some(l => l.id === 'layer-0')) {
        targetLayer = layer0;
      }

      if (!targetLayer || !targetLayer.maskUri) {
        toast.error('Please select a layer with a mask to edit');
        return;
      }

      setCurrentApiType('styleTransfer');
      try {
        console.log('✏️ Using LayersTextPromptService for layer editing');
        const result = await LayersTextPromptService.editMaskWithPrompt(
          targetLayer.maskUri,
          userPrompt
        );

        if (result && result.image_base64) {
          const editedImageUri = LayersTextPromptService.base64ToDataUri(result.image_base64);

          // Update the layer's URI with the edited image
          const updatedLayers = layers.map(layer => {
            if (layer.id === targetLayer!.id) {
              return { ...layer, uri: editedImageUri };
            }
            return layer;
          });
          setLayers(updatedLayers);

          // If editing Layer 0, update the original image
          if (targetLayer.id === 'layer-0') {
            setPreviousImage(currentImage);
            setCurrentImage(editedImageUri);
            setCanvasImage(editedImageUri);
            addToHistory(editedImageUri);
            setOriginalImage(editedImageUri);
            setCapturedCompositeImage(editedImageUri);
            setSharedImage(editedImageUri);
          }

          setChatMessages(msgs =>
            [...msgs, { from: 'ai', text: 'Layer edited successfully!' }]
          );
          setShowPromptModal(false);
        }
      } catch (err: any) {
        let errMessage = "Layer editing failed. Please try again.";
        if (err.code === 'ERR_NETWORK' || err.code === 'ERR_NETWORK_CHANGED' ||
          err.message?.includes('Network Error') || err.message?.includes('ERR_NETWORK_CHANGED') ||
          err.message?.includes('net::ERR_NETWORK_CHANGED')) {
          errMessage = "Network error. Please try again.";
        } else if (err.message) {
          errMessage = err.message;
        }
        console.error('❌ Error in layer text prompt editing:', err);
        toast.error(errMessage);
        setChatMessages((msgs: ChatMessage[]) => [...msgs, { from: "ai", text: errMessage }]);
      } finally {
        setCurrentApiType(null);
        animatedMessages.reset();
      }
      return;
    }

    // Original logic for non-layer editing
    let imageResult: { imageUri: string | null; errorMessage: string | null } | null = null;
    if (hasLayerized && layers.length > 0) {
      // Check layer visibility and get the image to use
      imageResult = getImageForApiCall(layers, layer0Visible, originalImage || currentImage);
      if (!imageResult.imageUri) {
        toast.error(imageResult.errorMessage || 'Select 1 layer');
        return;
      }
    }

    const imageBeforeEdit = imageResult?.imageUri || currentImage;
    let result;

    setCurrentApiType('styleTransfer');

    try {
      // Determine source image: use selected layer image or current image or generate blank canvas
      let sourceImageUri: string;
      if (imageResult && imageResult.imageUri) {
        sourceImageUri = imageResult.imageUri;
      } else if (currentImage) {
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
        result = await StyleTransferByTextandImageService.styleTransferByImage(
          sourceImageUri,
          referenceImageForStyle
        );
        setReferenceImageForStyle(null);
        setIsReferenceFromPlusButton(false);
      } else if (userPrompt) {
        // Use /api/v1/kk/add endpoint for text prompt
        setSavedPrompt(userPrompt);
        setGeneratedImage(sourceImageUri); // Save the INPUT image for refinement
        console.log('💾 Saved prompt and INPUT image for refinement:', userPrompt);

        // Store the original image for /api/v1/kk/process
        setOriginalImageForKk(sourceImageUri);

        console.log('📋 prev_prompts before addNewPrompt:', prevPrompts);
        console.log('📊 prev_sliders before addNewPrompt:', prevSliders);

        // Call addNewPrompt with previous prompts and sliders
        const kkResult = await addNewPrompt(
          sourceImageUri,
          userPrompt,
          canvasSessionId ?? undefined,
          prevPrompts,
          prevSliders
        );

        // Update state with new prompt and slider value
        const newSliderValue = kkResult.new_slider; // Keep in 0-1 range for API calls
        const updatedPrompts = [...prevPrompts, userPrompt];
        const updatedSliders = [...prevSliders, newSliderValue];

        console.log('📋 prev_prompts after addNewPrompt:', updatedPrompts);
        console.log('📊 prev_sliders after addNewPrompt:', updatedSliders);

        setPrevPrompts(updatedPrompts);
        setPrevSliders(updatedSliders);

        // Convert base64 to data URI if needed
        const imageUri = kkResult.image_base64.startsWith('data:')
          ? kkResult.image_base64
          : `data:image/png;base64,${kkResult.image_base64}`;

        // Set the display image
        setPreviousImage(imageBeforeEdit || null);
        setCurrentImage(imageUri);
        setHasRedoAvailable(false);
        setCanvasImage(imageUri);
        addToHistory(imageUri);
        setOriginalImage(imageUri);
        setCapturedCompositeImage(imageUri);
        setSharedImage(imageUri);

        // Clear doodles after successful generation
        setCurrentDrawingPaths([]);
        clearDoodleHistory();
        setPendingDoodle(null);

        setChatMessages(msgs =>
          [...msgs, { from: 'ai', text: 'Image generated successfully!' }]
        );

        setShowPromptModal(false);

        // Mark that a request has been made to /api/v1/kk/add
        setHasKkRequestMade(true);

        // Open ImageRefineModal with the new prompt and slider value
        // Store the prompt and slider value to pass to ImageRefineModal
        // Multiply new_slider by 10 to convert from 0-1 range to 0-10 range for the slider
        setInitialRefinePrompt(userPrompt);
        setInitialRefineSliderValue(kkResult.new_slider * 10);
        setShowRefineModal(true);

        return; // Exit early since we've handled everything
      }

      if (result && result.success && result.imageUri) {
        console.log('✅ Image generated successfully');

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
      let errMessage = "Image editing failed. Please try again.";

      // Handle network errors
      if (err.code === 'ERR_NETWORK' || err.code === 'ERR_NETWORK_CHANGED' ||
        err.message?.includes('Network Error') || err.message?.includes('ERR_NETWORK_CHANGED') ||
        err.message?.includes('net::ERR_NETWORK_CHANGED')) {
        errMessage = "Network error. Please try again.";
      } else if (err.code === 'ECONNABORTED' || err.message?.includes('timeout')) {
        errMessage = "Request timeout. Please try again.";
      } else if (err.message) {
        errMessage = err.message;
      }

      console.error('❌ Error in handleImageEditing:', err);
      setErrorMsg(errMessage);
      setChatMessages((msgs: ChatMessage[]) => [...msgs, { from: "ai", text: errMessage }]);
      toast.error(errMessage);
    } finally {
      setCurrentApiType(null);
      animatedMessages.reset();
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

    setCurrentApiType('styleTransfer');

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
      let errMessage = "Image generation failed. Please try again.";

      // Handle network errors
      if (err.code === 'ERR_NETWORK' || err.code === 'ERR_NETWORK_CHANGED' ||
        err.message?.includes('Network Error') || err.message?.includes('ERR_NETWORK_CHANGED') ||
        err.message?.includes('net::ERR_NETWORK_CHANGED')) {
        errMessage = "Network error. Please try again.";
      } else if (err.code === 'ECONNABORTED' || err.message?.includes('timeout')) {
        errMessage = "Request timeout. Please try again.";
      } else if (err.message) {
        errMessage = err.message;
      }

      console.error('❌ Error in handleCanvasGeneration:', err);
      setErrorMsg(errMessage);
      setChatMessages((msgs: ChatMessage[]) => [...msgs, { from: "ai", text: errMessage }]);
      toast.error(errMessage);
    } finally {
      setCurrentApiType(null);
      animatedMessages.reset();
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

    // Note: Layerize button should be pressed manually to segment image
    // Removed automatic segmentation call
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
    if (!loading) {
      setReferenceImageForStyle(null);
    }
  };


  const handleSegmentImage = async (imageUri: string) => {
    console.log('🔍 Starting image segmentation...');

    try {
      // Call segmentation API with file URI (send as multipart/form-data)
      const segmentedLayers = await LayerSegmentationService.segmentImage(imageUri);

      // Convert API response to Layer format
      const newLayers = convertSegmentedLayersToLayers(segmentedLayers);

      // Don't show the last layer to the user
      const layersToShow = newLayers.slice(0, -1);

      // Ensure all layers are visible by default
      const layersWithVisibility = layersToShow.map(layer => ({
        ...layer,
        visible: true, // All layers visible by default
      }));

      setLayers(layersWithVisibility);
      setLayer0Visible(true); // Show Layer 0 by default
      setIsolatedLayerId(null); // Reset isolation
      // CRITICAL: Store the original image as the base Layer 0 image (this NEVER changes)
      // This is the immutable reference to Layer 0 that will be used for all future compositions
      setBaseLayer0Image(imageUri);
      console.log(`✅ Segmentation complete: ${layersWithVisibility.length} layers created, all visible by default`);
      console.log(`✅ baseLayer0Image set to: ${imageUri.substring(0, 50)}... (this will NEVER change)`);
    } catch (error: any) {
      console.error('❌ Error in handleSegmentImage:', error);

      // Extract error message
      let errorMessage = 'Layer segmentation failed';

      if (error.response?.data) {
        if (error.response.data.error) {
          errorMessage = typeof error.response.data.error === 'string'
            ? error.response.data.error
            : JSON.stringify(error.response.data.error);
        } else if (error.response.data.message) {
          errorMessage = error.response.data.message;
        } else if (error.response.data.detail) {
          errorMessage = typeof error.response.data.detail === 'string'
            ? error.response.data.detail
            : JSON.stringify(error.response.data.detail);
        }
      } else if (error.message) {
        if (error.message.includes('Network Error') || error.code === 'ERR_NETWORK') {
          errorMessage = 'Network error. Please check your connection and try again.';
        } else if (error.message.includes('timeout')) {
          errorMessage = 'Request timed out. Please try again.';
        } else {
          errorMessage = error.message;
        }
      }

      toast.error(errorMessage);
      throw error; // Re-throw to let caller handle if needed
    }
  };

  /**
   * Handle layer selection from LayersModal
   */
  const handleLayerSelect = (layer: { id: string; uri: string; maskUri?: string; name: string; visible: boolean; opacity: number }) => {
    console.log('📋 Layer selected:', layer.name);
    setSelectedLayer(layer);
    setShowPromptInputModal(true);
  };

  const handlePromptSubmit = async (prompt: string) => {
    console.log('🔵 handlePromptSubmit called with prompt:', prompt);
    console.log('🔵 selectedLayer:', selectedLayer ? selectedLayer.name : 'null');

    if (!selectedLayer) {
      console.warn('⚠️ Missing required data for editing: No layer selected');
      toast.error('Please select a layer to edit');
      return;
    }

    // CRITICAL: Ensure we're not editing Layer 0
    // Layer 0 should never be edited - it's the base/original image
    if (selectedLayer.id === 'layer-0' || selectedLayer.name === 'Layer 0') {
      console.warn('⚠️ Attempted to edit Layer 0 - this is not allowed');
      toast.error('Layer 0 cannot be edited. Please select a different layer.');
      return;
    }

    // For layer editing, send only the specific layer image to the backend
    // The layer image itself is sent as the mask_image parameter to the API
    const layerImageToEdit = selectedLayer.uri;
    if (!layerImageToEdit) {
      console.warn('⚠️ No layer image available for editing');
      toast.error('Layer image is missing. Cannot edit this layer.');
      return;
    }

    try {
      setEditingLoading(true);
      setCurrentApiType('layerSegmentation');
      console.log('✏️ Starting layer edit with prompt:', prompt);
      console.log('✏️ Sending only layer image to edit:', selectedLayer.name, layerImageToEdit.substring(0, 50) + '...');

      // Send only the specific layer image to the edit endpoint
      // LayerSegmentationService will handle multipart/form-data
      console.log('📡 Calling editLayer API with layer image:', layerImageToEdit.substring(0, 50) + '...', 'and prompt:', prompt);
      const editResult = await LayerSegmentationService.editLayer(
        layerImageToEdit,
        prompt
      );
      console.log('✅ editLayer API response received:', editResult ? 'success' : 'null');
      console.log('🔍 editResult structure:', editResult ? Object.keys(editResult) : 'null');
      console.log('🔍 editResult.mask_image exists:', !!editResult?.mask_image);

      // Validate response
      if (!editResult || !editResult.mask_image) {
        console.error('❌ No mask_image in API response:', editResult);
        throw new Error('No mask_image in API response');
      }

      // Validate mask_image is a string
      if (typeof editResult.mask_image !== 'string') {
        console.error('❌ mask_image is not a string:', typeof editResult.mask_image, editResult.mask_image);
        throw new Error('mask_image must be a string');
      }

      const editedImageUri = LayerSegmentationService.base64ToDataUri(editResult.mask_image);
      console.log('✅ Converted edited image to data URI');

      // CRITICAL: Use ONLY baseLayer0Image for Layer 0 - never use originalImage or currentImage
      // This ensures Layer 0 NEVER changes when editing other layers
      if (!baseLayer0Image) {
        throw new Error('No base Layer 0 image available. Please segment the image first.');
      }

      // Get image dimensions from base Layer 0 image
      const imageDimensions = await new Promise<{ width: number; height: number }>((resolve, reject) => {
        Image.getSize(
          baseLayer0Image,
          (width, height) => resolve({ width, height }),
          (error) => reject(error)
        );
      });

      // Update ONLY the specific layer being edited - do NOT touch Layer 0
      const updatedLayers = layers.map(layer => {
        if (layer.id === selectedLayer.id) {
          // Replace only this specific layer with the edited image
          console.log(`✅ Replacing ONLY layer ${layer.name} with edited image (Layer 0 unchanged)`);
          return {
            ...layer,
            uri: editedImageUri,
            // Update maskUri if it exists
            maskUri: editedImageUri
          };
        }
        // Keep all other layers unchanged (including Layer 0 if it were in the array)
        return layer;
      });

      // Update layers state (only the edited layer is changed)
      setLayers(updatedLayers);

      // Get all visible layers (including the edited one)
      const visibleLayers = updatedLayers.filter(layer => layer.visible);

      // Build array of visible layer URIs for composition
      const visibleLayerUris: string[] = [];

      // CRITICAL: Always use baseLayer0Image for Layer 0 - this is the original, unmodified image
      // Never use originalImage or currentImage as they may have been modified
      if (layer0Visible) {
        if (baseLayer0Image) {
          visibleLayerUris.push(baseLayer0Image);
          console.log('✅ Using baseLayer0Image (original, unmodified) for Layer 0 - Layer 0 will NOT change');
          console.log('🔍 baseLayer0Image URI:', baseLayer0Image.substring(0, 50) + '...');
        } else {
          console.error('❌ CRITICAL: Layer 0 is visible but baseLayer0Image is NULL! This should never happen.');
          console.error('❌ Falling back to originalImage, but Layer 0 may be modified!');
          // Don't add Layer 0 if baseLayer0Image is not set - this prevents using modified images
        }
      }

      // Add other visible layers
      visibleLayerUris.push(...visibleLayers.map(layer => layer.uri));

      // Compose all visible layers to create the final canvas image
      console.log(`🎨 Composing ${visibleLayerUris.length} visible layers (including edited layer)`);
      const finalComposedImage = await compositeLayersOnBlackCanvas(
        visibleLayerUris,
        imageDimensions.width,
        imageDimensions.height
      );

      // Update canvas with the composed image
      setPreviousImage(currentImage);
      setCurrentImage(finalComposedImage);
      console.log('✅ Previous image set for comparison slider - slider should now be enabled');
      setHasRedoAvailable(false);

      setCanvasImage(finalComposedImage);
      addToHistory(finalComposedImage);
      // Don't update originalImage - preserve it so Layer 0 stays unchanged
      // setOriginalImage(finalComposedImage); // Commented out to preserve Layer 0
      setCapturedCompositeImage(finalComposedImage);
      setSharedImage(finalComposedImage);

      console.log(`✅ Edit complete: Layer ${selectedLayer.name} replaced and all layers recomposed`);

      setShowPromptInputModal(false);
      setSelectedLayer(null);
      setEditingLoading(false);
      setCurrentApiType(null);

      // User can now select another layer and repeat the process
    } catch (error) {
      console.error('❌ Error editing layer:', error);
      setEditingLoading(false);
      setCurrentApiType(null);
      toast.error('Failed to edit layer. Please try again.');
    }
  };

  /**
   * Handle merge layers - combine masks of selected/shown layers into one layer
   */
  const handleMergeLayers = async (
    visibleLayerIds: string[],
    layer0Visible: boolean
  ) => {
    if (visibleLayerIds.length < 2) {
      toast.error('Please select at least 2 visible layers to merge');
      return;
    }

    try {
      setMergeLoading(true);
      setCurrentApiType('layerSegmentation');

      // Get the masks for the visible layers
      const maskUris: string[] = [];
      const layersToMerge: { id: string; uri: string; maskUri?: string; name: string; visible: boolean; opacity: number }[] = [];

      // Get Layer 0 mask if included
      if (visibleLayerIds.includes('layer-0') && layer0Visible && originalImage) {
        // Layer 0 doesn't have a separate mask, use the original image as mask
        maskUris.push(originalImage);
        layersToMerge.push({
          id: 'layer-0',
          uri: originalImage,
          maskUri: originalImage,
          name: 'Layer 0',
          visible: true,
          opacity: 100,
        });
      }

      // Get masks for other layers
      layers.forEach(layer => {
        if (visibleLayerIds.includes(layer.id) && layer.visible) {
          const maskUri = layer.maskUri || layer.uri;
          if (maskUri) {
            maskUris.push(maskUri);
            layersToMerge.push(layer);
          }
        }
      });

      if (maskUris.length < 2) {
        toast.error('Not enough valid masks to merge');
        setMergeLoading(false);
        setCurrentApiType(null);
        return;
      }

      // Get canvas dimensions from original image
      const imageDimensions = await new Promise<{ width: number; height: number }>((resolve, reject) => {
        const imageUri = originalImage || currentImage;
        if (!imageUri) {
          reject(new Error('No image available for dimensions'));
          return;
        }
        Image.getSize(imageUri, (width, height) => resolve({ width, height }), (error) => reject(error));
      });

      // Combine masks
      const combinedMaskUri = await combineMasks(maskUris, imageDimensions.width, imageDimensions.height);

      // Create a new merged layer
      const mergedLayer = {
        id: `merged-${Date.now()}`,
        uri: combinedMaskUri,
        maskUri: combinedMaskUri,
        name: `Merged Layer (${layersToMerge.length} layers)`,
        visible: true,
        opacity: 100,
      };

      // Remove merged layers and add the new merged layer
      const updatedLayers = layers.filter(layer => !visibleLayerIds.includes(layer.id));
      updatedLayers.push(mergedLayer);

      // Save state for undo
      const beforeMergeState = {
        layers: [...layers],
        layer0Visible,
      };

      setLayers(updatedLayers);

      // If Layer 0 was merged, hide it
      if (visibleLayerIds.includes('layer-0')) {
        setLayer0Visible(false);
      }

      // Add to undo history
      addToHistory(currentImage || '');

      toast.success(`Merged ${layersToMerge.length} layers successfully!`);
    } catch (error: any) {
      console.error('❌ Error merging layers:', error);
      toast.error('Failed to merge layers. Please try again.');
    } finally {
      setMergeLoading(false);
      setCurrentApiType(null);
    }
  };

  /**
   * Handle compose layers - combine visible layers into final image
   * Creates a black background and composites all visible layers on top
   */
  const handleComposeLayers = async (
    visibleLayerUris: string[],
    layer0Visible: boolean,
    originalImageUri: string | null
  ) => {
    if (!canvasSessionId) {
      toast.error('Session ID missing');
      return;
    }

    try {
      setComposeLoading(true);
      setCurrentApiType('layerSegmentation');
      console.log('🎨 Composing', visibleLayerUris.length, 'visible layers...');

      // Get image dimensions from base Layer 0 image or original image
      const baseImageUri = baseLayer0Image || originalImageUri || currentImage;
      if (!baseImageUri) {
        throw new Error('No base image available for dimensions');
      }

      const imageDimensions = await new Promise<{ width: number; height: number }>((resolve, reject) => {
        Image.getSize(
          baseImageUri,
          (width, height) => resolve({ width, height }),
          (error) => reject(error)
        );
      });

      // Build the layer stack: black background + all visible layers
      // Order: black background (implicit) -> Layer 0 (if visible, using base image) -> Layer 1 -> Layer 2 -> ... -> Layer N
      const layersToComposite: string[] = [];

      // Add Layer 0 if visible (use base Layer 0 image, not the modified one)
      if (layer0Visible && baseLayer0Image) {
        layersToComposite.push(baseLayer0Image);
        console.log('✅ Adding Layer 0 (base image) to composition');
      }

      // Get visible layers from the layers array, sorted by layer number (Layer 1, Layer 2, etc.)
      // Extract layer numbers from layer names (e.g., "Layer 1" -> 1, "Layer 2" -> 2)
      const visibleLayersSorted = layers
        .filter(layer => layer.visible)
        .sort((a, b) => {
          // Extract number from layer name (e.g., "Layer 1" -> 1, "Layer 2" -> 2)
          const getLayerNumber = (name: string): number => {
            const match = name.match(/Layer\s+(\d+)/i);
            return match ? parseInt(match[1], 10) : 999; // Put non-matching names at the end
          };
          return getLayerNumber(a.name) - getLayerNumber(b.name);
        });

      // Add sorted visible layers in order (Layer 1, Layer 2, ..., Layer N)
      const otherVisibleLayerUris = visibleLayersSorted.map(layer => layer.uri);
      layersToComposite.push(...otherVisibleLayerUris);

      console.log(`✅ Total layers to composite: ${layersToComposite.length} (black background + Layer 0 + ${otherVisibleLayerUris.length} other visible layers)`);
      console.log(`✅ Layer order: ${layer0Visible && baseLayer0Image ? 'Layer 0, ' : ''}${visibleLayersSorted.map(l => l.name).join(', ')}`);

      // Composite all layers on black canvas (black background is created automatically)
      // This creates: black background -> Layer 0 -> Layer 1 -> ... -> Layer N
      const finalCompositeImage = await compositeLayersOnBlackCanvas(
        layersToComposite,
        imageDimensions.width,
        imageDimensions.height
      );

      console.log('✅ Composite image created with black background and all visible layers');

      // Send the single composite image to the compose API
      const result = await LayerSegmentationService.composeLayers(
        finalCompositeImage,
        canvasSessionId
      );

      if (result.image_base64) {
        // Convert base64 to data URI
        const composedImageUri = LayerSegmentationService.base64ToDataUri(result.image_base64);

        // Update canvas with composed image
        setPreviousImage(currentImage);
        setCurrentImage(composedImageUri);
        setHasRedoAvailable(false);

        setCanvasImage(composedImageUri);
        addToHistory(composedImageUri);
        setOriginalImage(composedImageUri);
        setCapturedCompositeImage(composedImageUri);
        setSharedImage(composedImageUri);

        // Clear layers (since there's just 1 layer now)
        setLayers([]);
        setHasLayerized(false);
        setLayer0Visible(true);
        setIsolatedLayerId(null);

        // Hide layers modal
        setShowLayersModal(false);

        // Enable drag & drop and sketch to image buttons
        // (They are already enabled when hasLayerized is false)

        console.log('✅ Compose complete: Final image displayed on canvas');
        toast.success('Layers composed successfully!');
      } else {
        throw new Error('No image returned from compose API');
      }
    } catch (error: any) {
      console.error('❌ Error composing layers:', error);
      toast.error('Failed to compose layers. Please try again.');
    } finally {
      setComposeLoading(false);
      setCurrentApiType(null);
    }
  };

  // ========================================
  // END LAYER SEGMENTATION & EDITING
  // ========================================

  const removeReferenceImage_OLD = () => {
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
    // Show confirmation modal first
    setShowAdvancedModeModal(true);
  };

  const handleAdvancedModeContinue = async () => {
    console.log('🔄 Switching to Advanced mode');
    setShowAdvancedModeModal(false);

    // Show loading
    setLoading(true);
    setCurrentApiType('layerSegmentation');

    try {
      // Update mode state to Advanced
      setCurrentMode('manual');

      // Segment image into layers when switching to Advanced mode
      if (currentImage) {
        await handleSegmentImage(currentImage);
      } else {
        throw new Error('No image available to segment');
      }

      setLoading(false);
      setCurrentApiType(null);
    } catch (error: any) {
      console.error('❌ Error switching to Advanced mode:', error);
      setLoading(false);
      setCurrentApiType(null);

      // Revert mode back to Basic
      setCurrentMode('ai');

      // Show error to user
      const errorMessage = error.message || 'Failed to load layers. Please try again.';
      Alert.alert('Advanced Mode Error', errorMessage);
      return;
    }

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

    // Stay in canvas editor - don't navigate to manual editor
    console.log('✅ Advanced mode activated with layers');
  };


  const handleAspectRatioSelect = async (label: string, size: string) => {
    if (!currentImage) {
      console.log('⚠️ No image to save');
      clearAllState();
      clearCameraFlow();
      clearCanvasData();
      clearAllDoodle();
      router.replace('/');
      return;
    }

  };

  const [actualWidth, setActualWidth] = useState<number | null>(null);
  const [actualHeight, setActualHeight] = useState<number | null>(null);

  const [topBarHeight, setTopBarHeight] = useState(0);
  const [bottomBarHeight, setBottomBarHeight] = useState(0);

  // Responsive calculations for navbar with comprehensive breakpoints
  const isVerySmallScreen = screenWidth < 360;      // Very small phones
  const isSmallScreen = screenWidth >= 360 && screenWidth < 400;  // Small phones
  const isMediumScreen = screenWidth >= 400 && screenWidth < 768; // Medium phones/tablets
  const isLargeScreen = screenWidth >= 768 && screenWidth < 1024; // Large tablets/small laptops
  const isVeryLargeScreen = screenWidth >= 1024;    // Large laptops/desktops

  // Responsive icon sizes - maintain visual consistency
  const iconSize = isVerySmallScreen ? 19 : isSmallScreen ? 20 : isMediumScreen ? 21 : isLargeScreen ? 22 : 23;
  const iconButtonPadding = isVerySmallScreen ? 3 : isSmallScreen ? 4 : isMediumScreen ? 5 : isLargeScreen ? 6 : 7;
  const iconButtonMinSize = isVerySmallScreen ? 30 : isSmallScreen ? 32 : isMediumScreen ? 36 : 40;

  // Responsive padding and margins - ensure sufficient spacing on all screens
  const topBarPaddingH = isVerySmallScreen ? 6 : isSmallScreen ? 8 : isMediumScreen ? 12 : isLargeScreen ? 16 : 20;
  const topBarPaddingV = isVerySmallScreen ? 6 : isSmallScreen ? 8 : isMediumScreen ? 10 : isLargeScreen ? 12 : 14;
  const topBarMarginH = isVerySmallScreen ? 2 : isSmallScreen ? 4 : isMediumScreen ? 8 : isLargeScreen ? 12 : 16;
  const topBarActionsGap = isVerySmallScreen ? 2 : isSmallScreen ? 3 : isMediumScreen ? 4 : isLargeScreen ? 5 : 6;
  const topBarActionsMarginL = isVerySmallScreen ? 2 : isSmallScreen ? 4 : isMediumScreen ? 8 : isLargeScreen ? 10 : 12;

  // Define isDrawingEnabled before getCanvasDimensions to avoid initialization error
  const isDrawingEnabled = (
    selectedTool === 'draw' ||
    selectedTool === 'erase' ||
    selectedTool === 'sketch_to_image'
  ) && (drawingColor !== null || selectedTool === 'erase');

  const getCanvasDimensions = () => {
    const currentDimensions = aspectRatioHistory[aspectRatioIndex] || dimensions;
    const [widthStr, heightStr] = currentDimensions.split(' x ');
    const width = parseInt(widthStr);
    const height = parseInt(heightStr);
    const maxWidth = screenWidth * 0.9;
    // Keep canvas size consistent regardless of tool selection
    const maxHeight = screenHeight * 0.5;
    const scale = Math.min(maxWidth / width, maxHeight / height, 1);
    const calculatedDimensions = { width: width * scale, height: height * scale };
    console.log('📐 Canvas dimensions (scaled from aspect ratio):', calculatedDimensions.width.toFixed(2), 'x', calculatedDimensions.height.toFixed(2));
    return calculatedDimensions;
  };

  const canvasDimensions = getCanvasDimensions();
  // Show white image when no image is loaded (when opened)
  const shownImage = currentImage || whiteimg;

  // When image loads, request SAM masks in background
  useEffect(() => {
    let mounted = true;
    if (!shownImage) return;

    (async () => {
      try {
        // Image changed - GestureCoordinator will handle segmentation on long-press
        console.log('🖼️ Image ready for drag-and-drop via GestureCoordinator');
      } catch (err) {
        if (mounted) console.error('❌ Error:', err);
      }
    })();

    return () => { mounted = false; };
  }, [shownImage]);

  const closePromptModal = () => {
    if (loading) return;
    setShowPromptModal(false);
    Keyboard.dismiss();
  };

  const panResponder = useMemo(
    () =>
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
      }),
    [canvasDimensions.width]
  );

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
        console.log('📐 Actual image size (Image.getSize):', w, 'x', h);
      },
      error => {
        console.warn('Failed to get image size', error);
        setActualWidth(null);
        setActualHeight(null);
      }
    );
  }, [shownImage]);


  const canShowSlider = previousImage && currentImage && previousImage !== currentImage;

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
          style={[
            styles.topBarWrapper,
            {
              paddingHorizontal: topBarMarginH,
              paddingTop: isVerySmallScreen ? 4 : isSmallScreen ? 6 : isMediumScreen ? 8 : 10,
              paddingBottom: isVerySmallScreen ? 4 : isSmallScreen ? 6 : isMediumScreen ? 8 : 10,
            }
          ]}
        >
          <View
            style={[
              styles.topBar,
              {
                paddingHorizontal: topBarPaddingH,
                paddingVertical: topBarPaddingV,
                minHeight: isVerySmallScreen ? 40 : isSmallScreen ? 44 : isMediumScreen ? 48 : isLargeScreen ? 52 : 56,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              }
            ]}
            onLayout={(event) => {
              const { width, height } = event.nativeEvent.layout;
              console.log('📏 TopBar onLayout dimensions:', width, 'x', height);
              const wrapperPadding = topBarMarginH * 2;
              const totalHeight = height + (isVerySmallScreen ? 8 : isSmallScreen ? 12 : isMediumScreen ? 16 : 20);
              setTopBarHeight(totalHeight);
            }}
          >
            {/* Back button on the left */}
            <TouchableOpacity
              style={[
                styles.iconButton,
                {
                  padding: iconButtonPadding,
                  minWidth: iconButtonMinSize,
                  minHeight: iconButtonMinSize,
                  flexShrink: 0,
                }
              ]}
              onPress={handleLeave}
            >
              <MaterialIcons name="arrow-back" size={iconSize} color="#ffffff" />
            </TouchableOpacity>

            {/* Action buttons: Undo, Redo, Compare, Share on the right */}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: topBarActionsGap }}>
              <TouchableOpacity
                style={[
                  styles.iconButton,
                  {
                    padding: iconButtonPadding,
                    minWidth: iconButtonMinSize,
                    minHeight: iconButtonMinSize,
                  },
                  !canRedo && styles.iconButtonDisabled
                ]}
                onPress={handleRedo}
                disabled={!canRedo || loading}
              >
                <MaterialIcons name="redo" size={iconSize} color={canRedo && !loading ? '#ffffff' : '#666'} />
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.iconButton,
                  {
                    padding: iconButtonPadding,
                    minWidth: iconButtonMinSize,
                    minHeight: iconButtonMinSize,
                  },
                  !canUndo && styles.iconButtonDisabled
                ]}
                onPress={handleUndo}
                disabled={!canUndo || loading}
              >
                <MaterialIcons name="undo" size={iconSize} color={canUndo && !loading ? '#ffffff' : '#666'} />
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.iconButton,
                  {
                    padding: iconButtonPadding,
                    minWidth: iconButtonMinSize,
                    minHeight: iconButtonMinSize,
                  },
                  showComparisonSlider && styles.iconButtonActive,
                  !canShowSlider && styles.iconButtonDisabled
                ]}
                onPress={toggleComparisonSlider}
                disabled={!canShowSlider || loading}
              >
                <MaterialIcons
                  name="compare"
                  size={iconSize}
                  color={showComparisonSlider ? '#31a8ff' : (canShowSlider && !loading ? '#ffffff' : '#666')}
                />
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.iconButton,
                  {
                    padding: iconButtonPadding,
                    minWidth: iconButtonMinSize,
                    minHeight: iconButtonMinSize,
                  },
                  !currentImage && styles.iconButtonDisabled
                ]}
                onPress={() => {
                  if (currentImage) {
                    setShowShareModal(true);
                  }
                }}
                disabled={!currentImage || loading}
              >
                <MaterialIcons
                  name="share"
                  size={iconSize}
                  color={currentImage && !loading ? '#ffffff' : '#666'}
                />
              </TouchableOpacity>
            </View>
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
                      uri={currentImage || whiteimg}
                      adjustments={colorAdjustments}
                      width={canvasDimensions.width}
                      height={canvasDimensions.height}
                      resizeMode="contain"
                    />
                  ) : (
                    <Image
                      source={{ uri: currentImage || whiteimg }}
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
              // PATH 1: Drawing/Text/Blur mode - WITH ZoomableCanvasView for zoom/pan
              <View style={{ position: 'relative' }}>
                {/* Text Tool Hint */}
                {isTextToolActive && shownImage && !isTextEditorOpen && (
                  <View style={styles.textToolHint}>
                    <Text style={styles.textToolHintText}>Tap on the image to add text</Text>
                  </View>
                )}
                <ZoomableCanvasView
                  width={canvasDimensions.width}
                  height={canvasDimensions.height}
                  isDrawingEnabled={isDrawingEnabled || isTextToolActive || isBlurEnabled}
                  hideZoomIndicator={isTextEditorOpen}
                  onTransformChange={setTransform}
                >
                  {(transform) => (
                    <ViewShot
                      ref={canvasRef}
                      options={{ format: 'png', quality: 1.0 }}
                      style={{
                        width: canvasDimensions.width,
                        height: canvasDimensions.height,
                        backgroundColor: 'transparent',
                      }}
                    >
                      {showColorAdjustment ? (
                        <FilteredImage
                          uri={shownImage}
                          adjustments={colorAdjustments}
                          width={canvasDimensions.width}
                          height={canvasDimensions.height}
                          resizeMode="contain"
                        />
                      ) : layers.length > 0 ? (
                        // Show layers composition (respects visibility)
                        <LayersComposition
                          layers={layers}
                          originalImageUri={baseLayer0Image || originalImage || currentImage || shownImage}
                          width={canvasDimensions.width}
                          height={canvasDimensions.height}
                          layer0Visible={layer0Visible}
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

                      {/* DrawingCanvas */}
                      {shownImage && isDrawingEnabled && (
                        <View
                          style={{
                            position: 'absolute',
                            left: 0,
                            top: 0,
                            width: canvasDimensions.width,
                            height: canvasDimensions.height,
                            zIndex: 10, // Ensure it's above the image
                          }}
                          pointerEvents="auto"
                          collapsable={false} // Prevent view from being collapsed/optimized away
                        >
                          <DrawingCanvas
                            baseImageUri={shownImage}
                            canvasWidth={canvasDimensions.width}
                            canvasHeight={canvasDimensions.height}
                            drawingColor={drawingColor || '#000000'}
                            isEraser={selectedTool === 'erase'}
                            enabled={isDrawingEnabled && !loading}
                            onPathsChange={handlePathsChange}
                            existingPaths={currentDrawingPaths}
                            onDrawingComplete={wrappedHandleDrawingComplete}
                            strokeWidth={selectedTool === 'sketch_to_image' ? sketchBrushSize : 5}
                            strokeOpacity={1}
                            zoomScale={transform.scale}
                            zoomTranslateX={transform.translateX}
                            zoomTranslateY={transform.translateY}
                          />
                        </View>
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

                      {/* BlurPenImage - only render if there are blur paths or blur is enabled */}
                      {shownImage && (blurPaths.length > 0 || isBlurEnabled) && (
                        <View
                          style={{ position: 'absolute', left: 0, top: 0, backgroundColor: 'transparent' }}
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
                  )}
                </ZoomableCanvasView>
              </View>
            ) : (
              // PATH 2: Zoom/Drag-drop mode - WITH GestureCoordinator AND ZoomableCanvasView
              <View style={{ position: 'relative' }}>
                {/* Drag & Drop Hint */}
                {isDragDropModeActive && shownImage && !isDragDropDragging && (
                  <View style={styles.dragDropHint}>
                    <Text style={styles.dragDropHintText}>Double Tap to Select the Object</Text>
                  </View>
                )}
                <ZoomableCanvasView
                  width={canvasDimensions.width}
                  height={canvasDimensions.height}
                  isDrawingEnabled={false}
                  isDragDropEnabled={isDragDropEnabled}
                  isDragging={isDragDropDragging}
                >
                  <GestureCoordinator
                    imageUri={shownImage}
                    canvasWidth={canvasDimensions.width}
                    canvasHeight={canvasDimensions.height}
                    imageWidth={actualWidth || canvasDimensions.width}
                    imageHeight={actualHeight || canvasDimensions.height}
                    onComposeComplete={(newImageUri: any) => {
                      handleDragDropComplete(newImageUri);
                      setIsDragDropModeActive(false); // Reset after completion
                    }}
                    onComposingChange={setDndComposing}
                    onDraggingChange={(dragging) => {
                      setIsDragDropDragging(dragging);
                      if (!dragging) {
                        setIsDragDropModeActive(false); // Reset when dragging stops
                      }
                    }}
                    onActivateDragDropMode={() => {
                      // Activate drag-drop mode when long-pressed on mobile
                      setSelectedTool('drag-drop');
                      setIsDragDropModeActive(true);
                    }}
                    enabled={isDragDropEnabled && !loading}
                    recentDrawingEndTimestamp={lastDrawingEndRef.current || undefined}
                    isDragDropModeActive={isDragDropModeActive}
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
                      {showColorAdjustment ? (
                        <FilteredImage
                          uri={shownImage}
                          adjustments={colorAdjustments}
                          width={canvasDimensions.width}
                          height={canvasDimensions.height}
                          resizeMode="contain"
                        />
                      ) : layers.length > 0 ? (
                        // Show layers composition (respects visibility)
                        <LayersComposition
                          layers={layers}
                          originalImageUri={baseLayer0Image || originalImage || currentImage || shownImage}
                          width={canvasDimensions.width}
                          height={canvasDimensions.height}
                          layer0Visible={layer0Visible}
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

                      {/* BlurPenImage - only render if there are blur paths or blur is enabled */}
                      {shownImage && (blurPaths.length > 0 || isBlurEnabled) && (
                        <View
                          key="blur-layer-2"
                          style={{ position: 'absolute', left: 0, top: 0, backgroundColor: 'transparent' }}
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
                </ZoomableCanvasView>
              </View>
            )
          )
        ) : (
          // No image loaded
          <View style={{ position: 'relative' }}>
            <View style={[styles.canvas, { width: canvasDimensions.width, height: canvasDimensions.height }]}>
              {/* <Text style={{ color: '#999', fontSize: 16 }}>No image loaded</Text> */}
            </View>
          </View>
        )
        }

        {/* Floating Layer Thumbnail - Show in Advanced mode OR when layers are loaded */}
        {(currentMode === 'manual' || layers.length > 0) && shownImage && !showPromptModal && !showReplicationModal && !showIdeationModal && !showRefineModal && !isTextEditorOpen && !showColorAdjustment && (
          <View style={styles.floatingLayerThumbnail}>
            <LayerThumbnail
              imageUri={currentImage || shownImage || ''}
              layerCount={layers.length}
              onPress={() => setShowLayersModal(true)}
              disabled={loading}
            />
          </View>
        )}
      </View>

      {/* Bottom Bar */}
      {!showPromptModal && !showReplicationModal && !showColorAdjustment && !isBlurEnabled && !showSuggestions && !showIdeationModal && !showRefineModal && (
        <View
          style={styles.bottomBar}
          onLayout={(event) => {
            const { width, height } = event.nativeEvent.layout;
            console.log('📏 BottomBar onLayout dimensions:', width, 'x', height);
            setBottomBarHeight(height);
          }}
        >
          <View style={[styles.bottomActionsContainer, hideBottomActions && { visibility: 'hidden' }]}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.bottomActionsScroll}
              contentContainerStyle={styles.bottomActionsScrollContent}
            >
              {/* Layerize */}
              <TouchableOpacity
                style={[styles.bottomActionButtonWithLabel, (showLayersModal && layers.length > 0 && currentApiType !== 'layerSegmentation') && styles.bottomActionButtonActive]}
                onPress={async () => {
                  if (!currentImage) return;
                  setIsDragDropModeActive(false);
                  setHasLayerized(true); // Mark that layerize has been pressed - disable drag & drop and sketch to image permanently
                  setCurrentApiType('layerSegmentation');
                  setLoading(true);
                  try {
                    await handleSegmentImage(currentImage);
                    // Layers will be shown on the right automatically if successful (via floatingLayerThumbnail)
                  } catch (error) {
                    // Error is already handled in handleSegmentImage with toast
                    console.error('Layer segmentation failed:', error);
                  } finally {
                    setLoading(false);
                    setCurrentApiType(null);
                  }
                }}
                disabled={loading || !currentImage}
              >
                <MaterialIcons
                  name="layers"
                  size={24}
                  color={loading || !currentImage ? "#666666" : (showLayersModal && layers.length > 0 && currentApiType !== 'layerSegmentation') ? "#31a8ff" : "#ffffff"}
                />
                <Text style={[styles.bottomActionLabel, (!loading && currentImage) && styles.bottomActionLabelActive]}>
                  Layerize
                </Text>
              </TouchableOpacity>

              {/* Strength Control */}
              <TouchableOpacity
                style={[
                  styles.bottomActionButtonWithLabel,
                  showRefineModal && styles.bottomActionButtonActive,
                  (!hasKkRequestMade || loading || !currentImage) && styles.bottomActionButtonDisabled
                ]}
                onPress={() => {
                  setIsDragDropModeActive(false);
                  setShowRefineModal(true);
                  setShowReplicationModal(false);
                  setShowIdeationModal(false);
                  setShowAIStudioModal(false);
                  setShowFiltersModal(false);
                  setShowSuggestions(false);
                  setSelectedTool(null);
                }}
                disabled={!hasKkRequestMade || loading || !currentImage}
              >
                <MaterialIcons
                  name="tune"
                  size={24}
                  color={loading || !currentImage ? "#666666" : showRefineModal ? "#31a8ff" : "#ffffff"}
                />
                <Text style={[styles.bottomActionLabel, (!loading && currentImage) && styles.bottomActionLabelActive]}>
                  Strength Control
                </Text>
              </TouchableOpacity>

              {/* Drag & Drop */}
              <TouchableOpacity
                style={[styles.bottomActionButtonWithLabel, (isDragDropDragging || isDragDropModeActive) && styles.bottomActionButtonActive]}
                onPress={() => {
                  // Toggle drag-drop mode - if already active, deselect it
                  if (isDragDropModeActive || selectedTool === 'drag-drop') {
                    setSelectedTool(null);
                    setIsDragDropModeActive(false);
                    setIsDragDropDragging(false);
                  } else {
                    // Activate drag-drop mode
                    setSelectedTool('drag-drop');
                    setIsDragDropModeActive(true);
                    // Close other modals
                    setShowReplicationModal(false);
                    setShowIdeationModal(false);
                    setShowAIStudioModal(false);
                    setShowSuggestions(false);
                    setShowSketchColorModal(false);
                  }
                }}
                disabled={loading || !currentImage || showLayersModal || currentApiType === 'layerSegmentation' || hasLayerized}
              >
                <MaterialIcons
                  name="open-with"
                  size={24}
                  color={loading || !currentImage || showLayersModal || currentApiType === 'layerSegmentation' || hasLayerized ? "#666666" : isDragDropDragging || isDragDropModeActive ? "#31a8ff" : "#ffffff"}
                />
                <Text style={[styles.bottomActionLabel, ((isDragDropDragging || isDragDropModeActive) || (!loading && currentImage && !showLayersModal && currentApiType !== 'layerSegmentation' && !hasLayerized)) && styles.bottomActionLabelActive]}>
                  Drag & Drop
                </Text>
              </TouchableOpacity>

              {/* Replication */}
              <TouchableOpacity
                style={[styles.bottomActionButtonWithLabel, showReplicationModal && styles.bottomActionButtonActive]}
                onPress={() => {
                  setIsDragDropModeActive(false);
                  setShowReplicationModal(true);
                  setShowIdeationModal(false);
                  setShowRefineModal(false);
                  setShowAIStudioModal(false);
                  setShowFiltersModal(false);
                  setShowSuggestions(false);
                  setSelectedTool(null);
                }}
                disabled={loading || disabledButtons.includes(1)}
              >
                <MaterialIcons
                  name="content-copy"
                  size={24}
                  color={disabledButtons.includes(1) ? "#666666" : showReplicationModal ? "#31a8ff" : "#ffffff"}
                />
                <Text style={[styles.bottomActionLabel, (!disabledButtons.includes(1) && !loading) && styles.bottomActionLabelActive]}>
                  Replication
                </Text>
              </TouchableOpacity>

              {/* Sketch to Image */}
              <TouchableOpacity
                style={[styles.bottomActionButtonWithLabel, selectedTool === 'sketch_to_image' && styles.bottomActionButtonActive]}
                onPress={() => {
                  // Toggle sketch to image - if already active, deselect it
                  if (selectedTool === 'sketch_to_image') {
                    setSelectedTool(null);
                    setShowSketchColorModal(false);
                    setCurrentDrawingPaths([]);
                  } else {
                    setIsDragDropModeActive(false);
                    setShowSketchColorModal(true);
                    setShowReplicationModal(false);
                    setShowIdeationModal(false);
                    setShowAIStudioModal(false);
                    setShowSuggestions(false);
                  }
                }}
                disabled={loading || !currentImage || showLayersModal || currentApiType === 'layerSegmentation' || hasLayerized}
              >
                <MaterialIcons
                  name="edit"
                  size={24}
                  color={loading || !currentImage || showLayersModal || currentApiType === 'layerSegmentation' || hasLayerized ? "#666666" : selectedTool === 'sketch_to_image' ? "#31a8ff" : "#ffffff"}
                />
                <Text style={[styles.bottomActionLabel, (selectedTool === 'sketch_to_image' || (!loading && currentImage && !showLayersModal && currentApiType !== 'layerSegmentation' && !hasLayerized)) && styles.bottomActionLabelActive]}>
                  Sketch to Image
                </Text>
              </TouchableOpacity>

              {/* Smart Suggestions */}
              <TouchableOpacity
                style={[styles.bottomActionButtonWithLabel, showSuggestions && styles.bottomActionButtonActive]}
                onPress={() => {
                  setIsDragDropModeActive(false);
                  setShowSuggestions(s => !s);
                }}
                disabled={loading || !currentImage || disabledButtons.includes(0)}
              >
                <MaterialIcons
                  name="lightbulb"
                  size={24}
                  color={disabledButtons.includes(0) ? "#666666" : showSuggestions ? "#31a8ff" : currentImage ? "#ffffff" : "#666666"}
                />
                <Text style={[styles.bottomActionLabel, (!disabledButtons.includes(0) && !loading && currentImage) && styles.bottomActionLabelActive]}>
                  Smart Suggestions
                </Text>
              </TouchableOpacity>

              {/* Tools */}
              <TouchableOpacity
                style={[styles.bottomActionButtonWithLabel, showAIStudioModal && styles.bottomActionButtonActive]}
                onPress={() => {
                  setIsDragDropModeActive(false);
                  setShowAIStudioModal(true);
                  setShowFiltersModal(false);
                  setShowRefineModal(false);
                  setShowReplicationModal(false);
                  setShowIdeationModal(false);
                  setShowSuggestions(false);
                }}
                disabled={loading || disabledButtons.includes(4)}
              >
                <MaterialIcons
                  name="build"
                  size={24}
                  color={disabledButtons.includes(4) ? "#666666" : showAIStudioModal ? "#31a8ff" : "#ffffff"}
                />
                <Text style={[styles.bottomActionLabel, (!disabledButtons.includes(4) && !loading) && styles.bottomActionLabelActive]}>
                  Tools
                </Text>
              </TouchableOpacity>
            </ScrollView>
          </View>

          <View style={[styles.inputBarWrapper, loading && { opacity: 0.6 }]}>
            <View style={styles.inputBarWrapperInnerDivider}>

              <TouchableOpacity
                style={styles.micButton}
                onPress={handleMicPress}
                disabled={loading}
              >
                <MaterialIcons
                  name="mic-none"
                  size={24}
                  color="#ffffff"
                />
              </TouchableOpacity>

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

      {/* Modals and Overlays */}
      <>
        {/* Prompt Modal */}
        <Modal
          visible={showPromptModal}
          animationType="none"
          transparent={true}
          onRequestClose={closePromptModal}
        >
          <SafeAreaView style={{ flex: 1 }} edges={[]}>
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
                              {typeof msg.text === 'string' ? msg.text : JSON.stringify(msg.text)}
                            </Text>
                          </View>
                        ))}
                      </ScrollView>
                    )}

                    {errorMsg && <Text style={styles.errorText}>{typeof errorMsg === 'string' ? errorMsg : JSON.stringify(errorMsg)}</Text>}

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
                      <TouchableOpacity
                        style={styles.micButton}
                        onPress={handleMicPress}
                        disabled={loading}
                      >
                        <MaterialIcons
                          name="mic-none"
                          size={24}
                          color="#ffffff"
                        />
                      </TouchableOpacity>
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
                          <Text style={{ color: '#ffffff', fontSize: 12 }}>...</Text>
                        ) : (
                          <MaterialIcons name="send" size={20} color="#ffffff" />
                        )}
                      </TouchableOpacity>
                    </View>
                  </View>
                </TouchableWithoutFeedback>
              </View>
            </TouchableWithoutFeedback>
          </SafeAreaView>
        </Modal>

        {/* Layers Modal */}
        <LayersModal
          visible={showLayersModal}
          onClose={() => {
            setShowLayersModal(false);
            setIsolatedLayerId(null); // Reset isolated layer when modal closes
          }}
          layers={layers}
          onLayersChange={(updatedLayers) => {
            setLayers(updatedLayers);
            // Force canvas update when layers change
          }}
          onLayerSelect={handleLayerSelect}
          selectedLayerId={selectedLayer?.id}
          originalImageUri={baseLayer0Image || originalImage || currentImage || shownImage}
          onDeleteLayer={handleDeleteLayer}
          onUndoDelete={handleUndoDelete}
          canUndoDelete={deletedLayersHistory.length > 0}
          onLayer0VisibilityChange={setLayer0Visible}
          onIsolatedLayerChange={setIsolatedLayerId}
          onCompose={(visibleLayerUris, layer0Visible, originalImageUri) =>
            handleComposeLayers(visibleLayerUris, layer0Visible, originalImageUri)
          }
          sessionId={canvasSessionId}
          composeLoading={composeLoading}
          onMerge={(visibleLayerIds, layer0Visible) =>
            handleMergeLayers(visibleLayerIds, layer0Visible)
          }
          mergeLoading={mergeLoading}
        />

        {/* Prompt Input Modal for Layer Editing */}
        <PromptInputModal
          visible={showPromptInputModal}
          onClose={() => {
            setShowPromptInputModal(false);
            setSelectedLayer(null);
          }}
          onSubmit={handlePromptSubmit}
          layerName={selectedLayer?.name}
          isLoading={editingLoading}
        />

        {/* Blur Modal */}
        {
          isBlurEnabled && (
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
                  maximumValue={25}
                  step={1}
                  value={blurSize}
                  onValueChange={(val) => setBlurSize(Math.round(val))}
                  minimumTrackTintColor="#31a8ff"
                  maximumTrackTintColor="#404040"
                  thumbTintColor="#31a8ff"
                />
              </View>

              <View style={styles.blurModalFooter}>
                <Text style={styles.blurModalHint}>Draw on the image to blur areas</Text>
              </View>
            </View>
          )
        }

        <ReplicationModal
          visible={showReplicationModal}
          onClose={() => { setShowReplicationModal(false); setSelectedTool(null); }}
          targetImage={(() => {
            // Check layer visibility and get the image to use
            const imageResult = getImageForApiCall(layers, layer0Visible, originalImage || currentImage);
            if (!imageResult.imageUri) {
              toast.error(imageResult.errorMessage || 'Select 1 layer');
              return null;
            }
            return imageResult.imageUri;
          })()}
          onReferenceImageSelected={(imageUri) => {
            setReferenceImageForStyle(imageUri);
            setIsReferenceFromPlusButton(false); // Allow text input when from replication modal
          }}
          onReplicationStart={() => {
            setShowReplicationLoading(true);
          }}
          onReplicationError={() => {
            setShowReplicationLoading(false);
          }}
          onImageGenerated={(imageBase64, refinedPrompt) => {
            console.log('🎨 Replication complete, updating canvas with new image');
            console.log('📝 Refined prompt:', refinedPrompt);

            // Hide loading screen
            setShowReplicationLoading(false);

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
          canvasImageUri={(() => {
            // Only check layers if layers exist (hasLayerized is true)
            if (hasLayerized && layers.length > 0) {
              // Check layer visibility and get the image to use
              const imageResult = getImageForApiCall(layers, layer0Visible, originalImage || currentImage);
              if (!imageResult.imageUri) {
                // Don't show toast here, let SmartSuggestions handle it when user tries to apply
                return null;
              }
              return imageResult.imageUri;
            }
            // If no layers, use currentImage as before
            return currentImage;
          })()}
          onApplyImage={handleApplySuggestionImage}
        />

        <AspectRatioModal
          visible={showAspectRatioModal}
          onClose={() => { setShowAspectRatioModal(false); setSelectedTool(null); }}
          onAspectRatioSelect={handleAspectRatioSelect}
        />

        {/* IdeationModal - Component not found, commented out
      <IdeationModal
        visible={showIdeationModal}
        onClose={() => { setShowIdeationModal(false); setSelectedTool(null); }}
      />
      */}

        <ControlAIModal
          visible={showControlAIModal}
          onClose={() => { setShowControlAIModal(false); setSelectedTool(null); }}
          targetImage={currentImage}
        />

        <AIToolsModal
          visible={showAIStudioModal}
          onClose={() => setShowAIStudioModal(false)}
          disabled={loading}
          onToolSelect={handleToolSelect}
          onTextToolPress={handleTextToolPress}
          selectedToolId={selectedTool}
        />

        {/* Filters Modal */}
        {
          currentImage && (
            <FiltersModal
              visible={showFiltersModal}
              onClose={() => { setShowFiltersModal(false); setSelectedTool(null); }}
              imageUri={currentImage}
              onFilterSelect={(filterId) => {
                console.log('🎨 Filter selected:', filterId);
              }}
              onFilterApply={(filteredImageUri) => {
                console.log('✅ Applying filtered image to canvas');
                console.log('📸 Filtered image URI length:', filteredImageUri?.length || 0);
                console.log('📸 Current image before filter:', currentImage?.substring(0, 50) || 'null');

                if (!filteredImageUri || filteredImageUri.length < 100) {
                  console.error('❌ Invalid filtered image URI provided');
                  return;
                }

                // Ensure we have a valid data URI
                if (!filteredImageUri.startsWith('data:') && !filteredImageUri.startsWith('http') && !filteredImageUri.startsWith('file://')) {
                  console.error('❌ Filtered image URI is not a valid format');
                  return;
                }

                console.log('📸 Filtered image URI preview:', filteredImageUri.substring(0, 100));

                setPreviousImage(currentImage);
                setCurrentImage(filteredImageUri);
                setHasRedoAvailable(false);

                setCanvasImage(filteredImageUri);
                addToHistory(filteredImageUri);
                setOriginalImage(filteredImageUri);
                setCapturedCompositeImage(filteredImageUri);
                setSharedImage(filteredImageUri);

                console.log('✅ All image states updated with filtered image');

                setShowFiltersModal(false);
                setSelectedTool(null);
              }}
            />
          )
        }

        {/* Image Refine Modal */}
        <ImageRefineModal
          visible={showRefineModal}
          onClose={() => {
            setShowRefineModal(false);
            setSelectedTool(null);
            setInitialRefinePrompt(null);
            setInitialRefineSliderValue(null);
          }}
          currentImageUri={currentImage}
          initialPrompt={initialRefinePrompt}
          initialSliderValue={initialRefineSliderValue}
          prevPrompts={prevPrompts}
          prevSliders={prevSliders}
          originalImageForKk={originalImageForKk}
          sessionId={canvasSessionId ?? undefined}
          onImageRefined={(refinedImageUri, updatedSliders) => {
            console.log('✅ Image refined, updating canvas');
            setPreviousImage(currentImage); // Save current before updating for slider comparison
            setCurrentImage(refinedImageUri);
            setHasRedoAvailable(false);
            setCanvasImage(refinedImageUri);
            setSharedImage(refinedImageUri);
            // Don't update generatedImage - keep the original INPUT image for future refinements
            setCapturedCompositeImage(refinedImageUri);
            addToHistory(refinedImageUri);

            // Update prevSliders if provided
            if (updatedSliders) {
              console.log('📊 prev_sliders updated from ImageRefineModal:', updatedSliders);
              setPrevSliders(updatedSliders);
            }
            setShowRefineModal(false);
          }}
        />

        {/* Poster MCQ Modal */}
        {
          posterMCQData && (
            <PosterMCQModal
              visible={showPosterMCQModal}
              onClose={() => {
                setShowPosterMCQModal(false);
                setShowPosterResumeBox(true);
              }}
              questions={posterMCQData.questions || []}
              onSubmit={handlePosterMCQSubmit}
              loading={posterLoading}
              generatedImageBase64={posterGeneratedImage}
              isTextOverlayStage={isTextOverlayStage}
              textQuestion={posterTextQuestion}
              onTextDecision={handleTextDecision}
            />
          )
        }

        {/* Poster Resume Box */}
        {
          showPosterResumeBox && posterMCQData && (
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
                  Resume Poster Customization ({posterMCQData.questions?.length || 0} questions)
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
          )
        }

        {/* Select Tool Overlay */}
        {
          shownImage && showSelectOverlay && (
            <SelectToolOverlay
              visible={showSelectOverlay}
              canvasWidth={canvasDimensions.width}
              canvasHeight={canvasDimensions.height}
              onSelectionCapture={handleSelectionCapture}
              onClose={() => setShowSelectOverlay(false)}
              imageUri={shownImage}
            />
          )
        }

        {/* Sketch Color Selection Modal */}
        <SketchColorModal
          visible={showSketchColorModal}
          onClose={() => setShowSketchColorModal(false)}
          onColorSelect={handleSketchColorSelect}
        />

        {/* C olor Adjustment Panel */}
        {
          currentImage && (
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
          )
        }

        {/* Sharpen Modal */}
        {
          currentImage && (
            <SharpenModal
              visible={showSharpenModal}
              onClose={() => setShowSharpenModal(false)}
              imageUri={currentImage}
              onApply={handleApplySharpen}
            />
          )
        }

        {/* Crop Modal */}
        {
          currentImage && (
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
          )
        }

        {/* Advanced Mode Confirmation Modal */}
        <Modal visible={showAdvancedModeModal} transparent animationType="fade" onRequestClose={() => setShowAdvancedModeModal(false)}>
          <TouchableWithoutFeedback onPress={() => setShowAdvancedModeModal(false)}>
            <View style={styles.modalOverlay}>
              <TouchableWithoutFeedback>
                <View style={styles.leaveModal}>
                  <Text style={styles.leaveModalTitle}>Advanced Mode</Text>
                  <Text style={styles.leaveModalText}>
                    Advanced mode will break your image into separate elements and turn them into individual editable layers.
                  </Text>
                  <View style={styles.leaveModalButtons}>
                    <TouchableOpacity
                      onPress={() => setShowAdvancedModeModal(false)}
                      style={styles.leaveButton}
                    >
                      <Text style={styles.leaveButtonText}>No</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={handleAdvancedModeContinue}
                      style={styles.saveLeaveButton}
                    >
                      <Text style={styles.saveLeaveButtonText}>Continue</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              </TouchableWithoutFeedback>
            </View>
          </TouchableWithoutFeedback>
        </Modal>

        {
          currentDrawingPaths.length > 0 && (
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
          )
        }

        {/* Doodle Processing Overlay */}
        <DoodleLoading visible={loading && currentApiType === 'doodle'} />

        {/* Style Transfer Processing Overlay */}
        <StyleTransferByTextLoading visible={loading && currentApiType === 'styleTransfer'} />

        {/* Layer Segmentation Processing Overlay */}
        <LayerSegmentationLoading visible={(loading && currentApiType === 'layerSegmentation') || editingLoading || composeLoading} />

        {/* Poster Processing Overlay - Shows on canvas when modal is closed or backed out */}
        <PosterLoading visible={posterLoading && currentApiType === 'poster'} />

        {/* Share Modal */}
        <ShareModal
          visible={showShareModal}
          onClose={() => setShowShareModal(false)}
          imageUri={currentImage}
        />

        {/* Replication Loading */}
        <ReplicationLoading visible={showReplicationLoading} />

        {/* Toast Notification */}
      </>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  topBarWrapper: {
    width: '100%',
    alignSelf: 'stretch',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#1a1a1a',
    borderBottomWidth: 1,
    borderBottomColor: '#333',
    borderRadius: 50,
    zIndex: 1000,
    position: 'relative',
    overflow: 'hidden', // Prevent content from overflowing
    width: '100%', // Take full available width
  },
  iconButton: {
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconButtonActive: {
    backgroundColor: 'rgba(26, 115, 232, 0.2)',
  },
  iconButtonDisabled: {
    opacity: 0.3,
  },
  topBarActionsScroll: {
    flex: 1,
    minWidth: 0, // Allow flexbox to shrink below content size
    overflow: 'hidden', // Prevent content from overflowing
  },
  topBarActions: {
    flexDirection: 'row',
    alignItems: 'center',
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
  floatingLayerThumbnail: {
    position: 'absolute',
    bottom: 180,
    right: 16,
    zIndex: 10,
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
    // borderColor: 'rgba(255, 255, 255, 0.8)',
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
    backgroundColor: '#000000',
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    paddingBottom: 8,
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 50,
    borderColor: 'black',
  },
  bottomActionsContainer: {
    paddingHorizontal: 16,
    paddingBottom: 12,
    paddingTop: 12,
  },
  bottomActionsScroll: {
    flexGrow: 0,
  },
  bottomActionsScrollContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
  },
  bottomActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    backgroundColor: 'transparent',
    backdropFilter: 'blur(20px)',
    borderRadius: 24,
    paddingVertical: 10,
    paddingHorizontal: 20,
    borderWidth: 0,
    borderColor: 'transparent',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  bottomActionButtonDisabled: {
    opacity: 0.5,
  },
  bottomActionButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  bottomActionButtonWithLabel: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 12,
    minWidth: 80,
    gap: 4,
  },
  bottomActionButtonActive: {
    backgroundColor: 'rgba(49, 168, 255, 0.15)',
    borderRadius: 12,
  },
  bottomActionLabel: {
    color: '#666666',
    fontSize: 11,
    fontWeight: '500',
    textAlign: 'center',
  },
  bottomActionLabelActive: {
    color: '#ffffff',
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
    // backgroundColor: '#1a1a1a',
    backgroundColor: 'transparent',
    borderRadius: 24,
    marginBottom: 8,
    marginTop: -1, // Moved up by 5px (was 4, now -1)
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
    marginLeft: 16,
    marginRight: 16,
  },
  promptPanel: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
  chatScroll: {
    paddingHorizontal: 16,
    paddingTop: 12,
    maxHeight: Dimensions.get('window').height * 0.4,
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
    marginHorizontal: 8,
    marginBottom: 24,
    marginTop: -1,
    paddingHorizontal: 8,
    paddingVertical: 4,
    gap: 8,
    backgroundColor: '#2d2d2d',
    borderRadius: 24,
  },
  textInput: {
    flex: 1,
    fontSize: 15,
    paddingHorizontal: 8,
    paddingVertical: 0,
    color: '#ffffff',
    backgroundColor: '#2d2d2d6a',
    borderRadius: 18,
    textAlignVertical: 'center',
    ...(Platform.OS === 'web' && {
      outlineStyle: 'none' as any,
      outlineWidth: 0,
    }),
    alignContent: 'center',
    alignItems: 'center'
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
  dragDropHint: {
    position: 'absolute',
    top: -50,
    left: 0,
    right: 0,
    alignItems: 'center',
    zIndex: 100,
  },
  dragDropHintText: {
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
});