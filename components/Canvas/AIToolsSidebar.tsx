import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, useColorScheme, Dimensions } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

interface AIToolsSidebarProps {
  visible: boolean;
  onClose: () => void;
}

const { height: screenHeight } = Dimensions.get('window');

const aiTools = [
  { id: 'select', name: 'Select', icon: 'near-me' },
  { id: 'crop', name: 'Crop', icon: 'crop' },
  { id: 'smart-lasso', name: 'Smart Lasso', icon: 'gesture' },
  { id: 'add-text', name: 'Add Text', icon: 'text-fields' },
  { id: 'brightness', name: 'Brightness', icon: 'wb-sunny' },
  { id: 'contrast', name: 'Contrast', icon: 'contrast' },
  { id: 'saturation', name: 'Saturation', icon: 'water-drop' },
  { id: 'color', name: 'Color', icon: 'palette' },
  { id: 'sharpen', name: 'Sharpen', icon: 'details' },
  { id: 'blur', name: 'Blur', icon: 'blur-on' },
  { id: 'blend', name: 'Blend', icon: 'layers' },
  { id: 'erase', name: 'Erase', icon: 'auto-fix-off' },
];

export default function AIToolsSidebar({ visible, onClose }: AIToolsSidebarProps) {
  const colorScheme = useColorScheme();
  const isDarkMode = colorScheme === 'dark';
  const [selectedTool, setSelectedTool] = useState<string>('saturation');

  if (!visible) return null;

  // Height for exactly 7 items visible (each item ~72px)
  const itemHeight = 72;
  const visibleItems = 7;
  const sidebarHeight = itemHeight * visibleItems;

  return (
    <>
      {/* Backdrop */}
      <TouchableOpacity 
        style={styles.backdrop} 
        activeOpacity={1}
        onPress={onClose}
      />

      {/* Sidebar - Shows 6 icons, scrollable for rest */}
      <View style={[
        styles.sidebar,
        isDarkMode ? styles.sidebarDark : styles.sidebarLight,
        { 
          height: sidebarHeight,
          top: '50%',
          marginTop: -(sidebarHeight / 2), // Center vertically
        }
      ]}>
        {/* Scrollable Tools List */}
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
              onPress={() => setSelectedTool(tool.id)}
              activeOpacity={0.7}
            >
              <View style={[
                styles.iconContainer,
                selectedTool === tool.id && styles.iconContainerActive,
              ]}>
                <MaterialIcons 
                  name={tool.icon as any} 
                  size={20} 
                  color='#ffffff'
                />
              </View>
              <Text style={[
                styles.toolName,
                selectedTool === tool.id && styles.toolNameActive,
              ]}>
                {tool.name}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
    zIndex: 998,
  },
  sidebar: {
    position: 'absolute',
    right: 0,
    width: 80,
    borderTopLeftRadius: 12,
    borderBottomLeftRadius: 12,
    zIndex: 1000,
    shadowColor: '#000',
    shadowOffset: { width: -2, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 10,
  },
  sidebarLight: {
    backgroundColor: 'rgba(26, 26, 26, 0.95)',
  },
  sidebarDark: {
    backgroundColor: 'rgba(26, 26, 26, 0.95)',
  },
  toolsList: {
    paddingVertical: 8,
    paddingHorizontal: 8,
    gap: 8,
  },
  toolItem: {
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderRadius: 8,
    height: 64,
  },
  toolItemActive: {
    backgroundColor: 'rgba(26, 115, 232, 0.2)',
  },
  iconContainer: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 4,
  },
  iconContainerActive: {
    backgroundColor: '#1a73e8',
  },
  toolName: {
    fontSize: 10,
    textAlign: 'center',
    color: '#ffffff',
  },
  toolNameActive: {
    color: '#1a73e8',
    fontWeight: '600',
  },
});
