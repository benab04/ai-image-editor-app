import axios from 'axios';
import * as FileSystem from 'expo-file-system';
import { readAsStringAsync } from 'expo-file-system/legacy';

const API_BASE = 'http://10.145.35.211:8001';

export type DoodleServiceResponse = {
  success: boolean;
  imageUri?: string;
  errorMessage?: string;
};

export class DoodleService {
  /**
   * Convert URI to base64 string
   */
  static async toBase64(uri: string): Promise<string> {
    try {
      if (uri.startsWith('data:')) {
        const parts = uri.split(',');
        if (parts.length > 1) {
          return parts[1];
        }
      }

      // Use legacy API for reading files
      const base64String = await readAsStringAsync(uri, {
        encoding: 'base64'
      });

      return base64String;
    } catch (error) {
      console.error('Error reading file:', error);
      throw new Error('Failed to read image file');
    }
  }

  /**
   * Process doodle with three images
   * @param originalImageUri - The original clean image (no doodles)
   * @param compositeImageUri - The combined image (background + doodle overlay)
   * @param doodleOnlyImageUri - Just the doodle on white background
   */
  static async processDoodle(
    originalImageUri: string,
    compositeImageUri: string,
    doodleOnlyImageUri: string
  ): Promise<DoodleServiceResponse> {
    try {
      console.log('🎨 Processing doodle with 3 images...');
      console.log('📦 Original image URI:', originalImageUri.substring(0, 50) + '...');
      console.log('📦 Composite image URI:', compositeImageUri.substring(0, 50) + '...');
      console.log('📦 Doodle-only image URI:', doodleOnlyImageUri.substring(0, 50) + '...');

      // Convert all three images to base64
      const originalBase64 = await this.toBase64(originalImageUri);
      const doodleBase64 = await this.toBase64(doodleOnlyImageUri);
      const compositeBase64 = await this.toBase64(compositeImageUri);

      console.log('📤 Sending three images to API...');
      console.log('  📦 original_image base64 length:', originalBase64.length);
      console.log('  📦 doodle_image base64 length:', doodleBase64.length);
      console.log('  📦 composite_image base64 length:', compositeBase64.length);

      // Send to /api/doodle endpoint with correct field names
      const response = await axios.post(`${API_BASE}/api/doodle`, {
        original_image: originalBase64,      // Base64 encoded original image
        doodle_image: doodleBase64,          // Base64 encoded doodle on canvas
        composite_image: compositeBase64     // Base64 encoded image + doodle
      }, {
        timeout: 300000, // 5 minutes (300 seconds) timeout
        headers: {
          'Content-Type': 'application/json'
        }
      });

      console.log('📥 Received response from API');

      // Extract result_image from response
      const resultBase64 = response.data?.result_image;

      if (resultBase64 && typeof resultBase64 === "string") {
        // Clean up base64 string if it has data URI prefix
        let cleanBase64 = resultBase64;
        if (resultBase64.startsWith('data:')) {
          cleanBase64 = resultBase64.split(',')[1];
        }

        const imageUri = `data:image/png;base64,${cleanBase64}`;
        console.log('✅ Doodle processed successfully');
        console.log('📦 Result image base64 length:', cleanBase64.length);

        return {
          success: true,
          imageUri
        };
      } else {
        let errMessage = "Could not process doodle - no result image returned.";
        
        if (response.data && response.data.detail && response.data.detail[0]?.msg) {
          errMessage = response.data.detail[0].msg;
        } else if (response.data && response.data.error) {
          errMessage = response.data.error;
        }

        console.error('❌ Invalid response:', errMessage);

        return {
          success: false,
          errorMessage: errMessage
        };
      }
    } catch (err: any) {
      let errMessage = "Doodle processing failed. Please try again.";
      console.error('❌ Error during doodle processing:', err);

      if (err.code === 'ECONNABORTED' || err.message?.includes('timeout')) {
        errMessage = "Request timeout after 5 minutes. The server took too long to respond. Please try again with a smaller image or simpler edit.";
      } else if (err.response?.status === 500) {
        errMessage = "Server error. Please try again later.";
      } else if (err.response?.status === 503) {
        errMessage = "Service unavailable. The server might be overloaded. Please try again later.";
      } else if (err.response?.data && err.response.data.detail && err.response.data.detail[0]?.msg) {
        errMessage = err.response.data.detail[0].msg;
      } else if (err.response?.data && err.response.data.error) {
        errMessage = err.response.data.error;
      } else if (err.message) {
        errMessage = err.message;
      }

      return {
        success: false,
        errorMessage: errMessage
      };
    }
  }
}