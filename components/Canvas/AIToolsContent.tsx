import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, useColorScheme } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

interface AIToolsContentProps {
  onClose?: () => void;
  onSwitchToAI?: () => void;
}

export default function AIToolsContent({ onClose, onSwitchToAI }: AIToolsContentProps) {
  const colorScheme = useColorScheme();
  const isDarkMode = colorScheme === 'dark';

  const aiTools = [
    { 
      id: '1', 
      name: 'Neural Filters', 
      description: 'AI-powered creative filters and effects',
      icon: 'auto-awesome' 
    },
    { 
      id: '2', 
      name: 'Object Selection', 
      description: 'Intelligent selection with AI assistance',
      icon: 'select-all' 
    },
    { 
      id: '3', 
      name: 'Content-Aware Fill', 
      description: 'Remove objects intelligently',
      icon: 'auto-fix-high' 
    },
    { 
      id: '4', 
      name: 'Sky Replacement', 
      description: 'Replace skies automatically with AI',
      icon: 'wb-cloudy' 
    },
    { 
      id: '5', 
      name: 'Super Resolution', 
      description: 'Upscale images with AI enhancement',
      icon: 'high-quality' 
    },
    { 
      id: '6', 
      name: 'Smart Portrait', 
      description: 'Enhance portraits automatically',
      icon: 'face' 
    },
  ];

  const handleSwitchToAI = () => {
    if (onClose) onClose(); // Close the modal
    if (onSwitchToAI) onSwitchToAI(); // Switch to AI mode
  };

  return (
    <View style={styles.container}>
      <Text style={[styles.description, isDarkMode ? styles.textDark : styles.textLight]}>
        Enhance your workflow with AI-powered tools
      </Text>
      
      {aiTools.map((tool) => (
        <TouchableOpacity
          key={tool.id}
          style={[
            styles.toolItem,
            isDarkMode ? styles.toolItemDark : styles.toolItemLight,
          ]}
        >
          <View style={styles.iconContainer}>
            <MaterialIcons 
              name={tool.icon as any} 
              size={24} 
              color="#1a73e8" 
            />
          </View>
          <View style={styles.toolInfo}>
            <Text style={[styles.toolName, isDarkMode ? styles.textDark : styles.textLight]}>
              {tool.name}
            </Text>
            <Text style={[styles.toolDescription, isDarkMode ? styles.textDark : styles.textLight]}>
              {tool.description}
            </Text>
          </View>
        </TouchableOpacity>
      ))}

      <TouchableOpacity style={styles.switchButton} onPress={handleSwitchToAI}>
        <MaterialIcons name="auto-awesome" size={20} color="#ffffff" />
        <Text style={styles.switchButtonText}>Switch to AI Editor Mode</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
    paddingBottom: 20
  },
  description: {
    fontSize: 13,
    opacity: 0.7,
    marginBottom: 8,
  },
  toolItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    gap: 12,
  },
  toolItemLight: {
    backgroundColor: '#f5f5f5',
  },
  toolItemDark: {
    backgroundColor: '#2a2a2a',
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(26, 115, 232, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  toolInfo: {
    flex: 1,
  },
  toolName: {
    fontSize: 15,
    fontWeight: '600',
    marginBottom: 4,
  },
  toolDescription: {
    fontSize: 12,
    opacity: 0.7,
  },
  switchButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#1a73e8',
    paddingVertical: 14,
    borderRadius: 12,
    marginTop: 8,
  },
  switchButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
  },
  textLight: {
    color: '#1a1a1a',
  },
  textDark: {
    color: '#ffffff',
  },
});
