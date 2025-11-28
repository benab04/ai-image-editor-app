import axios from 'axios';
import { readAsStringAsync } from 'expo-file-system/legacy';

const API_BASE = 'https://uditangshu--sketch2image-sketch2imagemodel-fastapi-app.modal.run';

export type DoodleServiceResponse = {
  success: boolean;
  imageUri?: string;
  errorMessage?: string;
};

export class DoodleService {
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

  static async processDoodle(
    originalImageUri: string,
    compositeImageUri: string,
    doodleOnlyImageUri: string
  ): Promise<DoodleServiceResponse> {
    try {
      // Convert images to base64
      const originalBase64 = await this.toBase64(originalImageUri);
      const doodledImageBase64 = await this.toBase64(compositeImageUri);

      console.log('📤 Sending doodle request to API...');

      // Send to /generate endpoint with required fields
      const response = await axios.post(`${API_BASE}/generate`, {
        original_image_base64: originalBase64,
        sketch_image_base64: doodledImageBase64,
        flux_api_url: "https://uditangshu--flux-2-generator-fastapi-app.modal.run/",
        guidance_scale: 2.5,
        num_inference_steps: 50,
        seed: 0
      }, {
        timeout: 300000, // 5 minutes (300 seconds) timeout
        headers: {
          'Content-Type': 'application/json'
        }
      });

      console.log('📥 Received response from API');

      // Extract generated_image_base64 from response
      const resultBase64 = response.data?.generated_image_base64;

      if (resultBase64 && typeof resultBase64 === "string") {
        // Clean up base64 string if it has data URI prefix
        let cleanBase64 = resultBase64;
        if (resultBase64.startsWith('data:')) {
          cleanBase64 = resultBase64.split(',')[1];
        }

        const imageUri = `data:image/png;base64,${cleanBase64}`;
        console.log('✅ Doodle processed successfully');

        return {
          success: true,
          imageUri
        };
      } else {
        let errMessage = "Could not process doodle - no generated image returned.";

        if (response.data && response.data.detail && Array.isArray(response.data.detail) && response.data.detail.length > 0) {
          // Extract validation error details
          console.error('❌ Validation errors:', response.data.detail);

          response.data.detail.forEach((err: any, index: number) => {
            console.log(`  Error ${index + 1}:`);
            console.log(`    msg: ${err.msg || 'N/A'}`);
            console.log(`    type: ${err.type || 'N/A'}`);
            console.log(`    loc: ${Array.isArray(err.loc) ? err.loc.join(' > ') : 'N/A'}`);
          });

          const errorDetails = response.data.detail.map((err: any) => {
            const location = Array.isArray(err.loc) ? err.loc.join(' > ') : 'unknown';
            return `${location}: ${err.msg || 'validation error'} (${err.type || 'unknown type'})`;
          }).join(', ');
          errMessage = `Validation Error: ${errorDetails}`;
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
        errMessage = "Server error (500). The server encountered an internal error while processing your request.";

        // Log additional server error details if available
        if (err.response?.data) {
          try {
            // Try to stringify if it's an object, otherwise just log it
            const dataStr = typeof err.response.data === 'string'
              ? err.response.data
              : JSON.stringify(err.response.data, null, 2);
            console.error('📋 Server error details:', dataStr);
          } catch {
            console.error('📋 Server error details:', err.response.data);
          }

          // Try to extract more specific error message
          if (typeof err.response.data === 'string') {
            errMessage = `Server error: ${err.response.data}`;
          } else if (err.response.data?.detail) {
            if (typeof err.response.data.detail === 'string') {
              errMessage = `Server error: ${err.response.data.detail}`;
            } else if (Array.isArray(err.response.data.detail) && err.response.data.detail.length > 0) {
              const errorDetails = err.response.data.detail.map((error: any) => {
                const location = Array.isArray(error.loc) ? error.loc.join(' > ') : 'unknown';
                return `${location}: ${error.msg || 'validation error'}`;
              }).join(', ');
              errMessage = `Server error: ${errorDetails}`;
            }
          } else if (err.response.data?.error) {
            errMessage = `Server error: ${err.response.data.error}`;
          } else if (err.response.data?.message) {
            errMessage = `Server error: ${err.response.data.message}`;
          }
        }
      } else if (err.response?.status === 503) {
        errMessage = "Service unavailable. The server might be overloaded. Please try again later.";
      } else if (err.response?.data && err.response.data.detail && Array.isArray(err.response.data.detail) && err.response.data.detail.length > 0) {
        // Extract validation error details from error response
        console.error('❌ Validation errors:', err.response.data.detail);

        err.response.data.detail.forEach((error: any, index: number) => {
          console.log(`  Error ${index + 1}:`);
          console.log(`    msg: ${error.msg || 'N/A'}`);
          console.log(`    type: ${error.type || 'N/A'}`);
          console.log(`    loc: ${Array.isArray(error.loc) ? error.loc.join(' > ') : 'N/A'}`);
        });

        const errorDetails = err.response.data.detail.map((error: any) => {
          const location = Array.isArray(error.loc) ? error.loc.join(' > ') : 'unknown';
          return `${location}: ${error.msg || 'validation error'} (${error.type || 'unknown type'})`;
        }).join(', ');
        errMessage = `Validation Error: ${errorDetails}`;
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