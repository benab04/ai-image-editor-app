import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView, useColorScheme,
  Modal, Dimensions, Image
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import Slider from '@react-native-community/slider';
import { useEditor } from '../../contexts/EditorContext';
import { useCanvas } from '../../contexts/CanvasContext';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

const tools = [
  { id: 'move', name: 'Move', icon: 'open-with' },
  { id: 'select', name: 'Select', icon: 'check-box-outline-blank' },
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

export default function ManualEditorScreen() {
  const colorScheme = useColorScheme();
  const isDarkMode = colorScheme === 'dark';
  const router = useRouter();
  const { canvasImage, referenceImage, undo, canUndo } = useEditor();
  const { dimensions } = useCanvas();

  const [selectedTool, setSelectedTool] = useState<string>('brush');
  const [showToolOptions, setShowToolOptions] = useState(false);
  const [toolSize, setToolSize] = useState(25);
  const [toolOpacity, setToolOpacity] = useState(100);
  const [showLeaveModal, setShowLeaveModal] = useState(false);

  const hasImage = !!(canvasImage || referenceImage);
  const imageUri = canvasImage || referenceImage || '';

  const getCanvasDimensions = () => {
    if (!dimensions) return { width: screenWidth * 0.7, height: screenHeight * 0.3 };
    const [widthStr, heightStr] = dimensions.split(' x ');
    const width = parseInt(widthStr);
    const height = parseInt(heightStr);
    const maxWidth = screenWidth * 0.9;
    const maxHeight = screenHeight * 0.5;
    const scale = Math.min(maxWidth / width, maxHeight / height, 1);
    return { width: width * scale, height: height * scale };
  };
  const canvasDimensions = getCanvasDimensions();

  // Switch to AI Editor
  const switchToAI = () => {
    router.replace('/canvas-editor');
  };

  // Exit/Save actions (do NOT clear image/state)
  const handleLeave = () => {
    setShowLeaveModal(false);
    router.replace('/home');
  };

  const handleSaveAndLeave = () => {
    setShowLeaveModal(false);
    router.replace('/home');
  };

  const handleToolSelect = (toolId: string) => {
    setSelectedTool(toolId);
    if (toolId === 'brush' || toolId === 'eraser' || toolId === 'blur') {
      setShowToolOptions(true);
    } else {
      setShowToolOptions(false);
    }
  };

  return (
    <SafeAreaView style={[styles.container, isDarkMode ? styles.containerDark : styles.containerLight]} edges={['top']}>
      <StatusBar style={isDarkMode ? 'light' : 'dark'} />
      {/* Top Navigation Bar */}
      <View style={[styles.topBar, isDarkMode ? styles.topBarDark : styles.topBarLight]}>
        <TouchableOpacity style={styles.iconButton} onPress={() => setShowLeaveModal(true)}>
          <MaterialIcons name="arrow-back" size={24} color={isDarkMode ? '#ffffff' : '#000000'} />
        </TouchableOpacity>
        <View style={styles.topBarActions}>
          <TouchableOpacity style={[styles.modeButton, styles.modeButtonActive]}>
            <MaterialIcons name="edit" size={16} color="#ffffff" />
            <Text style={styles.modeButtonText}>Manual</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.modeButton} onPress={switchToAI}>
            <MaterialIcons name="auto-awesome" size={16} color="#ffffff" />
            <Text style={styles.modeButtonText}>AI</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.iconButton} onPress={undo} disabled={!canUndo}>
            <MaterialIcons name="undo" size={20} color={canUndo ? (isDarkMode ? '#ffffff' : '#000000') : '#666'} />
          </TouchableOpacity>
        </View>
      </View>
      
      {/* Canvas Area */}
      <View style={styles.canvasContainer}>
        {hasImage ? (
          <Image
            source={{ uri: imageUri }}
            style={[
              styles.referenceImage,
              { width: canvasDimensions.width, height: canvasDimensions.height }
            ]}
            resizeMode="contain"
          />
        ) : (
          <View
            style={[
              styles.canvas,
              { width: canvasDimensions.width, height: canvasDimensions.height }
            ]}
          />
        )}
      </View>

      {/* Tool options panel */}
      {showToolOptions && (
        <View style={[styles.toolOptions, isDarkMode ? styles.toolOptionsDark : styles.toolOptionsLight]}>
          <View style={styles.toolOptionsHeader}>
            <Text style={[styles.toolOptionsTitle, isDarkMode ? styles.textDark : styles.textLight]}>
              Tool Options
            </Text>
            <TouchableOpacity onPress={() => setShowToolOptions(false)}>
              <MaterialIcons name="close" size={20} color={isDarkMode ? '#ffffff' : '#000000'} />
            </TouchableOpacity>
          </View>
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

      {/* Tool scroll bar */}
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
            <View style={[
              styles.toolIconContainer,
              selectedTool === tool.id && styles.toolIconContainerActive,
            ]}>
              <MaterialIcons
                name={tool.icon as any}
                size={24}
                color={selectedTool === tool.id ? '#ffffff' : (isDarkMode ? '#ffffff' : '#000000')}
              />
            </View>
            <Text style={[
              styles.toolText,
              isDarkMode ? styles.textDark : styles.textLight,
            ]}>
              {tool.name}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Bottom tools row */}
      <View style={[
        styles.bottomToolsRow,
        isDarkMode ? styles.bottomToolsRowDark : styles.bottomToolsRowLight,
        { paddingBottom: 12 }
      ]}>
        {bottomTools.map((tool) => (
          <TouchableOpacity
            key={tool.id}
            style={styles.bottomTool}
            onPress={() => { }}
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

      {/* Leave Modal */}
      <Modal
        visible={showLeaveModal}
        animationType="fade"
        transparent
        onRequestClose={() => setShowLeaveModal(false)}
      >
        <View style={{
          flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center'
        }}>
          <View style={{
            width: 300, backgroundColor: isDarkMode ? '#232325' : '#fff',
            borderRadius: 20, padding: 30, alignItems: 'center'
          }}>
            <Text style={{
              fontSize: 18, fontWeight: 'bold',
              color: isDarkMode ? '#fff' : '#222',
              marginBottom: 20,
              textAlign: 'center'
            }}>
              Are you sure you want to leave?{'\n'}Current work will be discarded.
            </Text>
            <View style={{ flexDirection: 'row', justifyContent: 'space-around', width: '100%' }}>
              <TouchableOpacity
                onPress={handleLeave}
                style={{
                  flex: 1, marginHorizontal: 4, backgroundColor: '#e84545',
                  paddingVertical: 10, borderRadius: 14, alignItems: 'center'
                }}>
                <Text style={{ color: '#fff', fontWeight: 'bold' }}>Exit</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleSaveAndLeave}
                style={{
                  flex: 1, marginHorizontal: 4, backgroundColor: '#31a8ff',
                  paddingVertical: 10, borderRadius: 14, alignItems: 'center'
                }}>
                <Text style={{ color: '#fff', fontWeight: 'bold' }}>Save & Exit</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {},
  containerLight: {
    backgroundColor: '#ffffff',
  },
  containerDark: {
    backgroundColor: '#1a1a1a',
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
  referenceImage: {
    width: '100%',
    height: '100%',
    borderRadius: 8,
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
});
