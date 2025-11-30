import axios from 'axios';
import { cacheDirectory, deleteAsync, readAsStringAsync, writeAsStringAsync } from 'expo-file-system/legacy';

const API_BASE = 'https://eshwaroctnob--sk2-main-pipeline-fastapi-app.modal.run';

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
    let tempFiles: string[] = [];

    try {
      console.log('📤 Preparing three images for API...');

      // Helper function to get file URI for FormData
      // If it's a data URI, convert to temp file. If it's a file URI, use directly.
      const getFileUri = async (uri: string, prefix: string): Promise<string> => {
        if (uri.startsWith('file://')) {
          return uri;
        } else if (uri.startsWith('data:')) {
          // Convert data URI to temp file
          const base64 = await this.toBase64(uri);
          const tempPath = `${cacheDirectory}doodle_${prefix}_${Date.now()}.jpg`;
          await writeAsStringAsync(tempPath, base64, {
            encoding: 'base64',
          });
          tempFiles.push(tempPath);
          return tempPath;
        } else {
          // Assume it's a file path or URI that can be used directly
          return uri;
        }
      };

      // Get file URIs for all three images
      const originalFileUri = await getFileUri(originalImageUri, 'original');
      const sketchFileUri = await getFileUri(doodleOnlyImageUri, 'sketch');
      const sketchedFileUri = await getFileUri(compositeImageUri, 'sketched');

      // Create FormData for multipart/form-data request
      const formData = new FormData();

      // Add image files (React Native FormData format)
      formData.append('original_image', {
        uri: originalFileUri,
        type: 'image/jpeg',
        name: 'original_image.jpg',
      } as any);

      formData.append('sketch_image', {
        uri: sketchFileUri,
        type: 'image/jpeg',
        name: 'sketch_image.jpg',
      } as any);

      formData.append('sketched_image', {
        uri: sketchedFileUri,
        type: 'image/jpeg',
        name: 'sketched_image.jpg',
      } as any);

      console.log('📤 Sending three images to API as multipart/form-data...');

      // Send to /process_sketch endpoint with multipart/form-data
      // API expects multipart/form-data with three image files
      // top_k = hardcoded to 5 (as query parameter)
      const response = await axios.post(
        `${API_BASE}/process_sketch`,
        formData,
        {
          params: {
            top_k: 5
          },
          timeout: 300000, // 5 minutes (300 seconds) timeout
          headers: {
            'Content-Type': 'multipart/form-data'
          }
        }
      );

      console.log('📥 Received response from API');

      // Clean up temporary files
      for (const tempFile of tempFiles) {
        try {
          await deleteAsync(tempFile, { idempotent: true });
        } catch (cleanupError) {
          console.warn('⚠️ Failed to cleanup temp file:', cleanupError);
        }
      }

      // Extract final_image from response (new API format)
      const finalImageBase64 = response.data?.final_image;

      if (finalImageBase64 && typeof finalImageBase64 === "string") {
        // Clean up base64 string if it has data URI prefix
        let cleanBase64 = finalImageBase64;
        if (finalImageBase64.startsWith('data:')) {
          cleanBase64 = finalImageBase64.split(',')[1];
        }

        const imageUri = `data:image/png;base64,${cleanBase64}`;
        // console.log('✅ Doodle processed successfully');

        return {
          success: true,
          imageUri
        };
      } else {
        let errMessage = "Could not process doodle - no final image returned.";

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
      // Clean up temporary files on error
      for (const tempFile of tempFiles) {
        try {
          await deleteAsync(tempFile, { idempotent: true });
        } catch (cleanupError) {
          console.warn('⚠️ Failed to cleanup temp file:', cleanupError);
        }
      }

      let errMessage = "Doodle processing failed. Please try again.";
      console.error('❌ Error during doodle processing:', err);

      if (err.code === 'ECONNABORTED' || err.message?.includes('timeout')) {
        errMessage = "Request timeout after 5 minutes. The server took too long to respond. Please try again with a smaller image or simpler edit.";
      } else if (err.response?.status === 422) {
        // Validation error - log details for debugging
        if (err.response?.data?.detail) {
          const details = err.response.data.detail;
          console.error('❌ Validation errors:', JSON.stringify(details, null, 2));
          if (Array.isArray(details) && details.length > 0) {
            errMessage = details[0].msg || "Validation error. Please check your input.";
          } else {
            errMessage = "Validation error. Please check your input.";
          }
        } else {
          errMessage = "Validation error. Please check your input.";
        }
      } else if (err.response?.status === 431) {
        errMessage = "Request too large. The images are too large to process. Please try with smaller images.";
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