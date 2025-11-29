import axios from 'axios';
import { readAsStringAsync } from 'expo-file-system/legacy';
import { decryptPayload, encryptPayload, isEncryptedResponse } from '../utils/encryption';

const API_BASE = process.env.EXPO_PUBLIC_BACKEND_URL || 'http://localhost:3000';
const TIMEOUT_DURATION = 300000; // 5 minutes in milliseconds

export type ChatMessage = {
  from: 'user' | 'ai';
  text: string;
};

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
    prompt: string,
    sessionKey: Uint8Array,
    sessionId: string
  ): Promise<AIServiceResponse> {

    try {
      const imgBase64 = await this.toBase64(sourceImageUri);

      const encryptedPayload = await encryptPayload({
        source_image: imgBase64,
        prompt: prompt.trim()
      }, sessionKey);

      console.log(sessionId, "sessionId");
      const response = await axios.post(`${API_BASE}/api/v1/style-transfer/text`, encryptedPayload, {
        timeout: TIMEOUT_DURATION,
        headers: {
          'Content-Type': 'application/json',
          'X-Session-ID': sessionId
        }
      });

      // Decrypt response if encrypted
      let responseData = response.data;
      if (isEncryptedResponse(responseData)) {
        console.log('Decrypting encrypted response...');
        responseData = decryptPayload(responseData, sessionKey);
        console.log('Response decrypted successfully');
      }

      let resultBase64 = responseData?.result_image || responseData?.result || responseData;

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
        let errMessage = "Could not process image.";
        if (responseData && responseData.detail && responseData.detail[0]?.msg) {
          errMessage = responseData.detail[0].msg;
        }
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
   */
  static async styleTransferByImage(
    sourceImageUri: string,
    referenceImageUri: string,
    sessionKey: Uint8Array,
    sessionId: string
  ): Promise<AIServiceResponse> {
    try {
      const sourceBase64 = await this.toBase64(sourceImageUri);
      const refBase64 = await this.toBase64(referenceImageUri);

      const encryptedPayload = await encryptPayload({
        source_image: sourceBase64,
        target_image: refBase64
      }, sessionKey);

      const response = await axios.post(`${API_BASE}/api/v1/style-transfer/image`, encryptedPayload, {
        timeout: TIMEOUT_DURATION,
        headers: {
          'Content-Type': 'application/json',
          'X-Session-ID': sessionId
        }
      });

      // Decrypt response if encrypted
      let responseData = response.data;
      if (isEncryptedResponse(responseData)) {
        console.log('Decrypting encrypted response...');
        responseData = decryptPayload(responseData, sessionKey);
        console.log('Response decrypted successfully');
      }

      let resultBase64 = responseData?.result_image || responseData?.result || responseData;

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
        if (responseData && responseData.detail && responseData.detail[0]?.msg) {
          errMessage = responseData.detail[0].msg;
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
    sessionKey: Uint8Array,
    sessionId: string,
    canvasData?: any
  ): Promise<AIServiceResponse> {
    try {
      const encryptedPayload = await encryptPayload({
        prompt: prompt.trim(),
        canvas_data: canvasData || {}
      }, sessionKey);

      const response = await axios.post(`${API_BASE}/api/canvas-generate`, encryptedPayload, {
        timeout: TIMEOUT_DURATION,
        headers: {
          'Content-Type': 'application/json',
          'X-Session-ID': sessionId
        }
      });

      // Decrypt response if encrypted
      let responseData = response.data;
      if (isEncryptedResponse(responseData)) {
        responseData = decryptPayload(responseData, sessionKey);
      }

      let resultBase64 = responseData?.result_image || responseData?.result || responseData;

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
    sourceImageUri: string,
    sessionKey: Uint8Array,
    sessionId: string
  ): Promise<AIServiceResponse> {
    try {
      const imgBase64 = await this.toBase64(sourceImageUri);

      const encryptedPayload = await encryptPayload({
        source_image: imgBase64
      }, sessionKey);

      const response = await axios.post(`${API_BASE}/api/remove-background`, encryptedPayload, {
        timeout: TIMEOUT_DURATION,
        headers: {
          'Content-Type': 'application/json',
          'X-Session-ID': sessionId
        }
      });

      // Decrypt response if encrypted
      let responseData = response.data;
      if (isEncryptedResponse(responseData)) {
        responseData = decryptPayload(responseData, sessionKey);
      }

      let resultBase64 = responseData?.result_image || responseData?.result || responseData;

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
    maskData: any,
    sessionKey: Uint8Array,
    sessionId: string
  ): Promise<AIServiceResponse> {
    try {
      const imgBase64 = await this.toBase64(sourceImageUri);

      const encryptedPayload = await encryptPayload({
        source_image: imgBase64,
        mask: maskData
      }, sessionKey);

      const response = await axios.post(`${API_BASE}/api/remove-object`, encryptedPayload, {
        timeout: TIMEOUT_DURATION,
        headers: {
          'Content-Type': 'application/json',
          'X-Session-ID': sessionId
        }
      });

      // Decrypt response if encrypted
      let responseData = response.data;
      if (isEncryptedResponse(responseData)) {
        responseData = decryptPayload(responseData, sessionKey);
      }

      let resultBase64 = responseData?.result_image || responseData?.result || responseData;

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
/**
 * Reads an image from the given URI and returns its base64 representation.
 * @param uri The URI of the image file.
 * @returns Promise<string> The base64 string of the image.
 */
async function convertImageToBase64(uri: string): Promise<string> {
  // readAsStringAsync returns the file contents as a base64 string when encoding is set
  return await readAsStringAsync(uri, { encoding: 'base64' });
}
