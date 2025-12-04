import Ionicons from '@expo/vector-icons/Ionicons';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View
} from 'react-native';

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
          color={currentMode === 'manual' ? '#ffffff' : 'rgba(255, 255, 255, 0.5)'}
        />
        <Text style={[
          styles.modeText,
          currentMode === 'manual' && styles.modeTextActive
        ]}>
          Advanced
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
        <Ionicons
          name="sparkles-outline"
          size={14}
          color={currentMode === 'ai' ? '#ffffff' : 'rgba(255, 255, 255, 0.5)'}
        />
        <Text style={[
          styles.modeText,
          currentMode === 'ai' && styles.modeTextActive
        ]}>
          Basic
        </Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: 'rgba(26, 26, 28, 0.8)',
    backdropFilter: 'blur(20px)',
    borderRadius: 20,
    padding: 3,
    gap: 4,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
  },
  modeOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 17,
    backgroundColor: 'transparent',
    minWidth: 70,
  },
  modeOptionActive: {
    backgroundColor: '#31a8ff',
    shadowColor: '#31a8ff',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.5,
    shadowRadius: 6,
    elevation: 6,
  },
  modeText: {
    fontSize: 11,
    fontWeight: '600',
    color: 'rgba(255, 255, 255, 0.5)',
    letterSpacing: 0.2,
  },
  modeTextActive: {
    color: '#ffffff',
    fontWeight: '700',
  },
});

