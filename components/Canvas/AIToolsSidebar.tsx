import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, useColorScheme } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import ColorPickerModal from './ColorPickerModal';

interface AIToolsSidebarProps {
  visible: boolean;
  onClose: () => void;
  onToolSelect: (toolId: string, color?: string) => void;
  selectedTool: string | null;
  onColorSelect: (color: string) => void;
}

const aiTools = [
  { id: 'select', name: 'Select', icon: 'near-me', isFixed: true },
  { id: 'crop', name: 'Crop', icon: 'crop', isFixed: true },
  { id: 'smart-lasso', name: 'Smart Lasso', icon: 'gesture', isFixed: true },
  { id: 'add-text', name: 'Add Text', icon: 'text-fields', isFixed: false },
  { id: 'brightness', name: 'Brightness', icon: 'wb-sunny', isFixed: false },
  { id: 'contrast', name: 'Contrast', icon: 'filter-b-and-w', isFixed: false },
  { id: 'saturation', name: 'Saturation', icon: 'water-drop', isFixed: false },
  { id: 'color', name: 'Color', icon: 'palette', isFixed: false },
  { id: 'sharpen', name: 'Sharpen', icon: 'auto-fix-high', isFixed: false },
  { id: 'blur', name: 'Blur', icon: 'blur-on', isFixed: false },
  { id: 'blend', name: 'Blend', icon: 'layers', isFixed: false },
  { id: 'erase', name: 'Erase', icon: 'auto-fix-off', isFixed: false },
  { id: 'draw', name: 'Draw', icon: 'brush', isFixed: false },
  { id: 'zoom', name: 'Zoom', icon: 'zoom-in', isFixed: false },
];

export default function AIToolsSidebar({ 
  visible, 
  onClose, 
  onToolSelect,
  selectedTool,
  onColorSelect
}: AIToolsSidebarProps) {
  const colorScheme = useColorScheme();
  const isDarkMode = colorScheme === 'dark';
  const [showColorPicker, setShowColorPicker] = useState(false);

  if (!visible) return null;

  const fixedTools = aiTools.filter(tool => tool.isFixed);
  const scrollableTools = aiTools.filter(tool => !tool.isFixed);

  const handleToolPress = (toolId: string) => {
    console.log('🔧 Tool pressed:', toolId, 'Currently selected:', selectedTool);
    
    if (toolId === 'draw') {
      // If draw is already selected, deselect it
      if (selectedTool === 'draw') {
        console.log('🔧 Deselecting draw tool');
        onToolSelect(''); // Deselect
        onClose(); // Close sidebar
        return;
      }
      
      // For draw tool, show color picker
      console.log('🎨 Opening color picker for draw tool');
      setShowColorPicker(true);
      // Don't close sidebar yet - wait for color selection
    } else if (toolId === 'erase') {
      // Toggle erase tool
      if (selectedTool === 'erase') {
        console.log('🔧 Deselecting erase tool');
        onToolSelect(''); // Deselect
      } else {
        console.log('🔧 Selecting erase tool');
        onToolSelect('erase');
      }
      onClose(); // Close sidebar
    } else if (toolId === 'color') {
      // Color tool also opens color picker
      console.log('🎨 Opening color picker from color tool');
      setShowColorPicker(true);
    } else {
      // Other tools
      onToolSelect(toolId);
      onClose();
    }
  };

  const handleColorSelect = (color: string) => {
    console.log('🎨 Color selected in sidebar:', color);
    onColorSelect(color);
    setShowColorPicker(false);
    onClose(); // Close sidebar after color selection
  };

  const handleColorPickerClose = () => {
    console.log('🎨 Color picker closed without selection');
    setShowColorPicker(false);
    // Don't close sidebar - let user choose another option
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
              onPress={() => handleToolPress(tool.id)}
            >
              <View style={[
                styles.iconContainer,
                selectedTool === tool.id && styles.iconContainerActive,
              ]}>
                <MaterialIcons 
                  name={tool.icon as any} 
                  size={24} 
                  color={selectedTool === tool.id ? '#1a73e8' : '#ffffff'}
                />
              </View>
              <Text style={styles.toolName}>{tool.name}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Divider */}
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
              onPress={() => handleToolPress(tool.id)}
            >
              <View style={[
                styles.iconContainer,
                selectedTool === tool.id && styles.iconContainerActive,
              ]}>
                <MaterialIcons 
                  name={tool.icon as any} 
                  size={24} 
                  color={selectedTool === tool.id ? '#1a73e8' : '#ffffff'}
                />
              </View>
              <Text style={styles.toolName}>{tool.name}</Text>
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
    right: 0, // Changed from 16 to 0 to stick to edge
    top: '20%',
    bottom: '5%', // Changed from 25% to 5% - increases height by 20%
    width: 70,
    borderTopLeftRadius: 35,
    borderBottomLeftRadius: 35,
    borderTopRightRadius: 0, // Remove right radius since it's against edge
    borderBottomRightRadius: 0, // Remove right radius since it's against edge
    zIndex: 99, // Changed from 999 to 99 so toggle button (zIndex: 100) appears above it
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: -4, height: 0 }, // Shadow on left side only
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
  toolItemActive: {
    // Optional scaling or transform if needed
  },
  toolName: {
    fontSize: 10,
    color: '#ccc',
    marginTop: 4,
    textAlign: 'center',
    fontWeight: '500'
  },
});