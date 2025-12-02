import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, useColorScheme, View } from 'react-native';
import { useToolContext } from '../../contexts/ToolContext';
import ColorPickerModal from './ColorPickerModal';

interface AIToolsSidebarProps {
  visible: boolean;
  onClose: () => void;
  onToolSelect: (toolId: string, color?: string) => void;
  selectedTool: string | null;
  onColorSelect: (color: string) => void;
  onAdjustmentSelect?: (adjustmentType: 'brightness' | 'contrast' | 'saturation' | 'sharpen' | 'blur') => void;
  onAspectRatioPress?: () => void;
  onTextToolPress?: () => void;
  onSelectToolPress?: () => void;
  onSmartLassoPress?: () => void;
  onColorToolPress?: () => void;
  onProjectsPress?: () => void; // New prop for Projects button
  // DnD controls
  onDnDToggle?: () => void;
  dndActive?: boolean;
  onSendDnD?: () => void;
  samAvailable?: boolean;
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
  { id: 'poster', name: 'Poster', icon: 'wallpaper', buttonType: 'MaterialIcons', isFixed: false, category: 'tool' },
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
  onTextToolPress,
  onSelectToolPress,
  onSmartLassoPress,
  onColorToolPress,
  onProjectsPress,
  // DnD props
  onDnDToggle,
  dndActive,
  onSendDnD,
  samAvailable,
}: AIToolsSidebarProps) {
  const colorScheme = useColorScheme();
  const isDarkMode = colorScheme === 'dark';
  const [showColorPicker, setShowColorPicker] = useState(false);
  const { setSelectedTool } = useToolContext();

  if (!visible) return null;

  const fixedTools = aiTools.filter(tool => tool.isFixed);
  const scrollableTools = aiTools.filter(tool => !tool.isFixed);

  const handleToolPress = (toolId: string, category: string) => {

    // Handle Projects tool - HIGHEST PRIORITY
    if (toolId === 'projects') {
      console.log('📁 Opening Save To Project modal from sidebar');
      if (onProjectsPress) onProjectsPress();
      onClose();
      return;
    }

    // Handle Change Aspect Ratio
    if (toolId === 'change_aspect') {
      if (onAspectRatioPress) onAspectRatioPress();
      onClose();
      return;
    }

    // Handle Sketch to Image
    if (toolId === 'sketch_to_image') {
      onToolSelect('sketch_to_image');
      onClose();
      return;
    }

    // Handle Select tool
    if (toolId === 'select') {
      if (onSelectToolPress) onSelectToolPress();
      onClose();
      return;
    }

    // Handle Add Text tool
    if (toolId === 'add-text') {
      if (selectedTool === 'add-text') {
        setSelectedTool(null);
        onToolSelect('');
        onClose();
      } else {
        setSelectedTool('add-text');
        if (onTextToolPress) onTextToolPress();
      }
      return;
    }

    // Handle Adjustments (brightness, contrast, saturation, sharpen, blur)
    if (category === 'adjustment' && onAdjustmentSelect) {
      const adjustmentType = toolId as 'brightness' | 'contrast' | 'saturation' | 'sharpen' | 'blur';
      onAdjustmentSelect(adjustmentType);
      setSelectedTool(toolId);
      return;
    }

    // Handle Smart Lasso
    if (toolId === 'smart-lasso') {
      if (onSmartLassoPress) onSmartLassoPress();
      onClose();
      return;
    }

    // Handle Draw tool - show color picker
    if (toolId === 'draw') {
      if (selectedTool === 'draw') {
        setSelectedTool(null);
        onToolSelect('');
        onClose();
        return;
      }
      setShowColorPicker(true);
      return;
    }

    // Handle Erase tool
    if (toolId === 'erase') {
      if (selectedTool === 'erase') {
        setSelectedTool(null);
        onToolSelect('');
      } else {
        setSelectedTool('erase');
        onToolSelect('erase');
      }
      onClose();
      return;
    }

    // Handle Color tool
    if (toolId === 'color') {
      setSelectedTool('color');
      onToolSelect('color');
      onClose();
      return;
    }

    // Default handling for other tools
    setSelectedTool(toolId);
    onToolSelect(toolId);
    onClose();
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

  const renderIcon = (tool: any) => {
    if (tool.buttonType === 'MaterialCommunityIcons') {
      return (
        <MaterialCommunityIcons
          name={tool.icon as any}
          size={22}
          color={selectedTool === tool.id ? '#ffffff' : '#f5f5f5'}
        />
      );
    }
    return (
      <MaterialIcons
        name={tool.icon as any}
        size={22}
        color={selectedTool === tool.id ? '#ffffff' : '#f5f5f5'}
      />
    );
  };

  const renderToolButton = (tool: any) => (
    <TouchableOpacity
      key={tool.id}
      style={[
        styles.toolButton,
        selectedTool === tool.id && styles.toolButtonActive,
      ]}
      onPress={() => handleToolPress(tool.id, tool.category)}
      activeOpacity={0.8}
    >
      <View style={styles.toolInnerRow}>
        <View style={styles.iconCircle}>
          {renderIcon(tool)}
        </View>
        <Text
          style={[
            styles.toolName,
            selectedTool === tool.id && styles.toolNameActive,
          ]}
          numberOfLines={1}
        >
          {tool.name}
        </Text>
      </View>
    </TouchableOpacity>
  );

  const renderDnDButton = () => {
    const label = dndActive ? 'STOP DND' : 'DO DND';
    const disabled = !samAvailable;
    return (
      <TouchableOpacity
        style={[styles.dndButton, disabled && styles.dndButtonDisabled]}
        onPress={() => {
          if (disabled) return;
          if (onDnDToggle) onDnDToggle();
          onClose();
        }}
        activeOpacity={0.8}
      >
        <Text style={styles.dndText}>{label}</Text>
      </TouchableOpacity>
    );
  };

  const renderSendButton = () => {
    if (!dndActive || !onSendDnD) return null;
    return (
      <TouchableOpacity
        style={[styles.dndButton, { backgroundColor: '#22c55e', marginTop: 8 }]}
        onPress={() => {
          onSendDnD();
          onClose();
        }}
        activeOpacity={0.8}
      >
        <Text style={styles.dndText}>SEND</Text>
      </TouchableOpacity>
    );
  };

  return (
    <>
      <View
        style={[
          styles.sidebar,
          isDarkMode ? styles.sidebarDark : styles.sidebarLight,
        ]}
      >
        {/* Fixed tools */}
        <View style={styles.section}>
          {fixedTools.map(renderToolButton)}
          {/* DnD control - appears alongside fixed tools */}
          {renderDnDButton()}
          {renderSendButton()}
        </View>

        <View style={styles.sectionDivider} />

        {/* Scrollable tools */}
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          {scrollableTools.map(renderToolButton)}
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
    top: '15%',
    bottom: '18%',
    width: 82,
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderTopLeftRadius: 26,
    borderBottomLeftRadius: 26,
    borderTopRightRadius: 0,
    borderBottomRightRadius: 0,
    backgroundColor: 'transparent',
    zIndex: 99,
    overflow: 'hidden',
    shadowColor: '#000000ff',
    shadowOffset: { width: -4, height: 0 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 10,
    opacity: 1,
  },
  sidebarLight: {
    backgroundColor: '#101012',
  },
  sidebarDark: {
    backgroundColor: '#101012',
  },

  section: {
    gap: 10,
    alignItems: 'stretch',
  },
  sectionDivider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.15)',
    marginVertical: 10,
  },
  scrollContent: {
    paddingBottom: 10,
    gap: 10,
  },

  // Each tool card
  toolButton: {
    width: '100%',
    borderRadius: 18,
    backgroundColor: '#2d2d2d',
    justifyContent: 'center',
    paddingVertical: 8,
    paddingHorizontal: 6,
  },
  toolButtonActive: {
    backgroundColor: 'rgba(26,115,232,0.9)',
  },
  toolInnerRow: {
    flexDirection: 'column',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },

  iconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.08)',
  },

  toolName: {
    fontSize: 10,
    color: '#f5f5f5',
    textAlign: 'center',
    maxWidth: 56,
  },
  toolNameActive: {
    color: '#ffffff',
    fontWeight: '600',
  },
  dndButton: {
    marginTop: 10,
    width: '100%',
    borderRadius: 14,
    backgroundColor: '#1a73e8',
    paddingVertical: 8,
    alignItems: 'center',
  },
  dndButtonDisabled: {
    backgroundColor: '#333333',
    opacity: 0.6,
  },
  dndText: {
    color: '#fff',
    fontWeight: '700',
    fontSize: 12,
  },
});