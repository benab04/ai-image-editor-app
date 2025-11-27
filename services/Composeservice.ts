import { readAsStringAsync } from 'expo-file-system/legacy';

const API_BASE_URL = 'https://vjsreekar--drag-drop-simple-fastapi-app.modal.run';

export interface ComposeRequest {
  image_base64: string;
  source_x: number;
  source_y: number;
  target_x: number;
  target_y: number;
  task: string;
  sample_steps: number;
  guidance_scale: number;
}

export interface ComposeResponse {
  success: boolean;
  imageUri?: string;
  errorMessage?: string;
  processing_time?: number;
}

export class ComposeService {
  static async toBase64(uri: string): Promise<string> {
    try {
      if (uri.startsWith('data:')) {
        const parts = uri.split(',');
        if (parts.length > 1) {
          return parts[1];
        }
      }

      const base64String = await readAsStringAsync(uri, {
        encoding: 'base64'
      });
      return base64String;
    } catch (error) {
      console.error('Error reading file:', error);
      throw new Error('Failed to read image file');
    }
  }

  static async processCompose(
    imageUri: string,
    sourceX: number,
    sourceY: number,
    targetX: number,
    targetY: number,
    promptForInitialization: string = '',
    sampleSteps: number = 50,
    guidanceScale: number = 5
  ): Promise<ComposeResponse> {
    try {
      // 1. Get Base64
      const imageBase64 = await this.toBase64(imageUri);

      const requestPayload: ComposeRequest = {
        image_base64: imageBase64,
        source_x: Math.round(sourceX),
        source_y: Math.round(sourceY),
        target_x: Math.round(targetX),
        target_y: Math.round(targetY),
        task: "harmonization",
        sample_steps: 50,
        guidance_scale: 5
      };

      const response = await fetch(`${API_BASE_URL}/compose`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(requestPayload),
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`API request failed: ${response.status} ${errorText}`);
      }

      const data = await response.json();

      if (!data.image_base64) {
        return {
          success: false,
          errorMessage: 'No image returned from API',
        };
      }

      // 2. SAME LOGIC AS DOODLE SERVICE:
      // Don't write to file. Just create a Data URI.
      let cleanBase64 = data.image_base64;
      if (cleanBase64.startsWith('data:')) {
        cleanBase64 = cleanBase64.split(',')[1];
      }

      // Construct the URI directly
      const resultUri = `data:image/png;base64,${cleanBase64}`;

      return {
        success: true,
        imageUri: resultUri,
        processing_time: data.processing_time || 0,
      };

    } catch (error: any) {
      return {
        success: false,
        errorMessage: error.message || 'Compose operation failed',
      };
    }
  }

  // ... (Keep your coordinate helper methods as they were, they are fine)
  static validateCoordinates(
    x: number,
    y: number,
    imageWidth: number,
    imageHeight: number
  ): boolean {
    return x >= 0 && x <= imageWidth && y >= 0 && y <= imageHeight;
  }

  static calculateActualCoordinates(
    tapX: number,
    tapY: number,
    displayWidth: number,
    displayHeight: number,
    actualWidth: number,
    actualHeight: number
  ): { x: number; y: number } {
    const scaleX = actualWidth / displayWidth;
    const scaleY = actualHeight / displayHeight;
    return {
      x: Math.round(tapX * scaleX),
      y: Math.round(tapY * scaleY),
    };
  }
}