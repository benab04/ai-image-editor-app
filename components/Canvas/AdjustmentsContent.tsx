import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, useColorScheme } from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

export default function AdjustmentsContent() {
  const colorScheme = useColorScheme();
  const isDarkMode = colorScheme === 'dark';

  const adjustments = [
    { id: '1', name: 'Brightness/Contrast', icon: 'brightness-6' },
    { id: '2', name: 'Levels', icon: 'equalizer' },
    { id: '3', name: 'Curves', icon: 'show-chart' },
    { id: '4', name: 'Exposure', icon: 'wb-sunny' },
    { id: '5', name: 'Vibrance', icon: 'palette' },
    { id: '6', name: 'Hue/Saturation', icon: 'invert-colors' },
    { id: '7', name: 'Color Balance', icon: 'color-lens' },
    { id: '8', name: 'Black & White', icon: 'filter-b-and-w' },
    { id: '9', name: 'Photo Filter', icon: 'photo-filter' },
    { id: '10', name: 'Invert', icon: 'invert-colors-off' },
    { id: '11', name: 'Posterize', icon: 'gradient' },
    { id: '12', name: 'Threshold', icon: 'adjust' },
  ];

  return (
    <View style={styles.container}>
      {adjustments.map((adjustment) => (
        <TouchableOpacity
          key={adjustment.id}
          style={[
            styles.adjustmentItem,
            isDarkMode ? styles.adjustmentItemDark : styles.adjustmentItemLight,
          ]}
        >
          <View style={styles.adjustmentLeft}>
            <MaterialIcons 
              name={adjustment.icon as any} 
              size={20} 
              color="#1a73e8" 
            />
            <Text style={[styles.adjustmentName, isDarkMode ? styles.textDark : styles.textLight]}>
              {adjustment.name}
            </Text>
          </View>
          <MaterialIcons 
            name="chevron-right" 
            size={20} 
            color={isDarkMode ? '#666' : '#999'} 
          />
        </TouchableOpacity>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingBottom: 20,
    gap: 8,
  },
  adjustmentItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderRadius: 8,
  },
  adjustmentItemLight: {
    backgroundColor: '#f5f5f5',
  },
  adjustmentItemDark: {
    backgroundColor: '#2a2a2a',
  },
  adjustmentLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  adjustmentName: {
    fontSize: 14,
    fontWeight: '500',
  },
  textLight: {
    color: '#1a1a1a',
  },
  textDark: {
    color: '#ffffff',
  },
});
