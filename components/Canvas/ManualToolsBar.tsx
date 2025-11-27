// ManualToolbar.tsx
import React, { useState } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, ScrollView,
  useColorScheme
} from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import Slider from '@react-native-community/slider';
import CropModal from './Manual Editor Tools/CropModal';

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

interface ManualToolbarProps {
  onLayersPress: () => void;
  onAdjustPress: () => void;
  onAIToolsPress: () => void;
  selectedTool?: string;
  onToolSelect?: (toolId: string, settings: any) => void;
  // NEW: canvas size + crop callback
  canvasWidth: number;
  canvasHeight: number;
  onCropApply: (crop: { left: number; top: number; right: number; bottom: number }) => void;
}

export default function ManualToolbar({
  onLayersPress,
  onAdjustPress,
  onAIToolsPress,
  selectedTool: externalSelectedTool,
  onToolSelect,
  canvasWidth,
  canvasHeight,
  onCropApply,
}: ManualToolbarProps) {
  const colorScheme = useColorScheme();
  const isDarkMode = colorScheme === 'dark';

  const [selectedTool, setSelectedTool] = useState<string>('brush');
  const [showToolOptions, setShowToolOptions] = useState(false);

  const [brushSize, setBrushSize] = useState(25);
  const [brushOpacity, setBrushOpacity] = useState(100);
  const [eraserSize, setEraserSize] = useState(25);
  const [blurIntensity, setBlurIntensity] = useState(50);
  const [textSize, setTextSize] = useState(16);

  const [cropVisible, setCropVisible] = useState(false);

  const currentTool = externalSelectedTool || selectedTool;

  const handleToolSelect = (toolId: string) => {
    setSelectedTool(toolId);

    // open crop modal
    if (toolId === 'crop') {
      setShowToolOptions(false);
      setCropVisible(true);
    }

    const toolsWithOptions = ['brush', 'eraser', 'blur', 'text', 'clone'];
    setShowToolOptions(toolsWithOptions.includes(toolId));

    if (onToolSelect) {
      const settings = getToolSettings(toolId);
      onToolSelect(toolId, settings);
    }
  };

  const getToolSettings = (toolId: string) => {
    switch (toolId) {
      case 'brush':
        return { size: brushSize, opacity: brushOpacity };
      case 'eraser':
        return { size: eraserSize };
      case 'blur':
        return { intensity: blurIntensity };
      case 'text':
        return { size: textSize };
      default:
        return {};
    }
  };

  const handleBottomToolPress = (toolId: string) => {
    if (toolId === 'layers') onLayersPress();
    else if (toolId === 'adjust') onAdjustPress();
    else if (toolId === 'aitools') onAIToolsPress();
  };

  const renderToolOptions = () => {
    switch (currentTool) {
      case 'brush':
        return (
          <>
            <View style={styles.toolOptionsHeader}>
              <Text style={[styles.toolOptionsTitle, isDarkMode && styles.textDark]}>
                Brush - {brushSize}px, {brushOpacity}%
              </Text>
              <TouchableOpacity onPress={() => setShowToolOptions(false)}>
                <MaterialIcons name="close" size={20} color={isDarkMode ? '#ffffff' : '#000000'} />
              </TouchableOpacity>
            </View>

            <View style={styles.sliderContainer}>
              <View style={styles.sliderHeader}>
                <Text style={[styles.sliderLabel, isDarkMode && styles.textDark]}>Size</Text>
                <Text style={[styles.sliderValue, isDarkMode && styles.textDark]}>{brushSize}px</Text>
              </View>
              <Slider
                style={styles.slider}
                minimumValue={5}
                maximumValue={100}
                value={brushSize}
                onValueChange={(val) => {
                  const v = Math.round(val);
                  setBrushSize(v);
                  if (onToolSelect) onToolSelect('brush', { size: v, opacity: brushOpacity });
                }}
                minimumTrackTintColor="#1a73e8"
                maximumTrackTintColor={isDarkMode ? '#404040' : '#d0d0d0'}
                thumbTintColor="#1a73e8"
              />
            </View>

            <View style={styles.sliderContainer}>
              <View style={styles.sliderHeader}>
                <Text style={[styles.sliderLabel, isDarkMode && styles.textDark]}>Opacity</Text>
                <Text style={[styles.sliderValue, isDarkMode && styles.textDark]}>{brushOpacity}%</Text>
              </View>
              <Slider
                style={styles.slider}
                minimumValue={0}
                maximumValue={100}
                value={brushOpacity}
                onValueChange={(val) => {
                  const v = Math.round(val);
                  setBrushOpacity(v);
                  if (onToolSelect) onToolSelect('brush', { size: brushSize, opacity: v });
                }}
                minimumTrackTintColor="#1a73e8"
                maximumTrackTintColor={isDarkMode ? '#404040' : '#d0d0d0'}
                thumbTintColor="#1a73e8"
              />
            </View>
          </>
        );

      case 'eraser':
        return (
          <>
            <View style={styles.toolOptionsHeader}>
              <Text style={[styles.toolOptionsTitle, isDarkMode && styles.textDark]}>
                Eraser - {eraserSize}px
              </Text>
              <TouchableOpacity onPress={() => setShowToolOptions(false)}>
                <MaterialIcons name="close" size={20} color={isDarkMode ? '#ffffff' : '#000000'} />
              </TouchableOpacity>
            </View>

            <View style={styles.sliderContainer}>
              <View style={styles.sliderHeader}>
                <Text style={[styles.sliderLabel, isDarkMode && styles.textDark]}>Size</Text>
                <Text style={[styles.sliderValue, isDarkMode && styles.textDark]}>{eraserSize}px</Text>
              </View>
              <Slider
                style={styles.slider}
                minimumValue={5}
                maximumValue={100}
                value={eraserSize}
                onValueChange={(val) => {
                  const v = Math.round(val);
                  setEraserSize(v);
                  if (onToolSelect) onToolSelect('eraser', { size: v });
                }}
                minimumTrackTintColor="#1a73e8"
                maximumTrackTintColor={isDarkMode ? '#404040' : '#d0d0d0'}
                thumbTintColor="#1a73e8"
              />
            </View>

            <Text style={[styles.helpText, isDarkMode && styles.textDark]}>
              Eraser removes only drawn content, not the background
            </Text>
          </>
        );

      case 'blur':
        return (
          <>
            <View style={styles.toolOptionsHeader}>
              <Text style={[styles.toolOptionsTitle, isDarkMode && styles.textDark]}>
                Blur - {blurIntensity}%
              </Text>
              <TouchableOpacity onPress={() => setShowToolOptions(false)}>
                <MaterialIcons name="close" size={20} color={isDarkMode ? '#ffffff' : '#000000'} />
              </TouchableOpacity>
            </View>

            <View style={styles.sliderContainer}>
              <View style={styles.sliderHeader}>
                <Text style={[styles.sliderLabel, isDarkMode && styles.textDark]}>Intensity</Text>
                <Text style={[styles.sliderValue, isDarkMode && styles.textDark]}>{blurIntensity}%</Text>
              </View>
              <Slider
                style={styles.slider}
                minimumValue={0}
                maximumValue={100}
                value={blurIntensity}
                onValueChange={(val) => {
                  const v = Math.round(val);
                  setBlurIntensity(v);
                  if (onToolSelect) onToolSelect('blur', { intensity: v });
                }}
                minimumTrackTintColor="#1a73e8"
                maximumTrackTintColor={isDarkMode ? '#404040' : '#d0d0d0'}
                thumbTintColor="#1a73e8"
              />
            </View>
          </>
        );

      case 'text':
        return (
          <>
            <View style={styles.toolOptionsHeader}>
              <Text style={[styles.toolOptionsTitle, isDarkMode && styles.textDark]}>
                Text - {textSize}px
              </Text>
              <TouchableOpacity onPress={() => setShowToolOptions(false)}>
                <MaterialIcons name="close" size={20} color={isDarkMode ? '#ffffff' : '#000000'} />
              </TouchableOpacity>
            </View>

            <View style={styles.sliderContainer}>
              <View style={styles.sliderHeader}>
                <Text style={[styles.sliderLabel, isDarkMode && styles.textDark]}>Font Size</Text>
                <Text style={[styles.sliderValue, isDarkMode && styles.textDark]}>{textSize}px</Text>
              </View>
              <Slider
                style={styles.slider}
                minimumValue={8}
                maximumValue={72}
                value={textSize}
                onValueChange={(val) => {
                  const v = Math.round(val);
                  setTextSize(v);
                  if (onToolSelect) onToolSelect('text', { size: v });
                }}
                minimumTrackTintColor="#1a73e8"
                maximumTrackTintColor={isDarkMode ? '#404040' : '#d0d0d0'}
                thumbTintColor="#1a73e8"
              />
            </View>
          </>
        );

      case 'clone':
        return (
          <>
            <View style={styles.toolOptionsHeader}>
              <Text style={[styles.toolOptionsTitle, isDarkMode && styles.textDark]}>
                Clone Tool
              </Text>
              <TouchableOpacity onPress={() => setShowToolOptions(false)}>
                <MaterialIcons name="close" size={20} color={isDarkMode ? '#ffffff' : '#000000'} />
              </TouchableOpacity>
            </View>
            <Text style={[styles.helpText, isDarkMode && styles.textDark]}>
              Tap to set source point, then drag to clone
            </Text>
          </>
        );

      default:
        return null;
    }
  };

  return (
    <View style={[styles.container, isDarkMode ? styles.containerDark : styles.containerLight]}>
      {showToolOptions && (
        <View style={[styles.toolOptions, isDarkMode ? styles.toolOptionsDark : styles.toolOptionsLight]}>
          {renderToolOptions()}
        </View>
      )}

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
                currentTool === tool.id && styles.toolIconContainerActive,
              ]}
            >
              <MaterialIcons
                name={tool.icon as any}
                size={24}
                color={currentTool === tool.id ? '#ffffff' : (isDarkMode ? '#ffffff' : '#000000')}
              />
            </View>
            <Text style={[styles.toolText, isDarkMode ? styles.textDark : styles.textLight]}>
              {tool.name}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <View style={[
        styles.bottomToolsRow,
        isDarkMode ? styles.bottomToolsRowDark : styles.bottomToolsRowLight,
      ]}>
        {bottomTools.map((tool) => (
          <TouchableOpacity
            key={tool.id}
            style={styles.bottomTool}
            onPress={() => handleBottomToolPress(tool.id)}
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

      {/* Crop modal */}
      <CropModal
        visible={cropVisible}
        onClose={() => setCropVisible(false)}
        onApplyCrop={(crop) => {
          onCropApply(crop);
          setCropVisible(false);
        }}
        canvasWidth={canvasWidth}
        canvasHeight={canvasHeight}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingBottom: 8,
  },
  containerLight: {
    backgroundColor: '#ffffff',
  },
  containerDark: {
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
    color: '#000000',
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
    color: '#000000',
  },
  sliderValue: {
    fontSize: 12,
    fontWeight: '600',
    color: '#000000',
  },
  slider: {
    width: '100%',
    height: 30,
  },
  helpText: {
    fontSize: 11,
    color: '#666666',
    fontStyle: 'italic',
    marginTop: 4,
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
    backgroundColor: '#1a73e8',
    borderRadius: 25,
    borderWidth: 2,
    borderColor: '#ffffff',
  },
  toolText: {
    fontSize: 11,
    marginTop: 4,
    color: '#000000',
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
    color: '#000000',
  },
  textLight: {
    color: '#1a1a1a',
  },
  textDark: {
    color: '#ffffff',
  },
});
