import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, useColorScheme } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import ColorPickerModal from './ColorPickerModal';
import { useToolContext } from '../../contexts/ToolContext';

interface AIToolsSidebarProps {
  visible: boolean;
  onClose: () => void;
  onToolSelect: (toolId: string, color?: string) => void;
  selectedTool: string | null;
  onColorSelect: (color: string) => void;
  onAdjustmentSelect?: (adjustmentType: 'brightness' | 'contrast' | 'saturation' | 'sharpen' | 'blur') => void;
  onAspectRatioPress?: () => void;
  onTextToolPress?: () => void;
}

const aiTools = [
  { id: 'projects', name: 'Projects', icon: 'folder', buttonType: 'MaterialIcons', isFixed: true, category: 'fixed' },
  { id: 'sketch_to_image', name: 'Sketch to Image', icon: 'fountain-pen-tip', buttonType: 'MaterialCommunityIcons', isFixed: true, category: 'fixed' },
  { id: 'change_aspect', name: 'Change Aspect', icon: 'aspect-ratio', buttonType: 'MaterialIcons', isFixed: true, category: 'fixed' },
  { id: 'select', name: 'Select', icon: 'near-me', buttonType: 'MaterialIcons', isFixed: false, category: 'tool' },
  { id: 'smart-lasso', name: 'Smart Lasso', icon: 'gesture', buttonType: 'MaterialIcons', isFixed: false, category: 'tool' },
  { id: 'erase', name: 'Eraser', icon: 'auto-fix-off', buttonType: 'MaterialIcons', isFixed: false, category: 'tool' },
  { id: 'filters', name: 'Filters', icon: 'filter-outline', buttonType: 'MaterialCommunityIcons', isFixed: false, category: 'tool' },
  { id: 'crop', name: 'Crop', icon: 'crop', buttonType: 'MaterialIcons', isFixed: false, category: 'tool' },
  { id: 'add-text', name: 'Add Text', icon: 'text-fields', buttonType: 'MaterialIcons', isFixed: false, category: 'tool' },
  { id: 'brightness', name: 'Brightness', icon: 'wb-sunny', buttonType: 'MaterialIcons', isFixed: false, category: 'adjustment' },
  { id: 'contrast', name: 'Contrast', icon: 'filter-b-and-w', buttonType: 'MaterialIcons', isFixed: false, category: 'adjustment' },
  { id: 'saturation', name: 'Saturation', icon: 'water-drop', buttonType: 'MaterialIcons', isFixed: false, category: 'adjustment' },
  { id: 'color', name: 'Color', icon: 'palette', buttonType: 'MaterialIcons', isFixed: false, category: 'tool' },
  { id: 'sharpen', name: 'Sharpen', icon: 'auto-fix-high', buttonType: 'MaterialIcons', isFixed: false, category: 'adjustment' },
  { id: 'blur', name: 'Blur', icon: 'blur-on', buttonType: 'MaterialIcons', isFixed: false, category: 'adjustment' },
  { id: 'blend', name: 'Blend', icon: 'layers', buttonType: 'MaterialIcons', isFixed: false, category: 'tool' },
];

