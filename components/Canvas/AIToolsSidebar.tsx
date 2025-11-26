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
  { id: 'select', name: 'Select', icon: 'near-me' },
  { id: 'draw', name: 'Draw', icon: 'brush' },
  { id: 'erase', name: 'Erase', icon: 'auto-fix-off' },
  { id: 'add-text', name: 'Text', icon: 'text-fields' },
  { id: 'crop', name: 'Crop', icon: 'crop' },
  { id: 'smart-lasso', name: 'Lasso', icon: 'gesture' },
  { id: 'color', name: 'Color', icon: 'palette' },
  { id: 'brightness', name: 'Bright', icon: 'wb-sunny' },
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
      {/* Invisible backdrop to close sidebar when tapping outside */}
      <TouchableOpacity 
        style={styles.backdrop} 
        activeOpacity={1}
        onPress={() => {
          console.log('🔧 Closing sidebar from backdrop');
          onClose();
          setShowColorPicker(false);
        }}
      />

      <View style={[
        styles.sidebar,
        isDarkMode ? styles.sidebarDark : styles.sidebarLight
      ]}>
        <ScrollView 
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.toolsList}
        >
          {aiTools.map((tool) => (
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
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 998,
  },
  sidebar: {
    position: 'absolute',
    right: 16,
    top: '20%',
    bottom: '25%',
    width: 70,
    borderRadius: 35,
    zIndex: 999,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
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