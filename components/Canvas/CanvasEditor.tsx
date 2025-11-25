import React, { useState, useEffect, useRef } from 'react';
import {
  View, TextInput, TouchableOpacity, Dimensions, useColorScheme, Image,
  Text, Keyboard, Platform, Animated, Modal, BackHandler, ActivityIndicator, ScrollView, TouchableWithoutFeedback, StyleSheet, PanResponder
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from 'expo-status-bar';
import { useRouter, useLocalSearchParams } from 'expo-router';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system';
import axios from 'axios';
import ReplicationModal from './ReplicationModal';
import AIToolsSidebar from './AIToolsSidebar';
import SmartSuggestions from './SmartSuggestions';
import { useEditor } from '../../contexts/EditorContext';
import { useCanvas } from '../../contexts/CanvasContext';
import { useCameraFlow } from '../../contexts/CameraFlowContext';
import { readAsStringAsync } from 'expo-file-system/legacy';


const API_BASE = 'http://10.145.35.211:8001';
const STYLE_TRANSFER_ENDPOINT = '/api/style-transfer-by-text';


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
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [canSendButton, setCanSendButton] = useState(false);
  const [showComparisonSlider, setShowComparisonSlider] = useState(false);

  // Image history: previousImage, currentImage
  const [previousImage, setPreviousImage] = useState<string | null>(null);
  const [currentImage, setCurrentImage] = useState<string | null>(null);
  const [hasRedoAvailable, setHasRedoAvailable] = useState(false);

  // Reference image for style transfer (can be set multiple times)
  const [referenceImageForStyle, setReferenceImageForStyle] = useState<string | null>(null);

  // Comparison slider position (0 to 1, where 0.5 is middle)
  const [sliderPosition, setSliderPosition] = useState(0.1);

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const chatAppearAnim = useRef(new Animated.Value(0)).current;
  const chatScrollRef = useRef<ScrollView | null>(null);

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

  const toBase64 = async (uri: string): Promise<string> => {
    try {
      if (uri.startsWith('data:')) {
        const parts = uri.split(',');
        if (parts.length > 1) {
          return parts[1];
        }
      }

      const base64String = await readAsStringAsync(uri, {
        encoding: 'base64'
      });
      return base64String;
    } catch (error) {
      console.error('Error reading file:', error);
      throw new Error('Failed to read image file');
    }
  };

  const canUndo = previousImage !== null && previousImage !== currentImage;
  const canRedo = hasRedoAvailable;

  const handleUndo = () => {
    if (canUndo && previousImage) {
      setHasRedoAvailable(true);
      setCurrentImage(previousImage);
      setShowComparisonSlider(false); // Disable slider when images are the same
    }
  };

  const handleRedo = () => {
    if (canRedo && currentImage) {
      setPreviousImage(currentImage);
      setHasRedoAvailable(false);
    }
  };

  useEffect(() => {
    if (canvasImage && canvasImage !== currentImage) {
      // Only update if it's a different image (from external source)
      console.log('Canvas image changed from external source');
      setPreviousImage(currentImage);
      setCurrentImage(canvasImage);
      setHasRedoAvailable(false);
    }
  }, [canvasImage]);

  useEffect(() => {
    const hasText = promptText.trim().length > 0;
    const hasReference = referenceImageForStyle !== null;
    setCanSendButton((hasText || hasReference) && !loading);
  }, [promptText, loading, referenceImageForStyle]);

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
      console.log('Camera image received');
      setPreviousImage(currentImage);
      setCurrentImage(cameraImage);
      setHasRedoAvailable(false);
      setReferenceImage(cameraImage);
      addToHistory(cameraImage);
      setCameraImage(null);
    }
  }, [cameraImage]);

  useEffect(() => {
    const onBackPress = () => { setShowLeaveModal(true); return true; };
    const sub = BackHandler.addEventListener('hardwareBackPress', onBackPress);
    return () => sub.remove();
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

    const userPrompt = promptText.trim();
    if (!userPrompt && !referenceImageForStyle) return;

    if (!currentImage) {
      setChatMessages(msgs => [
        ...msgs,
        { from: 'ai', text: 'Please upload or capture an image first to apply edits.' }
      ]);
      return;
    }

    // CRITICAL FIX: Store current image as previous BEFORE API call
    const imageBeforeEdit = currentImage;

    setLoading(true);
    setErrorMsg(null);

    setPromptText('');

    if (userPrompt) {
      setChatMessages(msgs => [...msgs, { from: "user", text: userPrompt }]);
    }

    try {
      const imgBase64 = await toBase64(currentImage);

      let response;

      if (referenceImageForStyle) {
        // Style transfer by image
        const refBase64 = await toBase64(referenceImageForStyle);
        setChatMessages(msgs => [...msgs, { from: "user", text: 'Applying style from reference image...' }]);

        response = await axios.post(API_BASE + '/api/style-transfer-by-image', {
          source_image: imgBase64,
          target_image: refBase64
        });

        // Clear reference after use, so it can be used again
        setReferenceImageForStyle(null);
      } else {
        // Style transfer by text
        response = await axios.post(API_BASE + STYLE_TRANSFER_ENDPOINT, {
          source_image: imgBase64,
          prompt: userPrompt
        });
      }

      let resultBase64 = response.data?.result_image || response.data?.result || response.data;

      if (resultBase64 && typeof resultBase64 === "string") {
        if (resultBase64.startsWith('data:')) {
          resultBase64 = resultBase64.split(',')[1];
        }

        const imageUri = `data:image/png;base64,${resultBase64}`;

        console.log('✅ Setting previous image:', imageBeforeEdit ? 'YES' : 'NO');
        console.log('✅ Setting current image to new result');

        // Store the image before edit as previous for undo
        setPreviousImage(imageBeforeEdit);
        setCurrentImage(imageUri);
        setHasRedoAvailable(false);

        setCanvasImage(imageUri);
        addToHistory(imageUri);

        setChatMessages(msgs =>
          [...msgs, { from: 'ai', text: 'Image generated successfully!' }]
        );

        setShowPromptModal(false);
        Keyboard.dismiss();
      } else {
        let errMessage = "Could not process image.";
        if (response.data && response.data.detail && response.data.detail[0]?.msg)
          errMessage = response.data.detail[0].msg;
        setErrorMsg(errMessage);
        setChatMessages(msgs => [...msgs, { from: "ai", text: errMessage }]);
      }
    } catch (err: any) {
      let errMessage = "Image editing failed. Please try again.";
      console.error('Error during style transfer:', err);
      if (err.response?.data && err.response.data.detail && err.response.data.detail[0]?.msg)
        errMessage = err.response.data.detail[0].msg;
      setErrorMsg(errMessage);
      setChatMessages(msgs => [...msgs, { from: "ai", text: errMessage }]);
    }
    setLoading(false);
  };

  const handleImageSelected = async (imageUri: string) => {
    setReferenceImage(imageUri);
    setPreviousImage(currentImage); // Store current as previous
    setCurrentImage(imageUri);
    setHasRedoAvailable(false);
    addToHistory(imageUri);
  };

  const handlePickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      alert('Sorry, we need camera roll permissions to upload images!');
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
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
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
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
    if (canUndo && previousImage && currentImage && previousImage !== currentImage) {
      setShowComparisonSlider(!showComparisonSlider);
      if (!showComparisonSlider) {
        setSliderPosition(0.1);
      }
    }
  };

  const switchToManualMode = () => { router.replace({ pathname: '/manual-editor', params: {} }); };
  const handleLeave = () => { clearCanvasState(); setShowLeaveModal(false); router.replace('/home'); };
  const handleSaveAndLeave = () => { clearCanvasState(); setShowLeaveModal(false); router.replace('/home'); };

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

  // Pan responder for the slider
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


  const canShowSlider = canUndo && previousImage && currentImage && previousImage !== currentImage;

  // Debug log
  useEffect(() => {
    console.log('🔍 Debug - Previous Image:', previousImage ? 'EXISTS' : 'NULL');
    console.log('🔍 Debug - Current Image:', currentImage ? 'EXISTS' : 'NULL');
    console.log('🔍 Debug - Can Undo:', canUndo);
    console.log('🔍 Debug - Can Show Slider:', canShowSlider);
  }, [previousImage, currentImage, canUndo, canShowSlider]);

  return (
    <SafeAreaView style={[
      styles.container,
      isDarkMode ? styles.containerDark : styles.containerLight
    ]}>
      <StatusBar style={isDarkMode ? 'light' : 'dark'} />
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
          <TouchableOpacity style={styles.iconButton} onPress={handleUndo} disabled={!canUndo}>
            <MaterialIcons name="undo" size={20} color={canUndo ? (isDarkMode ? '#ffffff' : '#000000') : '#666'} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.iconButton} onPress={handleRedo} disabled={!canRedo}>
            <MaterialIcons name="redo" size={20} color={canRedo ? (isDarkMode ? '#ffffff' : '#000000') : '#666'} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.iconButton}><MaterialIcons name="download" size={20} color={isDarkMode ? '#ffffff' : '#000000'} /></TouchableOpacity>
          <TouchableOpacity style={styles.iconButton}><MaterialIcons name="share" size={20} color={isDarkMode ? '#ffffff' : '#000000'} /></TouchableOpacity>
        </View>
      </View>

      <View style={styles.canvasContainer}>
        {shownImage ? (
          showComparisonSlider && previousImage ? (
            // Comparison view - HORIZONTAL (Previous LEFT, Current RIGHT)
            <View style={[styles.comparisonContainer, { width: canvasDimensions.width, height: canvasDimensions.height }]}>
              {/* Current/New image (right side - full background) */}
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
            <Image
              key={shownImage}
              source={{ uri: shownImage }}
              style={[styles.referenceImage, { width: canvasDimensions.width, height: canvasDimensions.height }]}
              resizeMode="contain"
              onError={() => console.log('Image failed to load')}
              onLoad={() => console.log('Image shown on canvas')}
            />
          )
        ) : (
          <View style={[styles.canvas, { width: canvasDimensions.width, height: canvasDimensions.height }]} />
        )}


        {loading && (
          <View style={{
            ...StyleSheet.absoluteFillObject,
            backgroundColor: 'rgba(0,0,0,0.30)',
            justifyContent: 'center', alignItems: 'center', zIndex: 10,
          }}>
            <ActivityIndicator size="large" color="#1a73e8" />
          </View>
        )}

        <View style={styles.zoomIndicator}>
          <Text style={styles.zoomText}>100%</Text>
        </View>
      </View>

      {!showPromptModal && (
        <View style={styles.bottomBar}>
          <View style={styles.bottomActions}>
            <TouchableOpacity
              style={[styles.bottomActionButton, showSuggestions && { backgroundColor: "#232325" }]}
              onPress={() => setShowSuggestions(s => !s)}
              disabled={loading} // Disable when loading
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
              disabled={!canShowSlider || loading} // Disable when loading
            >
              <MaterialIcons
                name="compare"
                size={24}
                color={showComparisonSlider ? "#ffffff" : (isDarkMode ? '#ffffff' : '#000000')}
              />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.bottomActionButton}
              disabled={loading} // Disable when loading
            >
              <MaterialIcons name="dashboard" size={24} color={isDarkMode ? '#ffffff' : '#000000'} />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.bottomActionButton}
              onPress={() => setShowAISidebar(!showAISidebar)}
              disabled={loading} // Disable when loading
            >
              <MaterialIcons name="tune" size={24} color={isDarkMode ? '#ffffff' : '#000000'} />
            </TouchableOpacity>
          </View>
          <View style={[styles.inputBarWrapper, loading && { opacity: 0.6 }]}>
            <TouchableOpacity
              style={styles.micButton}
              disabled={loading} // Disable when loading
            >
              <MaterialIcons name="mic" size={24} color={isDarkMode ? '#ffffff' : '#666'} />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.uploadButton}
              onPress={handlePickImage}
              disabled={loading} // Disable when loading
            >
              <MaterialIcons name="image" size={24} color={isDarkMode ? '#ffffff' : '#666'} />
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.uploadButton,
                referenceImageForStyle && { backgroundColor: '#1a73e8', borderRadius: 12, padding: 6 }
              ]}
              onPress={handlePickReferenceImage}
              disabled={loading} // Disable when loading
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
              disabled={loading} // Disable when loading
            >
              <Text style={{ color: isDarkMode ? '#888' : '#888', fontSize: 15 }}>
                {loading ? 'Processing...' : (promptText.length > 0 ? promptText : (referenceImageForStyle ? 'Reference selected' : 'Ask Photoshop'))}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.sendButton,
                (canSendButton || referenceImageForStyle) ? styles.sendButtonActive : null
              ]}
              onPress={() => setShowPromptModal(true)}
              disabled={!(canSendButton || referenceImageForStyle) || loading} // Disable when loading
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
              <View style={[
                styles.promptPanel,
                {
                  paddingBottom: Math.max(insets.bottom, 12),
                }
              ]}>
                {chatMessages.length > 0 && (
                  <Animated.View
                    style={{
                      maxHeight: screenHeight * 0.4,
                      opacity: chatAppearAnim,
                      transform: [{ translateY: chatAppearAnim.interpolate({ inputRange: [0, 1], outputRange: [60, 0] }) }]
                    }}>
                    <ScrollView
                      ref={chatScrollRef}
                      style={styles.chatScroll}
                      contentContainerStyle={styles.chatScrollContent}
                      onContentSizeChange={() => chatScrollRef.current?.scrollToEnd({ animated: true })}
                      keyboardShouldPersistTaps="handled"
                      showsVerticalScrollIndicator={false}
                    >
                      {chatMessages.map((msg, idx) => (
                        <View key={idx} style={[styles.chatBubble, msg.from === 'user' ? styles.chatBubbleUser : styles.chatBubbleAI]}>
                          <Text style={[styles.chatText, msg.from === 'user' ? styles.chatTextUser : styles.chatTextAI]}>{msg.text}</Text>
                        </View>
                      ))}
                    </ScrollView>
                  </Animated.View>
                )}

                {referenceImageForStyle && (
                  <View style={styles.referenceImagePreview}>
                    <Image
                      source={{ uri: referenceImageForStyle }}
                      style={styles.referenceImageThumbnail}
                    />
                    <Text style={styles.referenceImageLabel}>
                      Reference image selected. Tap send to apply style transfer.
                    </Text>
                    <TouchableOpacity
                      style={styles.removeReferenceButton}
                      onPress={removeReferenceImage}
                    >
                      <MaterialIcons name="close" size={20} color="#ffffff" />
                    </TouchableOpacity>
                  </View>
                )}

                <View style={[styles.inputContainer, loading && { opacity: 0.6 }]}>
                  <TouchableOpacity
                    style={styles.micButton}
                    disabled={loading} // Disable when loading
                  >
                    <MaterialIcons name="mic" size={24} color={isDarkMode ? '#ffffff' : '#666'} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.uploadButton}
                    onPress={handlePickImage}
                    disabled={loading} // Disable when loading
                  >
                    <MaterialIcons name="image" size={24} color={isDarkMode ? '#ffffff' : '#666'} />
                  </TouchableOpacity>
                  <TextInput
                    style={[
                      styles.textInput,
                      isDarkMode ? styles.textInputDark : styles.textInputLight,
                      referenceImageForStyle && { color: '#666' },
                      loading && { color: '#999' } // Dim text when loading
                    ]}
                    placeholder={loading ? "Processing..." : (referenceImageForStyle ? "Text input disabled" : "Ask Photoshop")}
                    placeholderTextColor={isDarkMode ? '#666' : '#999'}
                    value={promptText}
                    onChangeText={setPromptText}
                    multiline
                    maxLength={500}
                    onSubmitEditing={() => {
                      if (canSendButton && !referenceImageForStyle && !loading) handleSend();
                    }}
                    blurOnSubmit={false}
                    returnKeyType="send"
                    autoFocus={!referenceImageForStyle && !loading}
                    editable={!referenceImageForStyle && !loading} // Disable when loading
                  />
                  <TouchableOpacity
                    style={[
                      styles.sendButton,
                      (canSendButton || referenceImageForStyle) && !loading ? styles.sendButtonActive : null
                    ]}
                    onPress={handleSend}
                    disabled={!(canSendButton || referenceImageForStyle) || loading} // Disable when loading
                  >
                    {loading ? (
                      <ActivityIndicator size="small" color="#ffffff" />
                    ) : (
                      <MaterialIcons name="send" size={20} color="#ffffff" />
                    )}
                  </TouchableOpacity>
                </View>


                {!!errorMsg && (
                  <Text style={styles.errorText}>
                    {errorMsg}
                  </Text>
                )}
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

      {showAISidebar && <AIToolsSidebar visible={showAISidebar} onClose={() => setShowAISidebar(false)} />}
      {showReplicationModal && <ReplicationModal visible={showReplicationModal} onClose={() => setShowReplicationModal(false)} onImageSelected={handleImageSelected} />}
      {showSuggestions && (
        <SmartSuggestions
          visible={showSuggestions}
          onClose={() => setShowSuggestions(false)}
        />
      )}

      <Modal visible={showLeaveModal} animationType="fade" transparent onRequestClose={() => setShowLeaveModal(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center' }}>
          <View style={{
            width: 300, backgroundColor: isDarkMode ? '#232325' : '#fff',
            borderRadius: 20, padding: 30, alignItems: 'center'
          }}>
            <Text style={{
              fontSize: 18, fontWeight: 'bold', color: isDarkMode ? '#fff' : '#222',
              marginBottom: 20, textAlign: 'center'
            }}>
              Are you sure you want to leave?{'\n'}Current work will be discarded.
            </Text>
            <View style={{ flexDirection: 'row', justifyContent: 'space-around', width: '100%' }}>
              <TouchableOpacity
                onPress={handleLeave}
                style={{ flex: 1, marginHorizontal: 4, backgroundColor: '#e84545', paddingVertical: 10, borderRadius: 14, alignItems: 'center' }}>
                <Text style={{ color: '#fff', fontWeight: 'bold' }}>Exit</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleSaveAndLeave}
                style={{ flex: 1, marginHorizontal: 4, backgroundColor: '#1a73e8', paddingVertical: 10, borderRadius: 14, alignItems: 'center' }}>
                <Text style={{ color: '#fff', fontWeight: 'bold' }}>Save & Exit</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

// [Styles remain the same - use the previous styles object]
const styles = StyleSheet.create({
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
    width: 44,  // Changed from height
    flexDirection: 'column',  // Changed from 'row'
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
    top: 0,  // Add this
  },
  sliderLine: {
    position: 'absolute',
    top: 0,  // Changed from left
    bottom: 0,  // Changed from right
    width: 3,  // Changed from height: 2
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
