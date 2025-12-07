import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React, { useEffect, useState } from 'react';
import {
    ActivityIndicator,
    KeyboardAvoidingView,
    Modal,
    Platform,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    TouchableWithoutFeedback,
    useColorScheme,
    View,
} from 'react-native';

interface PromptInputModalProps {
  visible: boolean;
  onClose: () => void;
  onSubmit: (prompt: string) => void;
  layerName?: string;
  isLoading?: boolean;
}

export default function PromptInputModal({
  visible,
  onClose,
  onSubmit,
  layerName = 'selected layer',
  isLoading = false,
}: PromptInputModalProps) {
  const colorScheme = useColorScheme();
  const isDarkMode = colorScheme === 'dark';
  const [prompt, setPrompt] = useState('');

  // Reset prompt when modal opens
  useEffect(() => {
    if (visible) {
      setPrompt('');
    }
  }, [visible]);

  const handleSubmit = () => {
    if (prompt.trim()) {
      console.log('✅ Apply Edit clicked with prompt:', prompt.trim());
      onSubmit(prompt.trim());
    } else {
      console.warn('⚠️ Cannot submit empty prompt');
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent
      onRequestClose={onClose}
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.overlay}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={styles.keyboardView}
          >
            <TouchableWithoutFeedback onPress={(e) => e.stopPropagation()}>
              <View style={[styles.container, isDarkMode && styles.containerDark]}>
                {/* Header */}
                <View style={styles.header}>
                  <View>
                    <Text style={[styles.title, isDarkMode && styles.textDark]}>
                      Edit Layer
                    </Text>
                    <Text style={[styles.subtitle, isDarkMode && styles.subtitleDark]}>
                      {layerName}
                    </Text>
                  </View>
                  <TouchableOpacity onPress={onClose} disabled={isLoading}>
                    <MaterialIcons
                      name="close"
                      size={24}
                      color={isDarkMode ? '#ffffff' : '#000000'}
                    />
                  </TouchableOpacity>
                </View>

                {/* Prompt Input */}
                <View style={styles.inputSection}>
                  <Text style={[styles.label, isDarkMode && styles.textDark]}>
                    What would you like to do?
                  </Text>
                  <TextInput
                    style={[
                      styles.input,
                      isDarkMode && styles.inputDark,
                      isLoading && styles.inputDisabled,
                    ]}
                    placeholder="e.g., Make it red, Remove background, Add sparkles..."
                    placeholderTextColor={isDarkMode ? '#666' : '#999'}
                    value={prompt}
                    onChangeText={setPrompt}
                    multiline
                    numberOfLines={4}
                    maxLength={500}
                    editable={!isLoading}
                    autoFocus
                  />
                  <Text style={[styles.charCount, isDarkMode && styles.subtitleDark]}>
                    {prompt.length}/500
                  </Text>
                </View>

                {/* Suggestions */}
                <View style={styles.suggestionsSection}>
                  <Text style={[styles.suggestionsLabel, isDarkMode && styles.textDark]}>
                    Quick Suggestions:
                  </Text>
                  <View style={styles.suggestionsGrid}>
                    {[
                      'Make it colorful',
                      'Remove object',
                      'Change background',
                      'Add glow effect',
                      'Make it vintage',
                      'Enhance details',
                    ].map((suggestion, index) => (
                      <TouchableOpacity
                        key={index}
                        style={[
                          styles.suggestionChip,
                          isDarkMode && styles.suggestionChipDark,
                        ]}
                        onPress={() => setPrompt(suggestion)}
                        disabled={isLoading}
                      >
                        <Text
                          style={[styles.suggestionText, isDarkMode && styles.textDark]}
                        >
                          {suggestion}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>

                {/* Action Buttons */}
                <View style={styles.actions}>
                  <TouchableOpacity
                    style={[styles.button, styles.cancelButton]}
                    onPress={onClose}
                    disabled={isLoading}
                  >
                    <Text style={styles.cancelButtonText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.button,
                      styles.submitButton,
                      (!prompt.trim() || isLoading) && styles.submitButtonDisabled,
                    ]}
                    onPress={handleSubmit}
                    disabled={!prompt.trim() || isLoading}
                  >
                    {isLoading ? (
                      <ActivityIndicator color="#ffffff" />
                    ) : (
                      <>
                        <MaterialIcons name="auto-fix-high" size={20} color="#ffffff" />
                        <Text style={styles.submitButtonText}>Apply Edit</Text>
                      </>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            </TouchableWithoutFeedback>
          </KeyboardAvoidingView>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  keyboardView: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  container: {
    backgroundColor: '#ffffff',
    borderRadius: 20,
    padding: 24,
    width: '90%',
    maxWidth: 500,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  containerDark: {
    backgroundColor: '#1a1a1a',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 20,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#000000',
  },
  subtitle: {
    fontSize: 14,
    color: '#666',
    marginTop: 4,
  },
  subtitleDark: {
    color: '#999',
  },
  textDark: {
    color: '#ffffff',
  },
  inputSection: {
    marginBottom: 20,
  },
  label: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000000',
    marginBottom: 12,
  },
  input: {
    backgroundColor: '#f5f5f5',
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    color: '#000000',
    minHeight: 100,
    textAlignVertical: 'top',
    borderWidth: 2,
    borderColor: 'transparent',
  },
  inputDark: {
    backgroundColor: '#2a2a2a',
    color: '#ffffff',
  },
  inputDisabled: {
    opacity: 0.6,
  },
  charCount: {
    fontSize: 12,
    color: '#666',
    textAlign: 'right',
    marginTop: 8,
  },
  suggestionsSection: {
    marginBottom: 24,
  },
  suggestionsLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#000000',
    marginBottom: 12,
  },
  suggestionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  suggestionChip: {
    backgroundColor: '#f0f0f0',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  suggestionChipDark: {
    backgroundColor: '#2a2a2a',
    borderColor: '#3a3a3a',
  },
  suggestionText: {
    fontSize: 13,
    color: '#000000',
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
  },
  button: {
    flex: 1,
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelButton: {
    backgroundColor: '#f5f5f5',
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#000000',
  },
  submitButton: {
    backgroundColor: '#007AFF',
    flexDirection: 'row',
    gap: 8,
  },
  submitButtonDisabled: {
    backgroundColor: '#ccc',
    opacity: 0.6,
  },
  submitButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#ffffff',
  },
});
