// services/VoiceRecognitionService.ts

// 1. We removed the import: import Voice from '@react-native-voice/voice';

// 2. Keep the interface so other files don't break
export interface VoiceRecognitionResult {
  value?: string[];
}

class VoiceRecognitionService {
  // 3. Create empty methods that do nothing (or just log)
  constructor() {
    console.log("Voice service is disabled.");
  }

  async start(): Promise<void> {
    console.warn("Voice recognition functionality has been removed.");
    return Promise.resolve();
  }

  async stop(): Promise<void> {
    return Promise.resolve();
  }

  async destroy(): Promise<void> {
    return Promise.resolve();
  }

  async cancel(): Promise<void> {
    return Promise.resolve();
  }

  isAvailable(): boolean {
    return false;
  }
  
  // Keep any event listeners as empty functions
  onSpeechStart(e: any) {}
  onSpeechEnd(e: any) {}
  onSpeechResults(e: any) {}
  onSpeechError(e: any) {}
}

export default new VoiceRecognitionService();