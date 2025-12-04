import axios from 'axios';
import { appendImageToFormData, getFormDataAxiosConfig } from '../utils/formDataUtils';

const API_BASE = process.env.EXPO_PUBLIC_ADOBE_API_BASE;

export type DoodleServiceResponse = {
  success: boolean;
  imageUri?: string;
  errorMessage?: string;
};

export class DoodleService {
  static async processDoodle(
    originalImageUri: string,
    compositeImageUri: string,
    doodleOnlyImageUri: string,
    imageContext?: string
  ): Promise<DoodleServiceResponse> {
    try {
      console.log('📤 Preparing images for process_sketch API...');

      // Validate API base URL
      if (!API_BASE) {
        throw new Error('API_BASE is not configured. Set EXPO_PUBLIC_ADOBE_API_BASE environment variable.');
      }

      // Use file URIs directly from gallery/media picker - no file system operations needed
      // file:// URIs from gallery/media picker can be used directly in FormData
      const doodleFileUri = doodleOnlyImageUri;
      const sketchedFileUri = compositeImageUri;

      console.log(`✅ Using file URIs directly from gallery/media picker`);
      console.log(`   Doodle URI: ${doodleFileUri.substring(0, 50)}...`);
      console.log(`   Sketched URI: ${sketchedFileUri.substring(0, 50)}...`);

      // Create FormData for multipart/form-data request
      const formData = new FormData();

      // Add the two required image files directly from gallery/media picker
      // Use utility function that handles web (File/Blob) vs native (URI object) automatically
      await appendImageToFormData(formData, 'doodle_image', doodleFileUri, {
        type: 'image/jpeg',
        name: 'doodle_image.jpg',
      });

      await appendImageToFormData(formData, 'sketched_image', sketchedFileUri, {
        type: 'image/jpeg',
        name: 'sketched_image.jpg',
      });

      // Build URL with optional image_context query parameter
      // Remove trailing slash from API_BASE if present
      const baseUrl = API_BASE.endsWith('/') ? API_BASE.slice(0, -1) : API_BASE;
      let apiUrl = `${baseUrl}/api/v1/doodle`;
      if (imageContext) {
        apiUrl += `?image_context=${encodeURIComponent(imageContext)}`;
      }

      console.log('📤 Sending doodle_image and sketched_image to:', apiUrl);

      // Send to /process_sketch endpoint with multipart/form-data
      // Use utility function to get proper axios config (no manual Content-Type header)
      const response = await axios.post(
        apiUrl,
        formData,
        {
          timeout: 420000, // 7 minutes timeout (consistent with other APIs)
          ...getFormDataAxiosConfig(),
        }
      );

      console.log('📥 Received response from API');
      console.log('📊 Response data keys:', typeof response.data === 'object' && response.data !== null ? Object.keys(response.data) : 'not an object');

      // API can return either:
      // 1. Direct string (base64)
      // 2. Object with properties like { success: true, result_image: string } or similar
      let finalImageBase64: string | null = null;

      if (typeof response.data === "string") {
        // Direct string response
        finalImageBase64 = response.data;
      } else if (typeof response.data === "object" && response.data !== null) {
        // Object response - try common property names (check result_image first as it's the expected field)
        finalImageBase64 =
          response.data.result_image ||
          response.data.final_image ||
          response.data.image ||
          response.data.output ||
          null;

        if (!finalImageBase64) {
          console.log('📊 Response data structure:', Object.keys(response.data));
          console.log('📊 Full response data:', JSON.stringify(response.data).substring(0, 500));
        } else {
          console.log('✅ Found result image in response:', finalImageBase64.substring(0, 50) + '...');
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
      let errMessage = "Doodle processing failed. Please try again.";
      console.error('❌ Error during doodle processing:', err);
      console.error('❌ Error details:', {
        code: err.code,
        message: err.message,
        response: err.response ? {
          status: err.response.status,
          statusText: err.response.statusText,
          data: err.response.data
        } : null,
        request: err.request ? 'Request made but no response' : null
      });

      // Handle network errors (common on web - CORS, connection issues)
      if (err.code === 'ERR_NETWORK' || err.message === 'Network Error') {
        errMessage = "Network error. Please check your internet connection and ensure the API server is accessible. If this is a CORS error, check server configuration.";
        console.error('❌ Network error - possible causes: CORS, server down, or connection issue');
      } else if (err.code === 'ECONNABORTED' || err.message?.includes('timeout')) {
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
        errorMessage: String(errMessage) // Ensure it's always a string
      };
    }
  }
}