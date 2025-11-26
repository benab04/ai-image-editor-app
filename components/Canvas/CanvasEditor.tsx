import React, { useState, useEffect, useRef } from 'react';
import {
  View, TextInput, TouchableOpacity, Dimensions, useColorScheme, Image,
  Text, Keyboard, Platform, Animated, Modal, BackHandler, ActivityIndicator,
  ScrollView, TouchableWithoutFeedback, StyleSheet, PanResponder
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from 'expo-status-bar';
import { useRouter, useLocalSearchParams } from 'expo-router';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as ImagePicker from 'expo-image-picker';
import { captureRef } from 'react-native-view-shot';
import ViewShot from 'react-native-view-shot';
import ReplicationModal from './ReplicationModal';
import AIToolsSidebar from './AIToolsSidebar';
import SmartSuggestions from './SmartSuggestions';
import { useEditor } from '../../contexts/EditorContext';
import { useCanvas } from '../../contexts/CanvasContext';
import { useCameraFlow } from '../../contexts/CameraFlowContext';
import { useDoodle } from '../../contexts/DoodleContext';
import { StyleTransferByTextandImageService, ChatMessage } from '../../services/StyleTransferByTextandImageService';
import { DoodleService } from '../../services/DoodleService';
import DrawingCanvas, { PathData } from './DrawingCanvas';
import DoodleOnlyCanvas from './DoodleOnlyCanvas';
import ShareButton from './ShareButton';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

export default function CanvasEditor({ canvasSize, dimensions }: { canvasSize: string, dimensions: string }) {
  const [promptText, setPromptText] = useState<string>('');
  const [showReplicationModal, setShowReplicationModal] = useState(false);
  const [showAISidebar, setShowAISidebar] = useState(false);
  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [showPromptModal, setShowPromptModal] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [canSendButton, setCanSendButton] = useState(false);
  const [showComparisonSlider, setShowComparisonSlider] = useState(false);

  const [previousImage, setPreviousImage] = useState<string | null>(null);
  const [currentImage, setCurrentImage] = useState<string | null>(null);
  const [hasRedoAvailable, setHasRedoAvailable] = useState(false);
  const [referenceImageForStyle, setReferenceImageForStyle] = useState<string | null>(null);
  const [sliderPosition, setSliderPosition] = useState(0.1);

  // Drawing states - FIXED: No default selection
  const [selectedTool, setSelectedTool] = useState<string | null>(null);
  const [drawingColor, setDrawingColor] = useState<string | null>(null);
  const [currentDrawingPaths, setCurrentDrawingPaths] = useState<PathData[]>([]);
  const [pendingDoodle, setPendingDoodle] = useState<PathData[] | null>(null);

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const chatAppearAnim = useRef(new Animated.Value(0)).current;
  const chatScrollRef = useRef<ScrollView | null>(null);
  const canvasRef = useRef<any>(null);
  const doodleOnlyRef = useRef<any>(null);

  const colorScheme = useColorScheme();
  const isDarkMode = colorScheme === 'dark';
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { cameraImage, setCameraImage } = useCameraFlow();
  const { clear } = useLocalSearchParams<{ clear?: string }>();

  const {
    editorMode,
    setEditorMode,
    canvasImage,
    setCanvasImage,
    referenceImage,
    setReferenceImage,
    addToHistory,
  } = useEditor();

  const { initialMode } = useCanvas();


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
    currentDoodleIndex
  } = useDoodle();

  // FIXED: Undo/Redo availability
  const canUndo = canUndoDoodle || (previousImage !== null && previousImage !== currentImage);
  const canRedo = hasRedoAvailable || canRedoDoodle;

  const handleUndo = () => {
    console.log('🔙 Undo pressed - canUndoDoodle:', canUndoDoodle, 'currentIndex:', currentDoodleIndex);

    // Doodle undo (when we have doodle history)
    if (canUndoDoodle) {
      const previousPaths = undoDoodle();
      console.log('🔙 Undo doodle result:', previousPaths ? previousPaths.length : 'null');

      if (previousPaths !== null) {
        setCurrentDrawingPaths(previousPaths);
      } else {
        // At the first doodle - keep it visible
        setCurrentDrawingPaths(getCurrentPaths());
      }
    }
    // Regular image undo
    else if (previousImage && currentImage !== previousImage) {
      setHasRedoAvailable(true);
      setCurrentImage(previousImage);
      setShowComparisonSlider(false);
    }
  };

  const handleRedo = () => {
    console.log('🔜 Redo pressed - canRedoDoodle:', canRedoDoodle);

    // Doodle redo
    if (canRedoDoodle) {
      const nextPaths = redoDoodle();
      console.log('🔜 Redo doodle result:', nextPaths ? nextPaths.length : 'null');

      if (nextPaths !== null) {
        setCurrentDrawingPaths(nextPaths);
      }
    }
    // Regular image redo
    else if (canRedo && hasRedoAvailable && canvasImage) {
      setPreviousImage(currentImage);
      setCurrentImage(canvasImage);
      setHasRedoAvailable(false);
    }
  };

  const handleToolSelect = (toolId: string, color?: string) => {
    console.log('🎨 Tool selected:', toolId, 'Color:', color);

    // Deselect tool if clicking the same tool again or empty string
    if (toolId === '' || !toolId || selectedTool === toolId) {
      console.log('🎨 Deselecting tool');
      setSelectedTool(null);
      setDrawingColor(null);
      return;
    }

    setSelectedTool(toolId);

    // Load existing paths when selecting draw/erase
    if (toolId === 'draw' || toolId === 'erase') {
      const existingPaths = getCurrentPaths();
      console.log('🎨 Loading existing paths:', existingPaths.length);
      setCurrentDrawingPaths(existingPaths);
    }
  };

  // Handle color selection - FIXED: Properly enable drawing with color
  const handleColorSelect = (color: string) => {
    console.log('🎨 Color selected:', color);
    setDrawingColor(color);
    setSelectedTool('draw');

    // Load existing paths
    const existingPaths = getCurrentPaths();
    console.log('🎨 Loading existing paths for drawing:', existingPaths.length);
    setCurrentDrawingPaths(existingPaths);
  };

  // Handle doodle path changes - accumulate paths
  const handlePathsChange = (paths: PathData[]) => {
    console.log('📝 Paths changed:', paths.length);
    setCurrentDrawingPaths(paths);
    setPendingDoodle(paths);
    setCanSendButton(paths.length > 0);
  };

  // Handle drawing complete - save to history
  const handleDrawingComplete = (newPaths: PathData[]) => {
    console.log('✅ Drawing complete, total paths:', newPaths.length);

    if (newPaths.length > 0) {
      // Add to doodle history
      addDoodle(newPaths);
      setPendingDoodle(null);
      console.log('✅ Added to doodle history, new index:', currentDoodleIndex + 1);
    }
  };

  // Capture canvas with doodle as image (Composite: Background + Doodle)
  const captureDoodleImage = async (): Promise<string | null> => {
    try {
      if (!canvasRef.current) {
        console.error('❌ Canvas ref is not available');
        return null;
      }

      console.log('📸 Attempting to capture canvas...');

      // Wait a bit for the view to be fully rendered
      await new Promise(resolve => setTimeout(resolve, 200));

      // Use ViewShot's capture method with proper type check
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
      // Return current image as fallback
      console.log('⚠️ Using current image as fallback for composite');
      return currentImage;
    }
  };

  // Capture just the doodle layer (no background)
  const captureDoodleOnly = async (): Promise<string | null> => {
    try {
      if (!doodleOnlyRef.current) {
        console.error('❌ Doodle-only ref is not available');
        return null;
      }

      console.log('📸 Attempting to capture doodle-only...');

      // Wait a bit for the view to be fully rendered
      await new Promise(resolve => setTimeout(resolve, 200));

      // Use ViewShot's capture method with proper type check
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

  // Send doodle to API for processing
  const handleSendDoodle = async () => {
    if (!currentImage || currentDrawingPaths.length === 0) return;

    setLoading(true);
    setErrorMsg(null);
    Keyboard.dismiss();

    try {
      console.log('📸 Capturing all three images...');

      // 1. Capture composite image (background + doodle overlay)
      const compositeImageUri = await captureDoodleImage();
      if (!compositeImageUri) {
        throw new Error('Failed to capture composite image');
      }

      // 2. Capture doodle-only image (just doodle on white background)
      let doodleOnlyImageUri = await captureDoodleOnly();

      // If doodle-only capture failed, create a placeholder or use composite
      if (!doodleOnlyImageUri) {
        console.warn('⚠️ Doodle-only capture failed, using composite as fallback');
        doodleOnlyImageUri = compositeImageUri; // Use composite as fallback
      }

      // 3. Original image (clean background)
      const originalImg = originalImage || currentImage;

      console.log('✅ All three images captured successfully');
      console.log('  📦 Original:', originalImg.substring(0, 50));
      console.log('  📦 Composite:', compositeImageUri.substring(0, 50));
      console.log('  📦 Doodle-only:', doodleOnlyImageUri.substring(0, 50));

      setChatMessages(msgs => [...msgs, { from: "user", text: 'Processing doodle...' }]);

      // Send all three images to API
      const result = await DoodleService.processDoodle(
        originalImg,        // Clean original image
        compositeImageUri,  // Background + doodle overlay
        doodleOnlyImageUri  // Just the doodle on white background (or composite as fallback)
      );

      if (result.success && result.imageUri) {
        console.log('✅ Doodle processed successfully');

        // Save previous state
        setPreviousImage(currentImage);
        setCurrentImage(result.imageUri);
        setHasRedoAvailable(false);

        setCanvasImage(result.imageUri);
        addToHistory(result.imageUri);

        // Update original image for next doodle operations
        setOriginalImage(result.imageUri);

        // Clear doodle state but keep the drawing tool active if selected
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

  // FIXED: Save original image when loaded from gallery
  useEffect(() => {
    if (canvasImage && canvasImage !== currentImage) {
      console.log('🖼️ Canvas image changed from external source');

      // Save as original for doodle operations (FIRST TIME ONLY)
      if (!originalImage) {
        console.log('💾 Saving original image for doodle operations');
        setOriginalImage(canvasImage);
      }

      setPreviousImage(currentImage);
      setCurrentImage(canvasImage);
      setHasRedoAvailable(false);

      // Clear doodle history for new image
      clearDoodleHistory();
      setCurrentDrawingPaths([]);
      setPendingDoodle(null);
    }
  }, [canvasImage]);

  useEffect(() => {
    const hasText = promptText.trim().length > 0;
    const hasReference = referenceImageForStyle !== null;
    const hasDoodle = currentDrawingPaths.length > 0;

    setCanSendButton(((hasText || hasReference) || hasDoodle) && !loading);
  }, [promptText, loading, referenceImageForStyle, currentDrawingPaths]);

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
  }

  useEffect(() => { if (clear === '1') clearCanvasState(); }, [clear]);
  useEffect(() => { if (initialMode) (initialMode); }, [initialMode]);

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

  // FIXED: Save original image when camera image is loaded
  useEffect(() => {
    if (cameraImage) {
      console.log('📷 Camera image received');

      // Save as original FIRST
      console.log('💾 Saving camera image as original');
      setOriginalImage(cameraImage);

      setPreviousImage(currentImage);
      setCurrentImage(cameraImage);
      setHasRedoAvailable(false);
      setReferenceImage(cameraImage);
      addToHistory(cameraImage);
      setCameraImage(null);

      clearDoodleHistory();
      setCurrentDrawingPaths([]);
      setPendingDoodle(null);
    }
  }, [cameraImage]);

  // Handle Android back button
  useEffect(() => {
    const backAction = () => {
      setShowLeaveModal(true);
      return true; // Prevent default back behavior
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
      }, 100);
    }
  }, [chatMessages]);

  const handleSend = async () => {
    if (!canSendButton) return;

    // Check if we have a pending doodle to send
    if (currentDrawingPaths.length > 0) {
      await handleSendDoodle();
      return;
    }

    const userPrompt = promptText.trim();
    if (!userPrompt && !referenceImageForStyle) return;

    setLoading(true);
    setErrorMsg(null);
    Keyboard.dismiss();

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

  const handleImageEditing = async (userPrompt: string) => {
    if (!currentImage) return;

    const imageBeforeEdit = currentImage;
    let result;

    try {
      if (referenceImageForStyle) {
        setChatMessages(msgs => [...msgs, { from: "user", text: 'Applying style from reference image...' }]);
        result = await StyleTransferByTextandImageService.styleTransferByImage(currentImage, referenceImageForStyle);
        setReferenceImageForStyle(null);
      } else if (userPrompt) {
        result = await StyleTransferByTextandImageService.styleTransferByText(currentImage, userPrompt);
      }

      if (result && result.success && result.imageUri) {
        console.log('✅ Image editing successful');

        setPreviousImage(imageBeforeEdit);
        setCurrentImage(result.imageUri);
        setHasRedoAvailable(false);

        setCanvasImage(result.imageUri);
        addToHistory(result.imageUri);

        // Update original for doodle
        setOriginalImage(result.imageUri);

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

    // Save as original FIRST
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
      allowsEditing: true,
      quality: 1
    });
    if (!result.canceled) {
      setReferenceImageForStyle(result.assets[0].uri);
    }
  };

  const removeReferenceImage = () => {
    setReferenceImageForStyle(null);
  };

  const toggleComparisonSlider = () => {
    if (previousImage && currentImage && previousImage !== currentImage) {
      setShowComparisonSlider(!showComparisonSlider);
      if (!showComparisonSlider) {
        setSliderPosition(0.1);
      }
    }
  };

  const switchToManualMode = () => {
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

  const handleSaveAndLeave = () => {
    clearAllState();
    clearCameraFlow();
    clearCanvasData();
    clearAllDoodle();
    setShowLeaveModal(false);
    router.replace('/home');
  };

  const getCanvasDimensions = () => {
    const [widthStr, heightStr] = dimensions.split(' x ');
    const width = parseInt(widthStr);
    const height = parseInt(heightStr);
    const maxWidth = screenWidth * 0.9;
    const maxHeight = screenHeight * 0.5;
    const scale = Math.min(maxWidth / width, maxHeight / height, 1);
    return { width: width * scale, height: height * scale };
  };

  const canvasDimensions = getCanvasDimensions();
  const shownImage = currentImage;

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

  const canShowSlider = previousImage && currentImage && previousImage !== currentImage;

  // FIXED: Determine if drawing is enabled
  const isDrawingEnabled = (selectedTool === 'draw' || selectedTool === 'erase') && drawingColor !== null;

  return (
    <SafeAreaView style={[
      styles.container,
      isDarkMode ? styles.containerDark : styles.containerLight
    ]}>
      <StatusBar style={isDarkMode ? 'light' : 'dark'} />

      {/* Top Bar */}
      <View style={[styles.topBar, isDarkMode ? styles.topBarDark : styles.topBarLight]}>
        <TouchableOpacity style={styles.iconButton} onPress={() => setShowLeaveModal(true)}>
          <MaterialIcons name="arrow-back" size={24} color={isDarkMode ? '#ffffff' : '#000000'} />
        </TouchableOpacity>
        <View style={styles.topBarActions}>
          <TouchableOpacity style={[styles.modeButton]} onPress={switchToManualMode}>
            <MaterialIcons name="edit" size={16} color="#ffffff" />
            <Text style={styles.modeButtonText}>Manual</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.modeButton, styles.modeButtonActive]}>
            <MaterialIcons name="auto-awesome" size={16} color="#ffffff" />
            <Text style={styles.modeButtonText}>AI</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.iconButton, !canUndo && styles.iconButtonDisabled]}
            onPress={handleUndo}
            disabled={!canUndo || loading}
          >
            <MaterialIcons name="undo" size={24} color={canUndo && !loading ? (isDarkMode ? '#ffffff' : '#000000') : '#666'} />
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.iconButton, !canRedo && styles.iconButtonDisabled]}
            onPress={handleRedo}
            disabled={!canRedo || loading}
          >
            <MaterialIcons name="redo" size={24} color={canRedo && !loading ? (isDarkMode ? '#ffffff' : '#000000') : '#666'} />
          </TouchableOpacity>
          <ShareButton canvasRef={canvasRef} isDarkMode={isDarkMode} />
        </View>
      </View>

      {/* Canvas Container */}
      <View style={styles.canvasContainer}>
        {shownImage ? (
          showComparisonSlider && previousImage ? (
            <View style={[styles.comparisonContainer, { width: canvasDimensions.width, height: canvasDimensions.height }]}>
              <View style={[styles.imageWrapper, { width: canvasDimensions.width, height: canvasDimensions.height }]}>
                <Image
                  source={{ uri: currentImage }}
                  style={[styles.comparisonImage, { width: canvasDimensions.width, height: canvasDimensions.height }]}
                  resizeMode="contain"
                />
              </View>

              {/* Previous/Old image (left side) with horizontal clip */}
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

              {/* Slider handle - VERTICAL BAR */}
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

              {/* Labels with conditional visibility */}
              <View style={styles.labelContainer}>
                {/* BEFORE label - show only if slider > 30% */}
                {sliderPosition > 0.3 && (
                  <View style={[styles.label, { top: 10, left: 10 }]}>
                    <Text style={styles.labelText}>BEFORE</Text>
                  </View>
                )}

                {/* AFTER label - show only if slider < 70% */}
                {sliderPosition < 0.7 && (
                  <View style={[styles.label, { top: 10, right: 10 }]}>
                    <Text style={styles.labelText}>AFTER</Text>
                  </View>
                )}
              </View>
            </View>
          ) : (
            <ViewShot
              ref={canvasRef}
              options={{ format: 'png', quality: 1.0 }}
              style={{ position: 'relative', width: canvasDimensions.width, height: canvasDimensions.height }}
            >
              <Image
                key={shownImage}
                source={{ uri: shownImage }}
                style={[styles.referenceImage, { width: canvasDimensions.width, height: canvasDimensions.height }]}
                resizeMode="contain"
                onError={() => console.log('Image failed to load')}
                onLoad={() => console.log('Image shown on canvas')}
              />

              {/* Drawing Canvas Overlay - Show when tool selected OR paths exist */}
              {shownImage && (isDrawingEnabled || currentDrawingPaths.length > 0) && (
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
            </ViewShot>
          )
        ) : (
          <View style={[styles.canvas, { width: canvasDimensions.width, height: canvasDimensions.height }]}>
            <Text style={{ color: '#999', fontSize: 16 }}>No image loaded</Text>
          </View>
        )}

        {loading && (
          <View style={{
            ...StyleSheet.absoluteFillObject,
            backgroundColor: 'rgba(0,0,0,0.30)',
            justifyContent: 'center',
            alignItems: 'center',
            zIndex: 10,
          }}>
            <ActivityIndicator size="large" color="#1a73e8" />
            <Text style={{ color: '#ffffff', marginTop: 10 }}>Processing...</Text>
          </View>
        )}

        <View style={styles.zoomIndicator}>
          <Text style={styles.zoomText}>100%</Text>
        </View>
      </View>

      {/* Bottom Bar */}
      {!showPromptModal && (
        <View style={styles.bottomBar}>
          <View style={styles.bottomActions}>
            <TouchableOpacity
              style={[styles.bottomActionButton, showSuggestions && { backgroundColor: "#232325", borderRadius: 12 }]}
              onPress={() => setShowSuggestions(s => !s)}
              disabled={loading}
            >
              <Ionicons
                name="bulb-outline"
                size={24}
                color={showSuggestions ? "#1a73e8" : isDarkMode ? "#ffffff" : "#000000"}
              />
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.bottomActionButton,
                showComparisonSlider && { backgroundColor: "#1a73e8", borderRadius: 12 },
                !canShowSlider && { opacity: 0.3 }
              ]}
              onPress={toggleComparisonSlider}
              disabled={!canShowSlider || loading}
            >
              <MaterialIcons
                name="compare"
                size={24}
                color={showComparisonSlider ? "#ffffff" : (isDarkMode ? '#ffffff' : '#000000')}
              />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.bottomActionButton}
              disabled={loading}
            >
              <MaterialIcons name="dashboard" size={24} color={isDarkMode ? '#ffffff' : '#000000'} />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.bottomActionButton}
              onPress={() => setShowAISidebar(!showAISidebar)}
              disabled={loading}
            >
              <MaterialIcons name="tune" size={24} color={isDarkMode ? '#ffffff' : '#000000'} />
            </TouchableOpacity>
          </View>
          <View style={[styles.inputBarWrapper, loading && { opacity: 0.6 }]}>
            <TouchableOpacity style={styles.micButton} disabled={loading}>
              <MaterialIcons name="mic" size={24} color={isDarkMode ? '#ffffff' : '#666'} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.uploadButton} onPress={handlePickImage} disabled={loading}>
              <MaterialIcons name="image" size={24} color={isDarkMode ? '#ffffff' : '#666'} />
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.uploadButton,
                referenceImageForStyle && { backgroundColor: '#1a73e8', borderRadius: 12, padding: 6 }
              ]}
              onPress={handlePickReferenceImage}
              disabled={loading}
            >
              <MaterialIcons
                name="photo-library"
                size={24}
                color={referenceImageForStyle ? '#ffffff' : (isDarkMode ? '#ffffff' : '#666')}
              />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.inputBar}
              activeOpacity={1}
              onPress={() => setShowPromptModal(true)}
              disabled={loading}
            >
              <Text style={{ color: isDarkMode ? '#888' : '#888', fontSize: 15 }}>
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
                    <TouchableOpacity onPress={removeReferenceImage} style={styles.removeReferenceButton}>
                      <MaterialIcons name="close" size={16} color="#ffffff" />
                    </TouchableOpacity>
                  </View>
                )}

                <View style={styles.inputContainer}>
                  <TextInput
                    style={[styles.textInput, isDarkMode ? styles.textInputDark : styles.textInputLight]}
                    placeholder={currentDrawingPaths.length > 0 ? "Add instructions (optional)" : "Describe your edit..."}
                    placeholderTextColor="#888"
                    value={promptText}
                    onChangeText={setPromptText}
                    multiline
                    editable={!loading}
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

      {showAISidebar &&
        <AIToolsSidebar
          visible={showAISidebar}
          onClose={() => {
            setShowAISidebar(false);
          }}
          onToolSelect={handleToolSelect}
          selectedTool={selectedTool}
          onColorSelect={handleColorSelect}
        />}

      {showReplicationModal && <ReplicationModal visible={showReplicationModal} onClose={() => setShowReplicationModal(false)} onImageSelected={handleImageSelected} />}
      {showSuggestions && <SmartSuggestions visible={showSuggestions} onClose={() => setShowSuggestions(false)} />}

      {/* Leave Modal */}
      {/* Leave Modal */}
      <Modal visible={showLeaveModal} transparent animationType="fade" onRequestClose={() => setShowLeaveModal(false)}>
        <TouchableWithoutFeedback onPress={() => setShowLeaveModal(false)}>
          <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', alignItems: 'center' }}>
            <TouchableWithoutFeedback>
              <View style={{
                backgroundColor: isDarkMode ? '#1a1a1a' : '#ffffff',
                borderRadius: 16,
                padding: 24,
                width: '85%',
                maxWidth: 400,
                position: 'relative'
              }}>
                {/* Close button in top-right */}
                <TouchableOpacity
                  style={{
                    position: 'absolute',
                    top: 16,
                    right: 16,
                    padding: 4,
                    zIndex: 1,
                  }}
                  onPress={() => setShowLeaveModal(false)}
                >
                  <MaterialIcons name="close" size={24} color={isDarkMode ? '#ffffff' : '#000000'} />
                </TouchableOpacity>

                <Text style={{
                  fontSize: 18,
                  fontWeight: 'bold',
                  color: isDarkMode ? '#ffffff' : '#000000',
                  marginBottom: 12,
                  marginTop: 8
                }}>
                  Leave Editor?
                </Text>
                <Text style={{
                  fontSize: 14,
                  color: isDarkMode ? '#cccccc' : '#666666',
                  marginBottom: 24
                }}>
                  Do you want to save your work before leaving?
                </Text>
                <View style={{ flexDirection: 'row', gap: 12 }}>
                  <TouchableOpacity
                    style={{
                      flex: 1,
                      paddingVertical: 12,
                      borderRadius: 8,
                      backgroundColor: '#e84545',
                      alignItems: 'center'
                    }}
                    onPress={handleLeave}
                  >
                    <Text style={{ color: '#ffffff', fontSize: 14, fontWeight: '600' }}>Exit</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={{
                      flex: 1,
                      paddingVertical: 12,
                      borderRadius: 8,
                      backgroundColor: '#1a73e8',
                      alignItems: 'center'
                    }}
                    onPress={handleSaveAndLeave}
                  >
                    <Text style={{ color: '#ffffff', fontSize: 14, fontWeight: '600' }}>Save & Exit</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>


      {/* Hidden canvas for capturing doodle-only image */}
      {currentDrawingPaths.length > 0 && (
        <ViewShot
          ref={doodleOnlyRef}
          options={{ format: 'png', quality: 1.0 }}
          style={{
            position: 'absolute',
            left: -10000, // Off-screen 
            top: -10000,
            width: canvasDimensions.width,
            height: canvasDimensions.height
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
  iconButtonDisabled: {
    opacity: 0.3,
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
  },
  promptOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.50)',
    justifyContent: 'flex-end'
  },
  bottomBar: {
    backgroundColor: '#19191b',
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    paddingBottom: 8,
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 50
  },
  inputBarWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginHorizontal: 8,
    gap: 8,
    backgroundColor: '#232325',
    borderRadius: 24,
    marginBottom: 8,
    marginTop: 4
  },
  inputBar: {
    flex: 1,
    justifyContent: 'center',
    height: 40,
    paddingHorizontal: 8,
    borderRadius: 18,
    backgroundColor: '#232325',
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
    backgroundColor: '#1a73e8',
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
    color: '#ffffff'
  },
  chatTextAI: {
    color: '#e8e8e8'
  },
  errorText: {
    color: '#ff4444',
    textAlign: 'center',
    fontSize: 13,
    marginTop: 8,
    marginBottom: 8,
    paddingHorizontal: 16,
  },
  container: {
    flex: 1,
  },
  referenceImage: {
    width: '100%',
    height: '100%',
    borderRadius: 8,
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
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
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
    padding: 8,
    borderRadius: 8,
  },
  topBarActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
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
    backgroundColor: '#1a73e8',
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
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  zoomIndicator: {
    position: 'absolute',
    bottom: 10,
    left: 20,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  zoomText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '600',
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
  micButton: {
    padding: 4,
  },
  uploadButton: {
    padding: 4,
  },
  textInput: {
    flex: 1,
    fontSize: 15,
    maxHeight: 80,
    paddingVertical: 8,
    paddingHorizontal: 4,
    color: '#ffffff',
  },
  textInputLight: {
    color: '#000000',
  },
  textInputDark: {
    color: '#ffffff',
  },
  sendButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#666',
    justifyContent: 'center',
    alignItems: 'center',
  },
  sendButtonActive: {
    backgroundColor: '#1a73e8',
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
  referenceImageLabel: {
    color: '#1a73e8',
    fontSize: 12,
    flex: 1,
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
    backgroundColor: '#1a73e8',
  },
  sliderCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#1a73e8',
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
});