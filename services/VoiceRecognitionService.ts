import Voice from '@react-native-voice/voice';
import { PermissionsAndroid, Platform } from 'react-native';

export interface VoiceRecognitionResult {
  success: boolean;
  text?: string;
  error?: string;
}

class VoiceRecognitionService {
  private isListening = false;
  private onResultCallback: ((text: string) => void) | null = null;
  private onErrorCallback: ((error: string) => void) | null = null;
  private onEndCallback: (() => void) | null = null;
  private partialResults: string[] = [];

  constructor() {
    this.setupListeners();
  }

  private setupListeners() {
    // Called when speech recognition starts
    Voice.onSpeechStart = () => {
      console.log('🎤 Speech recognition started');
      this.isListening = true;
    };

    // Called when speech recognition ends
    Voice.onSpeechEnd = () => {
      console.log('🎤 Speech recognition ended');
      this.isListening = false;
      if (this.onEndCallback) {
        this.onEndCallback();
      }
    };

    // Called when partial results are available (real-time transcription)
    Voice.onSpeechPartialResults = (event: any) => {
      console.log('🎤 Partial results:', event.value);
      if (event.value && event.value.length > 0) {
        const text = event.value[0];
        this.partialResults = event.value;
        if (this.onResultCallback) {
          this.onResultCallback(text);
        }
      }
    };

    // Called when final results are available
    Voice.onSpeechResults = (event: any) => {
      console.log('✅ Final results:', event.value);
      if (event.value && event.value.length > 0) {
        const text = event.value[0];
        if (this.onResultCallback) {
          this.onResultCallback(text);
        }
      }
    };

    // Called on error
    Voice.onSpeechError = (event: any) => {
      console.error('❌ Speech error:', event.error);
      this.isListening = false;
      if (this.onErrorCallback) {
        this.onErrorCallback(event.error?.message || 'Speech recognition failed');
      }
    };
  }

  /**
   * Start listening for voice input
   */
  async startListening(
    onResult: (text: string) => void,
    onError: (error: string) => void,
    onEnd: () => void
  ): Promise<void> {
    try {
      this.onResultCallback = onResult;
      this.onErrorCallback = onError;
      this.onEndCallback = onEnd;
      this.partialResults = [];

      // Request microphone permission on Android
      if (Platform.OS === 'android') {
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
          {
            title: 'Microphone Permission',
            message: 'This app needs access to your microphone to recognize speech.',
            buttonNeutral: 'Ask Me Later',
            buttonNegative: 'Cancel',
            buttonPositive: 'OK',
          },
        );

        if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
          throw new Error('Microphone permission denied');
        }
      }

      // Check if speech recognition is available
      const available = await Voice.isAvailable();
      if (!available) {
        throw new Error('Speech recognition is not available on this device');
      }

      // Start listening
      await Voice.start('en-US'); // You can change locale as needed
      console.log('🎤 Started listening...');
    } catch (error: any) {
      console.error('❌ Error starting voice recognition:', error);
      this.isListening = false;
      if (this.onErrorCallback) {
        this.onErrorCallback(error.message || 'Failed to start voice recognition');
      }
    }
  }

  /**
   * Stop listening for voice input
   */
  async stopListening(): Promise<void> {
    try {
      await Voice.stop();
      console.log('🛑 Stopped listening');
      this.isListening = false;
    } catch (error: any) {
      console.error('❌ Error stopping voice recognition:', error);
    }
  }

  /**
   * Cancel voice recognition
   */
  async cancelListening(): Promise<void> {
    try {
      await Voice.cancel();
      console.log('🚫 Cancelled listening');
      this.isListening = false;
    } catch (error: any) {
      console.error('❌ Error cancelling voice recognition:', error);
    }
  }

  /**
   * Check if currently listening
   */
  getIsListening(): boolean {
    return this.isListening;
  }

  /**
   * Destroy voice recognition instance
   */
  async destroy(): Promise<void> {
    try {
      await Voice.destroy();
      this.onResultCallback = null;
      this.onErrorCallback = null;
      this.onEndCallback = null;
      this.partialResults = [];
      console.log('🗑️ Voice recognition destroyed');
    } catch (error: any) {
      console.error('❌ Error destroying voice recognition:', error);
    }
  }
}

export const voiceRecognitionService = new VoiceRecognitionService();