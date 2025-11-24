import React from 'react';
import { Modal, View, Text, StyleSheet, TouchableOpacity, Dimensions, useColorScheme } from 'react-native';

interface PermissionModalProps {
  visible: boolean;
  onAllow: () => void;
  onDeny: () => void;
  title: string;
  message: string;
}

const { width } = Dimensions.get('window');

export default function PermissionModal({ 
  visible, 
  onAllow, 
  onDeny, 
  title, 
  message 
}: PermissionModalProps) {
  const colorScheme = useColorScheme();
  const isDarkMode = colorScheme === 'dark';

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      statusBarTranslucent
    >
      <View style={styles.overlay}>
        <View style={styles.modalContainer}>
          <View style={[
            styles.modalContent,
            isDarkMode ? styles.modalContentDark : styles.modalContentLight
          ]}>
            <Text style={[
              styles.modalTitle,
              isDarkMode ? styles.textDark : styles.textLight
            ]}>
              {title}
            </Text>
            {message ? (
              <Text style={[
                styles.modalMessage,
                isDarkMode ? styles.textSecondaryDark : styles.textSecondaryLight
              ]}>
                {message}
              </Text>
            ) : null}
            
            <View style={styles.buttonContainer}>
              <TouchableOpacity 
                style={styles.button} 
                onPress={onDeny}
                activeOpacity={0.7}
              >
                <Text style={styles.buttonText}>DENY</Text>
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={styles.button} 
                onPress={onAllow}
                activeOpacity={0.7}
              >
                <Text style={styles.buttonText}>ALLOW</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'transparent',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 20,
  },
  modalContainer: {
    width: width - 40,
    maxWidth: 500,
  },
  modalContent: {
    borderRadius: 16,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 4,
    },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  modalContentLight: {
    backgroundColor: '#ffffff',
  },
  modalContentDark: {
    backgroundColor: '#2a2a2a',
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '500',
    marginBottom: 12,
    lineHeight: 22,
  },
  textLight: {
    color: '#1a1a1a',
  },
  textDark: {
    color: '#ffffff',
  },
  modalMessage: {
    fontSize: 15,
    lineHeight: 22,
    marginBottom: 24,
  },
  textSecondaryLight: {
    color: '#4a4a4a',
  },
  textSecondaryDark: {
    color: '#cccccc',
  },
  buttonContainer: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
    marginTop: 8,
  },
  button: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 4,
    minWidth: 80,
    alignItems: 'center',
  },
  buttonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1a73e8',
    letterSpacing: 0.5,
  },
});
