import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
} from 'react-native';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';

interface ModeToggleSliderProps {
  currentMode: 'manual' | 'ai';
  onModeChange: (mode: 'manual' | 'ai') => void;
  disabled?: boolean;
}

export default function ModeToggleSlider({ 
  currentMode, 
  onModeChange, 
  disabled = false 
}: ModeToggleSliderProps) {
  
  return (
    <View style={styles.container}>
      <TouchableOpacity
        style={[
          styles.modeOption,
          currentMode === 'manual' && styles.modeOptionActive,
        ]}
        onPress={() => onModeChange('manual')}
        disabled={disabled}
        activeOpacity={0.8}
      >
        <MaterialIcons 
          name="edit" 
          size={14} 
          color={currentMode === 'manual' ? '#ffffff' : '#999999'} 
        />
        <Text style={[
          styles.modeText,
          currentMode === 'manual' && styles.modeTextActive
        ]}>
          Manual
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={[
          styles.modeOption,
          currentMode === 'ai' && styles.modeOptionActive,
        ]}
        onPress={() => onModeChange('ai')}
        disabled={disabled}
        activeOpacity={0.8}
      >
        <MaterialIcons 
          name="auto-awesome" 
          size={14} 
          color={currentMode === 'ai' ? '#ffffff' : '#999999'} 
        />
        <Text style={[
          styles.modeText,
          currentMode === 'ai' && styles.modeTextActive && {paddingHorizontal: 6, color: 'white'}
        ]}>
          AI
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: '#333333',
    borderRadius: 18,
    padding: 2,
    gap: 2,
  },
  modeOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 16,
    backgroundColor: 'transparent',
  },
  modeOptionActive: {
    backgroundColor: '#31a8ff',
  },
  modeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#999999',
  },
  modeTextActive: {
    color: '#ffffff',
  },
});

