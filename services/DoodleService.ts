import axios from 'axios';
import { cacheDirectory, deleteAsync, readAsStringAsync, writeAsStringAsync } from 'expo-file-system/legacy';

const API_BASE = process.env.EXPO_PUBLIC_ADOBE_API_BASE || 'https://13.127.190.82.nip.io';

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
    doodleOnlyImageUri: string,
    imageContext?: string
  ): Promise<DoodleServiceResponse> {
    let tempFiles: string[] = [];

    try {
      console.log('📤 Preparing images for process_sketch API...');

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

      // Get file URIs for the two required images
      const doodleFileUri = await getFileUri(doodleOnlyImageUri, 'doodle');
      const sketchedFileUri = await getFileUri(compositeImageUri, 'sketched');

      // Create FormData for multipart/form-data request
      const formData = new FormData();

      // Add the two required image files
      // doodle_image: Doodle/sketch image (black strokes on white background)
      formData.append('doodle_image', {
        uri: doodleFileUri,
        type: 'image/jpeg',
        name: 'doodle_image.jpg',
      } as any);

      // sketched_image: Combined sketched image (original + sketch)
      formData.append('sketched_image', {
        uri: sketchedFileUri,
        type: 'image/jpeg',
        name: 'sketched_image.jpg',
      } as any);

      console.log('📤 Sending doodle_image and sketched_image to /api/v1/doodle endpoint...');

      // Build URL with optional image_context query parameter
      let apiUrl = `${API_BASE}/api/v1/doodle`;
      if (imageContext) {
        apiUrl += `?image_context=${encodeURIComponent(imageContext)}`;
      }

      // Send to /process_sketch endpoint with multipart/form-data
      const response = await axios.post(
        apiUrl,
        formData,
        {
          timeout: 420000, // 7 minutes timeout (consistent with other APIs)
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

      // API can return either:
      // 1. Direct string (base64)
      // 2. Object with properties like { final_image: string } or similar
      let finalImageBase64: string | null = null;

      if (typeof response.data === "string") {
        // Direct string response
        finalImageBase64 = response.data;
      } else if (typeof response.data === "object" && response.data !== null) {
        // Object response - try common property names
        finalImageBase64 =
          response.data.final_image ||
          response.data.image ||
          response.data.result_image ||
          response.data.output ||
          null;

        if (!finalImageBase64) {
          console.log('📊 Response data structure:', Object.keys(response.data));
        }
      }

      if (finalImageBase64 && typeof finalImageBase64 === "string") {
        // Clean up base64 string if it has data URI prefix
        let cleanBase64 = finalImageBase64;
        if (finalImageBase64.startsWith('data:')) {
          cleanBase64 = finalImageBase64.split(',')[1];
        }

        const imageUri = `data:image/png;base64,${cleanBase64}`;
        console.log('✅ Doodle processed successfully');

        return {
          success: true,
          imageUri
        };
      } else {
        console.error('❌ Invalid response format. Response type:', typeof response.data);
        if (typeof response.data === 'object') {
          console.error('Response keys:', Object.keys(response.data));
        }

        return {
          success: false,
          errorMessage: 'Could not process doodle - invalid response format.'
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
        errMessage = "Request timeout after 7 minutes. The server took too long to respond. Please try again with a smaller image or simpler edit.";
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