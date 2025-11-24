import React, { useState, useEffect, useRef } from 'react';
import { View, StyleSheet, TextInput, TouchableOpacity, Dimensions, useColorScheme, Image, Text, Keyboard, Platform, Animated } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as ImagePicker from 'expo-image-picker';
import ReplicationModal from './ReplicationModal';
import ManualModeToolbar from './ManualToolsBar';
import AIToolsSidebar from './AIToolsSidebar';
import { useEditor } from '../../contexts/EditorContext';
import { useCanvas } from '../../contexts/CanvasContext';
import SmartSuggestions from './SmartSuggestions';
import { useCameraFlow } from '../../contexts/CameraFlowContext';

interface CanvasEditorProps {
  canvasSize: string;
  dimensions: string;
}

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

export default function CanvasEditor({ canvasSize, dimensions }: CanvasEditorProps) {
  const [promptText, setPromptText] = useState('');
  const [showReplicationModal, setShowReplicationModal] = useState(false);
  const [showAISidebar, setShowAISidebar] = useState(false);
  const colorScheme = useColorScheme();
  const isDarkMode = colorScheme === 'dark';
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [showSuggestions, setShowSuggestions] = useState(false);
  const keyboardHeight = useRef(new Animated.Value(0)).current;
  const { cameraImage, setCameraImage } = useCameraFlow();

  const {
    editorMode,
    setEditorMode,
    canvasImage,
    setCanvasImage,
    referenceImage,
    setReferenceImage,
    addToHistory,
    undo,
    canUndo
  } = useEditor();

  const { initialMode } = useCanvas();
  useEffect(() => {
    if (initialMode) {
      setEditorMode(initialMode);
    }
  }, [initialMode]);

  // Smooth keyboard animation
  useEffect(() => {
    const keyboardWillShowListener = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow',
      (e) => {
        Animated.timing(keyboardHeight, {
          toValue: e.endCoordinates.height,
          duration: Platform.OS === 'ios' ? 250 : 150,
          useNativeDriver: false,
        }).start();
      }
    );

    const keyboardWillHideListener = Keyboard.addListener(
      Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide',
      () => {
        Animated.timing(keyboardHeight, {
          toValue: 0,
          duration: Platform.OS === 'ios' ? 250 : 150,
          useNativeDriver: false,
        }).start();
      }
    );

    return () => {
      keyboardWillShowListener.remove();
      keyboardWillHideListener.remove();
    };
  }, []);

  useEffect(() => {
    if (cameraImage) {
      setCanvasImage(cameraImage);
      setReferenceImage(cameraImage);
      addToHistory(cameraImage);
      setCameraImage(null); // Clean up
    }
  }, [cameraImage]);

  useEffect(() => {
    if (cameraImage) {
      setCanvasImage(cameraImage);
      setReferenceImage(cameraImage);
      addToHistory(cameraImage);
      setCameraImage(null); // Clean up, avoid double usage!
    }
  }, [cameraImage]);

  const getCanvasDimensions = () => {
    const [widthStr, heightStr] = dimensions.split(' x ');
    const width = parseInt(widthStr);
    const height = parseInt(heightStr);

    const maxWidth = screenWidth * 0.9;
    const maxHeight = screenHeight * 0.5;

    const scale = Math.min(maxWidth / width, maxHeight / height, 1);

    return {
      width: width * scale,
      height: height * scale,
    };
  };

  const canvasDimensions = getCanvasDimensions();

  const handleSend = () => {
    if (promptText.trim()) {
      console.log('Sending prompt:', promptText);
      setPromptText('');
      Keyboard.dismiss();
    }
  };

  const handleImageSelected = (imageUri: string) => {
    setReferenceImage(imageUri);
    setCanvasImage(imageUri);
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
      quality: 1,
    });

    if (!result.canceled) {
      handleImageSelected(result.assets[0].uri);
    }
  };

  const switchToManualMode = () => {
    setEditorMode('manual');
    setShowAISidebar(false);
  };

  const switchToAIMode = () => {
    setEditorMode('ai');
  };

  return (
    <SafeAreaView style={[styles.container, isDarkMode ? styles.containerDark : styles.containerLight]} edges={['top']}>
      <StatusBar style={isDarkMode ? 'light' : 'dark'} />

      {/* Top Navigation Bar */}
      <View style={[styles.topBar, isDarkMode ? styles.topBarDark : styles.topBarLight]}>
        <TouchableOpacity style={styles.iconButton} onPress={() => router.back()}>
          <MaterialIcons name="arrow-back" size={24} color={isDarkMode ? '#ffffff' : '#000000'} />
        </TouchableOpacity>

        <View style={styles.topBarActions}>
          <TouchableOpacity
            style={[styles.modeButton, editorMode === 'manual' && styles.modeButtonActive]}
            onPress={switchToManualMode}
          >
            <MaterialIcons name="edit" size={16} color="#ffffff" />
            <Text style={styles.modeButtonText}>Manual</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.modeButton, editorMode === 'ai' && styles.modeButtonActive]}
            onPress={switchToAIMode}
          >
            <MaterialIcons name="auto-awesome" size={16} color="#ffffff" />
            <Text style={styles.modeButtonText}>AI</Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.iconButton} onPress={undo} disabled={!canUndo}>
            <MaterialIcons name="undo" size={20} color={canUndo ? (isDarkMode ? '#ffffff' : '#000000') : '#666'} />
          </TouchableOpacity>

          <TouchableOpacity style={styles.iconButton}>
            <MaterialIcons name="redo" size={20} color={isDarkMode ? '#ffffff' : '#000000'} />
          </TouchableOpacity>

          <TouchableOpacity style={styles.iconButton}>
            <MaterialIcons name="download" size={20} color={isDarkMode ? '#ffffff' : '#000000'} />
          </TouchableOpacity>

          <TouchableOpacity style={styles.iconButton}>
            <MaterialIcons name="share" size={20} color={isDarkMode ? '#ffffff' : '#000000'} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Canvas Area */}
      <View style={styles.canvasContainer}>
        {(canvasImage || referenceImage)
          ? (
            <Image
              source={{ uri: canvasImage || referenceImage || '' }}
              style={[
                styles.referenceImage,
                { width: canvasDimensions.width, height: canvasDimensions.height }
              ]}
              resizeMode="contain" // prevents cropping and ensures full image is visible
            />
          )
          : (
            <View
              style={[
                styles.canvas,
                { width: canvasDimensions.width, height: canvasDimensions.height }
              ]}
            />
          )
        }
        {/* Zoom Indicator */}
        <View style={styles.zoomIndicator}>
          <Text style={styles.zoomText}>100%</Text>
        </View>
      </View>

      {/* Bottom Section - AI Mode with Smooth Animation */}
      {editorMode === 'ai' && (
        <Animated.View
          style={[
            styles.bottomSection,
            isDarkMode ? styles.bottomSectionDark : styles.bottomSectionLight,
            {
              paddingBottom: Math.max(insets.bottom, 8),
              transform: [{ translateY: Animated.multiply(keyboardHeight, -1) }]
            }
          ]}
        >
          {/* Bottom Actions Row - 4 buttons including Tools */}
          <View style={styles.bottomActions}>
            <TouchableOpacity
              style={[
                styles.bottomActionButton,
                showSuggestions && { backgroundColor: "#232325" }
              ]}
              onPress={() => setShowSuggestions(s => !s)}
            >
              <Ionicons
                name="bulb-outline"
                size={24}
                color={showSuggestions ? "#1a73e8" : isDarkMode ? "#ffffff" : "#000000"}
              />
            </TouchableOpacity>
            <TouchableOpacity style={styles.bottomActionButton} onPress={() => setShowReplicationModal(true)}>
              <MaterialCommunityIcons name="swap-vertical-variant" size={24} color={isDarkMode ? '#ffffff' : '#000000'} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.bottomActionButton}>
              <MaterialIcons name="dashboard" size={24} color={isDarkMode ? '#ffffff' : '#000000'} />
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.bottomActionButton}
              onPress={() => setShowAISidebar(!showAISidebar)}
            >
              <MaterialIcons name="tune" size={24} color={isDarkMode ? '#ffffff' : '#000000'} />
            </TouchableOpacity>
          </View>


          {/* Input Container */}
          <View style={[styles.inputContainer, isDarkMode ? styles.inputContainerDark : styles.inputContainerLight]}>
            <TouchableOpacity style={styles.micButton}>
              <MaterialIcons name="mic" size={24} color={isDarkMode ? '#ffffff' : '#666'} />
            </TouchableOpacity>

            <TouchableOpacity style={styles.uploadButton} onPress={handlePickImage}>
              <MaterialIcons name="image" size={24} color={isDarkMode ? '#ffffff' : '#666'} />
            </TouchableOpacity>

            <TextInput
              style={[styles.textInput, isDarkMode ? styles.textInputDark : styles.textInputLight]}
              placeholder="Ask Photoshop"
              placeholderTextColor={isDarkMode ? '#666' : '#999'}
              value={promptText}
              onChangeText={setPromptText}
              multiline
              maxLength={500}
            />

            <TouchableOpacity
              style={[styles.sendButton, promptText.trim() ? styles.sendButtonActive : null]}
              onPress={handleSend}
              disabled={!promptText.trim()}
            >
              <MaterialIcons name="send" size={20} color="#ffffff" />
            </TouchableOpacity>
          </View>
        </Animated.View>
      )}

      {/* Bottom Section - Manual Mode */}
      {editorMode === 'manual' && <ManualModeToolbar />}

      {/* AI Tools Sidebar */}
      {editorMode === 'ai' && (
        <AIToolsSidebar
          visible={showAISidebar}
          onClose={() => setShowAISidebar(false)}
        />
      )}
      {editorMode === 'ai' && (
        <>
          <TouchableOpacity
            style={{
              position: 'absolute',
              bottom: 110, // adjust as needed
              right: 20,
              backgroundColor: '#1a73e8',
              borderRadius: 22,
              paddingHorizontal: 18,
              paddingVertical: 8,
              zIndex: 100,
            }}
            onPress={() => setShowSuggestions(true)}
          >
            <Text style={{ color: '#fff', fontWeight: '700' }}>Show Suggestions</Text>
          </TouchableOpacity>
          <SmartSuggestions
            visible={showSuggestions}
            onClose={() => setShowSuggestions(false)}
          />
        </>
      )}

      <ReplicationModal
        visible={showReplicationModal}
        onClose={() => setShowReplicationModal(false)}
        onImageSelected={handleImageSelected}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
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
  bottomSection: {
    paddingTop: 12,
  },
  bottomSectionLight: {
    backgroundColor: '#ffffff',
  },
  bottomSectionDark: {
    backgroundColor: '#1a1a1a',
  },
  bottomActions: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 24,
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  bottomActionButton: {
    padding: 8,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 12,
    borderRadius: 24,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 8,
  },
  inputContainerLight: {
    backgroundColor: '#f0f0f0',
  },
  inputContainerDark: {
    backgroundColor: '#2a2a2a',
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
    maxHeight: 100,
    paddingVertical: 8,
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
});
