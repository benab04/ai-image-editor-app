import axios from 'axios';
import { cacheDirectory, deleteAsync, writeAsStringAsync } from 'expo-file-system/legacy';
import { convertImageToBase64, generateBlankCanvas } from '../utils/imageUtils';

const API_BASE = 'https://keshavsharan1234--adobe-backend-api-webapp-serve.modal.run';
const TIMEOUT_DURATION = 300000; // 5 minutes in milliseconds


const BASE_URL2 = 'https://nikhita-interiit--kontinuouskontext-fastapi-app.modal.run';
const GENERATE_ENDPOINT2 = `${BASE_URL2}/generate`;

export type AIServiceResponse = {
  success: boolean;
  imageUri?: string;
  errorMessage?: string;
};

export class StyleTransferByTextandImageService {
  /**
   * Convert URI to base64 string
   */
  static async toBase64(uri: string): Promise<string> {
    return convertImageToBase64(uri);
  }

  /**
   * Handle timeout errors consistently
   */
  private static handleTimeout(err: any): string {
    if (err.code === 'ECONNABORTED' || err.message?.includes('timeout')) {
      return "Request timeout after 5 minutes. The server took too long to respond. Please try again with a smaller image or simpler edit.";
    }
    return "";
  }

  /**
   * Style transfer using text prompt
   */
  static async styleTransferByText(
    sourceImageUri: string,
    prompt: string
  ): Promise<AIServiceResponse> {
    let tempFilePath: string | null = null;

    try {
      // Convert image URI to base64
      const imgBase64 = await this.toBase64(sourceImageUri);

      console.log('🎨 Style transfer with fixed slider value: 0.5');

      // Write base64 to temporary file for FormData
      tempFilePath = `${cacheDirectory}refine_${Date.now()}.jpg`;
      await writeAsStringAsync(tempFilePath, imgBase64, {
        encoding: 'base64',
      });

      // Create FormData for multipart/form-data request
      const formData = new FormData();

      // Add image file as blob (React Native FormData format)
      const imageBlob = {
        uri: tempFilePath,
        type: 'image/jpeg',
        name: 'image.jpg',
      } as any;

      formData.append('file', imageBlob);

      formData.append('prompt', prompt.trim());
      formData.append('slider_value', 0.5 as any);
      formData.append('num_inference_steps', '10');
      formData.append('seed', '10');

      const response = await axios.post<{
        success: boolean;
        image_base64?: string;
        message?: string;
        error?: string;
      }>(
        GENERATE_ENDPOINT2,
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
          timeout: TIMEOUT_DURATION,
        }
      );

      // Clean up temporary file
      if (tempFilePath) {
        try {
          await deleteAsync(tempFilePath, { idempotent: true });
        } catch (cleanupError) {
          console.warn('⚠️ Failed to cleanup temp file:', cleanupError);
        }
      }

      if (response.data.success && response.data.image_base64) {
        console.log('✅ Style transfer successful');
        const imageUri = response.data.image_base64.startsWith('data:')
          ? response.data.image_base64
          : `data:image/png;base64,${response.data.image_base64}`;

        return {
          success: true,
          imageUri
        };
      } else {
        const errMessage = response.data.error || response.data.message || 'Failed to process image';
        return {
          success: false,
          errorMessage: errMessage
        };
      }
    } catch (err: any) {
      // Clean up temporary file on error
      if (tempFilePath) {
        try {
          await deleteAsync(tempFilePath, { idempotent: true });
        } catch (cleanupError) {
          console.warn('⚠️ Failed to cleanup temp file:', cleanupError);
        }
      }

      let errMessage = this.handleTimeout(err);

      if (!errMessage) {
        errMessage = "Image editing failed. Please try again.";
        console.error('Error during style transfer by text:', err);

        if (err.response?.status === 500) {
          errMessage = "Server error. Please try again later.";
        } else if (err.response?.status === 503) {
          errMessage = "Service unavailable. The server might be overloaded. Please try again later.";
        } else if (err.response?.data && err.response.data.detail && err.response.data.detail[0]?.msg) {
          errMessage = err.response.data.detail[0].msg;
        } else if (err.response?.data && err.response.data.error) {
          errMessage = err.response.data.error;
        }
      }

      return {
        success: false,
        errorMessage: errMessage
      };
    }
  }

  /**
   * Style transfer using reference image
   */
  static async styleTransferByImage(
    sourceImageUri: string,
    referenceImageUri: string
  ): Promise<AIServiceResponse> {
    try {
      const sourceBase64 = await this.toBase64(sourceImageUri);
      const refBase64 = await this.toBase64(referenceImageUri);

      const response = await axios.post(`${API_BASE}/api/style-transfer-by-image`, {
        source_image: sourceBase64,
        target_image: refBase64
      }, {
        timeout: TIMEOUT_DURATION,
        headers: {
          'Content-Type': 'application/json'
        }
      });

      let resultBase64 = response.data?.result_image || response.data?.result || response.data;

      if (resultBase64 && typeof resultBase64 === "string") {
        if (resultBase64.startsWith('data:')) {
          resultBase64 = resultBase64.split(',')[1];
        }

        const imageUri = `data:image/png;base64,${resultBase64}`;
        return {
          success: true,
          imageUri
        };
      } else {
        let errMessage = "Could not process images.";
        if (response.data && response.data.detail && response.data.detail[0]?.msg) {
          errMessage = response.data.detail[0].msg;
        }
        return {
          success: false,
          errorMessage: errMessage
        };
      }
    } catch (err: any) {
      let errMessage = this.handleTimeout(err);

      if (!errMessage) {
        errMessage = "Style transfer failed. Please try again.";
        console.error('Error during style transfer by image:', err);

        if (err.response?.status === 500) {
          errMessage = "Server error. Please try again later.";
        } else if (err.response?.status === 503) {
          errMessage = "Service unavailable. The server might be overloaded. Please try again later.";
        } else if (err.response?.data && err.response.data.detail && err.response.data.detail[0]?.msg) {
          errMessage = err.response.data.detail[0].msg;
        } else if (err.response?.data && err.response.data.error) {
          errMessage = err.response.data.error;
        }
      }

      return {
        success: false,
        errorMessage: errMessage
      };
    }
  }

  /**
   * Demo function for canvas operations (when no image exists)
   * This will be replaced with actual canvas drawing APIs
   */
  static async canvasOperation(
    prompt: string,
    canvasData?: any
  ): Promise<AIServiceResponse> {
    try {
      // Demo API call - replace with actual canvas API
      const response = await axios.post(`${API_BASE}/api/canvas-generate`, {
        prompt: prompt.trim(),
        canvas_data: canvasData || {}
      }, {
        timeout: TIMEOUT_DURATION,
        headers: {
          'Content-Type': 'application/json'
        }
      });

      let resultBase64 = response.data?.result_image || response.data?.result || response.data;

      if (resultBase64 && typeof resultBase64 === "string") {
        if (resultBase64.startsWith('data:')) {
          resultBase64 = resultBase64.split(',')[1];
        }

        const imageUri = `data:image/png;base64,${resultBase64}`;
        return {
          success: true,
          imageUri
        };
      } else {
        return {
          success: false,
          errorMessage: "Could not generate image from canvas."
        };
      }
    } catch (err: any) {
      let errMessage = this.handleTimeout(err);

      if (!errMessage) {
        errMessage = "Canvas operation failed. This feature is coming soon!";
        console.error('Error during canvas operation:', err);

        if (err.response?.status === 500) {
          errMessage = "Server error. Please try again later.";
        } else if (err.response?.status === 503) {
          errMessage = "Service unavailable. The server might be overloaded. Please try again later.";
        }
      }

      return {
        success: false,
        errorMessage: errMessage
      };
    }
  }

  /**
   * Background removal
   */
  static async removeBackground(
    sourceImageUri: string
  ): Promise<AIServiceResponse> {
    try {
      const imgBase64 = await this.toBase64(sourceImageUri);

      const response = await axios.post(`${API_BASE}/api/remove-background`, {
        source_image: imgBase64
      }, {
        timeout: TIMEOUT_DURATION,
        headers: {
          'Content-Type': 'application/json'
        }
      });

      let resultBase64 = response.data?.result_image || response.data?.result || response.data;

      if (resultBase64 && typeof resultBase64 === "string") {
        if (resultBase64.startsWith('data:')) {
          resultBase64 = resultBase64.split(',')[1];
        }

        const imageUri = `data:image/png;base64,${resultBase64}`;
        return {
          success: true,
          imageUri
        };
      } else {
        return {
          success: false,
          errorMessage: "Could not remove background."
        };
      }
    } catch (err: any) {
      let errMessage = this.handleTimeout(err);

      if (!errMessage) {
        errMessage = "Background removal failed.";
        console.error('Error during background removal:', err);

        if (err.response?.status === 500) {
          errMessage = "Server error. Please try again later.";
        } else if (err.response?.status === 503) {
          errMessage = "Service unavailable. The server might be overloaded. Please try again later.";
        }
      }

      return {
        success: false,
        errorMessage: errMessage
      };
    }
  }

  /**
   * Object removal
   */
  static async removeObject(
    sourceImageUri: string,
    maskData: any
  ): Promise<AIServiceResponse> {
    try {
      const imgBase64 = await this.toBase64(sourceImageUri);

      const response = await axios.post(`${API_BASE}/api/remove-object`, {
        source_image: imgBase64,
        mask: maskData
      }, {
        timeout: TIMEOUT_DURATION,
        headers: {
          'Content-Type': 'application/json'
        }
      });

      let resultBase64 = response.data?.result_image || response.data?.result || response.data;

      if (resultBase64 && typeof resultBase64 === "string") {
        if (resultBase64.startsWith('data:')) {
          resultBase64 = resultBase64.split(',')[1];
        }

        const imageUri = `data:image/png;base64,${resultBase64}`;
        return {
          success: true,
          imageUri
        };
      } else {
        return {
          success: false,
          errorMessage: "Could not remove object."
        };
      }
    } catch (err: any) {
      let errMessage = this.handleTimeout(err);

      if (!errMessage) {
        errMessage = "Object removal failed.";
        console.error('Error during object removal:', err);

        if (err.response?.status === 500) {
          errMessage = "Server error. Please try again later.";
        } else if (err.response?.status === 503) {
          errMessage = "Service unavailable. The server might be overloaded. Please try again later.";
        }
      }

      return {
        success: false,
        errorMessage: errMessage
      };
    }
  }

  /**
   * Style transfer on blank canvas with optional doodles
   * Generates a blank canvas of specified dimensions, then applies style transfer
   */
  static async styleTransferOnBlankCanvas(
    dimensions: string,
    prompt: string,
    doodleImageUri?: string
  ): Promise<AIServiceResponse> {
    let tempFilePath: string | null = null;

    try {
      console.log('🎨 Style transfer on blank canvas:', dimensions);

      // Generate blank canvas or use doodle
      let sourceImageUri: string;
      if (doodleImageUri) {
        console.log('✏️ Using doodled canvas as source');
        sourceImageUri = doodleImageUri;
      } else {
        console.log('📄 Generating blank canvas');
        sourceImageUri = await generateBlankCanvas(dimensions);
      }

      // Convert image URI to base64
      const imgBase64 = await this.toBase64(sourceImageUri);

      console.log('🎨 Applying style transfer with prompt:', prompt);

      // Write base64 to temporary file for FormData
      tempFilePath = `${cacheDirectory}refine_${Date.now()}.jpg`;
      await writeAsStringAsync(tempFilePath, imgBase64, {
        encoding: 'base64',
      });

      // Create FormData for multipart/form-data request
      const formData = new FormData();

      // Add image file as blob (React Native FormData format)
      const imageBlob = {
        uri: tempFilePath,
        type: 'image/jpeg',
        name: 'image.jpg',
      } as any;

      formData.append('file', imageBlob);
      formData.append('prompt', prompt.trim());
      formData.append('slider_value', 0.5 as any);
      formData.append('num_inference_steps', '10');
      formData.append('seed', '10');

      const response = await axios.post<{
        success: boolean;
        image_base64?: string;
        message?: string;
        error?: string;
      }>(
        GENERATE_ENDPOINT2,
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
          timeout: TIMEOUT_DURATION,
        }
      );

      // Clean up temporary file
      if (tempFilePath) {
        try {
          await deleteAsync(tempFilePath, { idempotent: true });
        } catch (cleanupError) {
          console.warn('⚠️ Failed to cleanup temp file:', cleanupError);
        }
      }

      if (response.data.success && response.data.image_base64) {
        console.log('✅ Style transfer on blank canvas successful');

        let resultBase64 = response.data.image_base64;
        if (resultBase64.startsWith('data:')) {
          resultBase64 = resultBase64.split(',')[1];
        }

        const imageUri = `data:image/png;base64,${resultBase64}`;

        return {
          success: true,
          imageUri,
        };
      } else {
        let errMessage = 'Could not apply style transfer on blank canvas.';
        if (response.data.message) {
          errMessage = response.data.message;
        } else if (response.data.error) {
          errMessage = response.data.error;
        }

        return {
          success: false,
          errorMessage: errMessage,
        };
      }
    } catch (err: any) {
      // Clean up temporary file on error
      if (tempFilePath) {
        try {
          await deleteAsync(tempFilePath, { idempotent: true });
        } catch (cleanupError) {
          console.warn('⚠️ Failed to cleanup temp file:', cleanupError);
        }
      }

      let errMessage = this.handleTimeout(err);

      if (!errMessage) {
        errMessage = 'Style transfer on blank canvas failed. Please try again.';
        console.error('Error during blank canvas style transfer:', err);

        if (err.response?.status === 500) {
          errMessage = 'Server error. Please try again later.';
        } else if (err.response?.status === 503) {
          errMessage = 'Service unavailable. The server might be overloaded. Please try again later.';
        } else if (err.response?.data && err.response.data.error) {
          errMessage = err.response.data.error;
        } else if (err.response?.data && err.response.data.message) {
          errMessage = err.response.data.message;
        }
      }

      return {
        success: false,
        errorMessage: errMessage,
      };
    }
  }

  /**
   * Style transfer by image on blank canvas
   */
  static async styleTransferByImageOnBlankCanvas(
    dimensions: string,
    referenceImageUri: string,
    doodleImageUri?: string
  ): Promise<AIServiceResponse> {
    try {
      console.log('🎨 Style transfer by image on blank canvas:', dimensions);

      // Generate blank canvas or use doodle
      let sourceImageUri: string;
      if (doodleImageUri) {
        console.log('✏️ Using doodled canvas as source');
        sourceImageUri = doodleImageUri;
      } else {
        console.log('📄 Generating blank canvas');
        sourceImageUri = await generateBlankCanvas(dimensions);
      }

      const sourceBase64 = await this.toBase64(sourceImageUri);
      const refBase64 = await this.toBase64(referenceImageUri);

      console.log('🎨 Applying style from reference image');

      const response = await axios.post(`${API_BASE}/api/style-transfer-by-image`, {
        source_image: sourceBase64,
        target_image: refBase64
      }, {
        timeout: TIMEOUT_DURATION,
        headers: {
          'Content-Type': 'application/json'
        }
      });

      let resultBase64 = response.data?.result_image || response.data?.result || response.data;

      if (resultBase64 && typeof resultBase64 === "string") {
        if (resultBase64.startsWith('data:')) {
          resultBase64 = resultBase64.split(',')[1];
        }

        const imageUri = `data:image/png;base64,${resultBase64}`;
        console.log('✅ Style transfer by image on blank canvas successful');

        return {
          success: true,
          imageUri
        };
      } else {
        let errMessage = "Could not process images.";
        if (response.data && response.data.detail && response.data.detail[0]?.msg) {
          errMessage = response.data.detail[0].msg;
        }
        return {
          success: false,
          errorMessage: errMessage
        };
      }
    } catch (err: any) {
      let errMessage = this.handleTimeout(err);

      if (!errMessage) {
        errMessage = "Style transfer by image on blank canvas failed. Please try again.";
        console.error('Error during style transfer by image on blank canvas:', err);

        if (err.response?.status === 500) {
          errMessage = "Server error. Please try again later.";
        } else if (err.response?.status === 503) {
          errMessage = "Service unavailable. The server might be overloaded. Please try again later.";
        } else if (err.response?.data && err.response.data.detail && err.response.data.detail[0]?.msg) {
          errMessage = err.response.data.detail[0].msg;
        } else if (err.response?.data && err.response.data.error) {
          errMessage = err.response.data.error;
        }
      }

      return {
        success: false,
        errorMessage: errMessage
      };
    }
  }
}