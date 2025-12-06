import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';

const Ideation: React.FC = () => {
  const [message, setMessage] = useState('');

  const handleSend = () => {
    if (message.trim()) {
      // Handle message send
      console.log('Sending:', message);
      setMessage('');
    }
  };

  const handleVoiceInput = () => {
    // Handle voice input
    console.log('Voice input triggered');
  };

  const handleAddMedia = () => {
    // Handle add media
    console.log('Add media triggered');
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {/* Main Content Area */}
        <View style={styles.contentArea}>
          {/* Logo/Icon Section */}
          <View style={styles.logoContainer}>
            <View style={styles.logoBox}>
              <Image 
                source={require('../../assets/images/icon.png')}
                style={styles.psLogo}
                resizeMode="contain"
              />
            </View>
          </View>

          {/* Welcome Text */}
          <Text style={styles.welcomeText}>Welcome!</Text>
          <Text style={styles.descriptionText}>
            I&#39;m here to help you with{'\n'}Adobe Photoshop. Start typing{'\n'}your message below!
          </Text>
        </View>

        {/* Bottom Input Section */}
        <View style={styles.inputWrapper}>
          <View style={styles.inputContainer}>
            <TouchableOpacity
              style={styles.iconButton}
              onPress={handleAddMedia}
            >
              <Ionicons name="add" size={24} color="#FFFFFF" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.iconButton}
              onPress={handleVoiceInput}
            >
              <Ionicons name="mic-outline" size={24} color="#FFFFFF" />
            </TouchableOpacity>

            <TextInput
              style={styles.textInput}
              placeholder="Type or say what you want to do?"
              placeholderTextColor="#666666"
              value={message}
              onChangeText={setMessage}
              multiline
            />
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#1E1E1E',
  },
  keyboardView: {
    flex: 1,
  },
  contentArea: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  logoContainer: {
    marginBottom: 30,
  },
  logoBox: {
    width: 80,
    height: 80,
    backgroundColor: 'transparent',
    justifyContent: 'center',
    alignItems: 'center',
  },
  psLogo: {
    width: 80,
    height: 80,
  },
  welcomeText: {
    fontSize: 20,
    fontWeight: '500',
    color: '#FFFFFF',
    marginBottom: 15,
  },
  descriptionText: {
    fontSize: 14,
    color: '#999999',
    textAlign: 'center',
    lineHeight: 20,
  },
  inputWrapper: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    paddingTop: 7, // Moved up by 5px (was 12, now 7)
    backgroundColor: '#1E1E1E',
    borderTopWidth: 1,
    borderTopColor: '#2A2A2A',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#2A2A2A',
    borderRadius: 25,
    paddingHorizontal: 12,
    paddingVertical: 8,
    minHeight: 50,
  },
  iconButton: {
    width: 36,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
  },
  textInput: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 15,
    maxHeight: 100,
    paddingVertical: 8,
  },
});

export default Ideation;
