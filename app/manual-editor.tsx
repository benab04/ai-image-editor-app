import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, useColorScheme, Image, Dimensions } from 'react-native';
import { SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from 'expo-status-bar';
import { useRouter } from 'expo-router';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import Slider from '@react-native-community/slider';
import { useEditor } from '../contexts/EditorContext';
import { useCanvas } from '../contexts/CanvasContext';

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
  const { canvasImage, referenceImage, setEditorMode, undo, canUndo } = useEditor();
  const { canvasSize, dimensions } = useCanvas();
  
  const [selectedTool, setSelectedTool] = useState<string>('brush');
  const [showToolOptions, setShowToolOptions] = useState(false);
  const [toolSize, setToolSize] = useState(25);
  const [toolOpacity, setToolOpacity] = useState(100);

  const handleToolSelect = (toolId: string) => {
    setSelectedTool(toolId);
    if (toolId === 'brush' || toolId === 'eraser' || toolId === 'blur') {
      setShowToolOptions(true);
    } else {
      setShowToolOptions(false);
    }
  };

  const switchToAI = () => {
    setEditorMode('ai');
    router.back();
  };

  // Calculate canvas dimensions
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

  return (
    <SafeAreaView style={[styles.container, isDarkMode ? styles.containerDark : styles.containerLight]} edges={['top']}>
      <StatusBar style={isDarkMode ? 'light' : 'dark'} />
      
      {/* Top Navigation Bar */}
      <View style={[styles.topBar, isDarkMode ? styles.topBarDark : styles.topBarLight]}>
        <TouchableOpacity 
          style={styles.iconButton} 
          onPress={() => router.back()}
        >
          <MaterialIcons name="arrow-back" size={24} color={isDarkMode ? '#ffffff' : '#000000'} />
        </TouchableOpacity>

        <View style={styles.topBarActions}>
          <TouchableOpacity 
            style={[styles.modeButton, styles.modeButtonActive]} 
            onPress={() => {}}
          >
            <MaterialIcons name="edit" size={16} color="#ffffff" />
            <Text style={styles.modeButtonText}>Manual</Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.modeButton} 
            onPress={switchToAI}
          >
            <MaterialIcons name="auto-awesome" size={16} color="#ffffff" />
            <Text style={styles.modeButtonText}>AI</Text>
          </TouchableOpacity>

          <TouchableOpacity 
            style={styles.iconButton} 
            onPress={undo}
            disabled={!canUndo}
          >
            <MaterialIcons 
              name="undo" 
              size={20} 
              color={canUndo ? (isDarkMode ? '#ffffff' : '#000000') : '#666'} 
            />
          </TouchableOpacity>

          <TouchableOpacity style={styles.iconButton} onPress={() => console.log('Redo')}>
            <MaterialIcons name="redo" size={20} color={isDarkMode ? '#ffffff' : '#000000'} />
          </TouchableOpacity>

          <TouchableOpacity style={styles.iconButton} onPress={() => console.log('Download')}>
            <MaterialIcons name="download" size={20} color={isDarkMode ? '#ffffff' : '#000000'} />
          </TouchableOpacity>

          <TouchableOpacity style={styles.iconButton} onPress={() => console.log('Share')}>
            <MaterialIcons name="share" size={20} color={isDarkMode ? '#ffffff' : '#000000'} />
          </TouchableOpacity>
        </View>
      </View>

      {/* Canvas Area */}
      <View style={styles.canvasContainer}>
        <View 
          style={[
            styles.canvas,
            {
              width: canvasDimensions.width,
              height: canvasDimensions.height,
            }
          ]}
        >
          {(canvasImage || referenceImage) && (
            <Image 
              source={{ uri: canvasImage || referenceImage || '' }} 
              style={styles.referenceImage} 
              resizeMode="cover" 
            />
          )}
        </View>

        {/* Zoom Indicator */}
        <View style={styles.zoomIndicator}>
          <Text style={styles.zoomText}>100%</Text>
        </View>
      </View>

      {/* Manual Tools Bottom Section */}
      <View style={[styles.toolsSection, isDarkMode ? styles.toolsSectionDark : styles.toolsSectionLight]}>
        {/* Tool Options Panel */}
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
                minimumTrackTintColor="#1a73e8"
                maximumTrackTintColor={isDarkMode ? '#404040' : '#d0d0d0'}
                thumbTintColor="#1a73e8"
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
                  minimumTrackTintColor="#1a73e8"
                  maximumTrackTintColor={isDarkMode ? '#404040' : '#d0d0d0'}
                  thumbTintColor="#1a73e8"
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
              style={[
                styles.toolButton,
                selectedTool === tool.id && styles.toolButtonActive,
              ]}
              onPress={() => handleToolSelect(tool.id)}
              activeOpacity={0.7}
            >
              <MaterialIcons 
                name={tool.icon as any} 
                size={24} 
                color={selectedTool === tool.id ? '#1a73e8' : (isDarkMode ? '#ffffff' : '#000000')} 
              />
              <Text style={[
                styles.toolText,
                isDarkMode ? styles.textDark : styles.textLight,
                selectedTool === tool.id && styles.toolTextActive,
              ]}>
                {tool.name}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Bottom Row Tools */}
        <View style={styles.bottomToolsRow}>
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
    paddingVertical: 20,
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
  referenceImage: {
    width: '100%',
    height: '100%',
    borderRadius: 8,
  },
  zoomIndicator: {
    position: 'absolute',
    bottom: 20,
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
    maxHeight: 80,
  },
  toolsScrollContent: {
    paddingHorizontal: 12,
    gap: 8,
  },
  toolButton: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 8,
    minWidth: 70,
  },
  toolButtonActive: {
    backgroundColor: 'rgba(26, 115, 232, 0.1)',
  },
  toolText: {
    fontSize: 11,
    marginTop: 4,
  },
  toolTextActive: {
    color: '#1a73e8',
    fontWeight: '600',
  },
  bottomToolsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingHorizontal: 20,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: 'rgba(128, 128, 128, 0.2)',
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
