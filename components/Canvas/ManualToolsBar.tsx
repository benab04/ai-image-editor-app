import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, useColorScheme } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import Slider from '@react-native-community/slider';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import BottomSheetModal from './BottomSheetModal';
import LayersContent from './LayersContent';
import AdjustmentsContent from './AdjustmentsContent';
import AIToolsContent from './AIToolsContent';
import { useEditor } from '../../contexts/EditorContext';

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

export default function ManualModeToolbar() {
  const colorScheme = useColorScheme();
  const isDarkMode = colorScheme === 'dark';
  const insets = useSafeAreaInsets();
  const { setEditorMode } = useEditor();
  const [selectedTool, setSelectedTool] = useState<string>('brush');
  const [showToolOptions, setShowToolOptions] = useState(false);
  const [toolSize, setToolSize] = useState(25);
  const [toolOpacity, setToolOpacity] = useState(100);

  // Modal states
  const [showLayersModal, setShowLayersModal] = useState(false);
  const [showAdjustmentsModal, setShowAdjustmentsModal] = useState(false);
  const [showAIToolsModal, setShowAIToolsModal] = useState(false);

  const handleToolSelect = (toolId: string) => {
    setSelectedTool(toolId);
    if (toolId === 'brush' || toolId === 'eraser' || toolId === 'blur') {
      setShowToolOptions(true);
    } else {
      setShowToolOptions(false);
    }
  };

  const handleBottomToolPress = (toolId: string) => {
    if (toolId === 'layers') {
      setShowLayersModal(true);
    } else if (toolId === 'adjust') {
      setShowAdjustmentsModal(true);
    } else if (toolId === 'aitools') {
      setShowAIToolsModal(true);
    }
  };

  return (
    <View style={[styles.container, isDarkMode ? styles.containerDark : styles.containerLight]}>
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

      <View style={[
        styles.bottomToolsRow,
        isDarkMode ? styles.bottomToolsRowDark : styles.bottomToolsRowLight,
        { paddingBottom: Math.max(insets.bottom, 8) }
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

      {/* Modals */}
      <BottomSheetModal
        visible={showLayersModal}
        onClose={() => setShowLayersModal(false)}
        title="Layers"
      >
        <LayersContent />
      </BottomSheetModal>

      <BottomSheetModal
        visible={showAdjustmentsModal}
        onClose={() => setShowAdjustmentsModal(false)}
        title="Adjustments"
      >
        <AdjustmentsContent />
      </BottomSheetModal>

      <BottomSheetModal
        visible={showAIToolsModal}
        onClose={() => setShowAIToolsModal(false)}
        title="AI Tools"
      >
        <AIToolsContent
          onClose={() => setShowAIToolsModal(false)}
          onSwitchToAI={() => setEditorMode('ai')}
        />
      </BottomSheetModal>
    </View>
  );
}

// Keep all existing styles...
const styles = StyleSheet.create({
  container: {},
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
    backgroundColor: '#1a73e8',
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#1976d2',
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