export default function AIToolsSidebar({
  visible,
  onClose,
  onToolSelect,
  selectedTool,
  onColorSelect,
  onAdjustmentSelect,
  onAspectRatioPress,
  onTextToolPress
}: AIToolsSidebarProps) {
  const colorScheme = useColorScheme();
  const isDarkMode = colorScheme === 'dark';
  const [showColorPicker, setShowColorPicker] = useState(false);
  const { setSelectedTool } = useToolContext(); // Use context for setting selected tool

  if (!visible) return null;

  const fixedTools = aiTools.filter(tool => tool.isFixed);
  const scrollableTools = aiTools.filter(tool => !tool.isFixed);

  const handleToolPress = (toolId: string, category: string) => {
    // Handle aspect ratio change
    if (toolId === 'change_aspect') {
      if (onAspectRatioPress) {
        onAspectRatioPress();
      }
      onClose();
      return;
    }

    // Handle sketch_to_image - directly enable drawing mode
    if (toolId === 'sketch_to_image') {
      onToolSelect('sketch_to_image');
      onClose();
      return;
    }

    // Handle add-text tool
    if (toolId === 'add-text') {
      if (selectedTool === 'add-text') {
        setSelectedTool(null);
        onToolSelect('');
        onClose();
      } else {
        setSelectedTool('add-text');
        if (onTextToolPress) {
          onTextToolPress();
        }
      }
      return;
    }

    // Handle adjustment tools
    if (category === 'adjustment' && onAdjustmentSelect) {
      const adjustmentType = toolId as 'brightness' | 'contrast' | 'saturation' | 'sharpen' | 'blur';
      onAdjustmentSelect(adjustmentType);
      setSelectedTool(toolId);
      return;
    }

    // Handle other tools
    if (toolId === 'draw') {
      if (selectedTool === 'draw') {
        setSelectedTool(null);
        onToolSelect('');
        onClose();
        return;
      }
      setShowColorPicker(true);
    } else if (toolId === 'erase') {
      if (selectedTool === 'erase') {
        setSelectedTool(null);
        onToolSelect('');
      } else {
        setSelectedTool('erase');
        onToolSelect('erase');
      }
      onClose();
    } else if (toolId === 'color') {
      setShowColorPicker(true);
    } else {
      setSelectedTool(toolId);
      onToolSelect(toolId);
      onClose();
    }
  };

  const handleColorSelect = (color: string) => {
    onColorSelect(color);
    setShowColorPicker(false);
    setSelectedTool(null);
    onClose();
  };

  const handleColorPickerClose = () => {
    setShowColorPicker(false);
    setSelectedTool(null);
    onClose();
  };

  // Helper to render icons from correct set
  const renderIcon = (tool: any) => {
    if (tool.buttonType === 'MaterialCommunityIcons') {
      return (
        <MaterialCommunityIcons
          name={tool.icon as any}
          size={24}
          color={selectedTool === tool.id ? '#1a73e8' : '#ffffff'}
        />
      );
    } else {
      return (
        <MaterialIcons
          name={tool.icon as any}
          size={24}
          color={selectedTool === tool.id ? '#1a73e8' : '#ffffff'}
        />
      );
    }
  };

  return (
    <>
      <View style={[
        styles.sidebar,
        isDarkMode ? styles.sidebarDark : styles.sidebarLight
      ]}>
        {/* Fixed top 3 tools */}
        <View style={styles.fixedToolsContainer}>
          {fixedTools.map((tool) => (
            <TouchableOpacity
              key={tool.id}
              style={[
                styles.toolItem,
                selectedTool === tool.id && styles.toolItemActive,
              ]}
              onPress={() => handleToolPress(tool.id, tool.category)}
            >
              <View style={[
                styles.iconContainer,
                selectedTool === tool.id && styles.iconContainerActive,
              ]}>
                {renderIcon(tool)}
              </View>
              <Text style={styles.toolName}>{tool.name}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <View style={styles.divider} />

        {/* Scrollable tools */}
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.toolsList}
        >
          {scrollableTools.map((tool) => (
            <TouchableOpacity
              key={tool.id}
              style={[
                styles.toolItem,
                selectedTool === tool.id && styles.toolItemActive,
              ]}
              onPress={() => handleToolPress(tool.id, tool.category)}
            >
              <View style={[
                styles.iconContainer,
                selectedTool === tool.id && styles.iconContainerActive,
              ]}>
                {renderIcon(tool)}
              </View>
              <Text style={styles.toolName}>
                {tool.name}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>
      <ColorPickerModal
        visible={showColorPicker}
        onClose={handleColorPickerClose}
        onColorSelect={handleColorSelect}
        selectedColor={null}
      />
    </>
  );
}

const styles = StyleSheet.create({
  sidebar: {
    position: 'absolute',
    right: 0,
    top: '20%',
    bottom: '5%',
    width: 70,
    borderTopLeftRadius: 35,
    borderBottomLeftRadius: 35,
    borderTopRightRadius: 0,
    borderBottomRightRadius: 0,
    zIndex: 99,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: -4, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 10,
  },
  sidebarLight: {
    backgroundColor: 'rgba(30, 30, 30, 0.95)',
  },
  sidebarDark: {
    backgroundColor: 'rgba(30, 30, 30, 0.95)',
  },
  fixedToolsContainer: {
    paddingVertical: 16,
    alignItems: 'center',
    gap: 16,
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    marginHorizontal: 12,
    marginVertical: 8,
  },
  toolsList: {
    paddingVertical: 16,
    alignItems: 'center',
    gap: 16,
  },
  toolItem: {
    alignItems: 'center',
    justifyContent: 'center',
    width: 60,
  },
  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'transparent',
  },
  iconContainerActive: {
    backgroundColor: '#fff',
  },
  toolItemActive: {},
  toolName: {
    fontSize: 10,
    color: '#ccc',
    marginTop: 4,
    textAlign: 'center',
    fontWeight: '500'
  },
});
