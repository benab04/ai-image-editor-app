import axios from 'axios';
import { Platform } from 'react-native';
import { appendImageToFormData, getFormDataAxiosConfig } from '../utils/formDataUtils';
import { convertImageToBase64 } from '../utils/imageUtils';

const API_BASE = process.env.EXPO_PUBLIC_ADOBE_API_BASE;
const TIMEOUT_DURATION = 180000; // 3 minutes in milliseconds


const GENERATE_ENDPOINT2 = `${API_BASE}/generate`;

const Generate_Endpoint = `${API_BASE}/api/style-transfer-by-image`;

export type AIServiceResponse = {
  success: boolean;
  imageUri?: string;
  errorMessage?: string;
};

export class StyleTransferByTextandImageService {
  static async toBase64(uri: string): Promise<string> {
    return convertImageToBase64(uri);
  }

  private static handleTimeout(err: any): string {
    if (err.code === 'ECONNABORTED' || err.message?.includes('timeout')) {
      return "Request timeout after 3 minutes. The server took too long to respond. Please try again with a smaller image or simpler edit.";
    }
    return "";
  }

  /**
   * Style transfer using text prompt
   * Works with both existing images and blank canvas
   */
  static async styleTransferByText(
    sourceImageUri: string,
    prompt: string
  ): Promise<AIServiceResponse> {
    try {
      console.log('🎨 Style transfer with fixed slider value: 0.5');

      // Create FormData for multipart/form-data request
      const formData = new FormData();

      // Add image file using utility that handles web/native compatibility
      await appendImageToFormData(formData, 'file', sourceImageUri, {
        type: 'image/jpeg',
        name: 'image.jpg',
      });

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
          timeout: TIMEOUT_DURATION,
          ...getFormDataAxiosConfig(),
        }
      );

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
   * Works with both existing images and blank canvas
   */
  static async styleTransferByImage(
    sourceImageUri: string,
    referenceImageUri: string
  ): Promise<AIServiceResponse> {
    try {
      // Create FormData for multipart/form-data request
      const formData = new FormData();

      // Add source image using utility that handles web/native compatibility
      await appendImageToFormData(formData, 'source_image', sourceImageUri, {
        type: 'image/jpeg',
        name: 'source_image.jpg',
      });

      // Add reference image using utility that handles web/native compatibility
      await appendImageToFormData(formData, 'target_image', referenceImageUri, {
        type: 'image/jpeg',
        name: 'target_image.jpg',
      });

      const response = await axios.post(Generate_Endpoint, formData, {
        timeout: TIMEOUT_DURATION,
        ...getFormDataAxiosConfig(),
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
      const response = await axios.post(`${GENERATE_ENDPOINT2}`, {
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

      const response = await axios.post(`${GENERATE_ENDPOINT2}`, {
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

      const response = await axios.post(`${GENERATE_ENDPOINT2}`, {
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

}