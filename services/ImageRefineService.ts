import axios from 'axios';
import { cacheDirectory, deleteAsync, writeAsStringAsync } from 'expo-file-system/legacy';
import { convertImageToBase64 } from '../utils/imageUtils';

const BASE_URL = 'https://benabijucomposit-create--kontinuouskontext-test-fastapi-app.modal.run';
const GENERATE_ENDPOINT = `${BASE_URL}/generate`;
const GENERATE_ENDPOINT2 = `${BASE_URL}/generate`;

interface RefineImageResponse {
    success: boolean;
    image_base64?: string;
    message?: string;
    error?: string;
}


/**
 * Refine an image based on the original prompt and slider value
 * Uses the input image (x) that was passed to styleTransferByText
 * @param imageUri - Image URI (file://, content://, or data URI) - the original input image X
 * @param prompt - The original prompt used to generate the image
 * @param sliderValue - Value from 0-10 (will be converted to 0.0-1.0)
 * @returns Promise with refined image base64
 */
export async function refineImage(
    imageUri: string,
    prompt: string,
    sliderValue: number
): Promise<string> {
    let tempFilePath: string | null = null;

    try {
        // Convert image URI to base64 (handles all URI types: file://, content://, data:, http://, https://)
        // This is the same approach used in styleTransferByText
        const imgBase64 = await convertImageToBase64(imageUri);
        
        console.log('📁 Converted image URI to base64, length:', imgBase64.length);

        // Write base64 to temporary file for FormData
        tempFilePath = `${cacheDirectory}refine_${Date.now()}.jpg`;
        await writeAsStringAsync(tempFilePath, imgBase64, {
            encoding: 'base64',
        });
        
        const filePathForFormData = tempFilePath;

        // Convert slider value from 0-10 to 0.0-1.0
        const normalizedValue = sliderValue / 10;

        console.log('🎨 Refining original input image with slider value:', sliderValue, '→', normalizedValue.toFixed(1));

        // Create FormData for multipart/form-data request
        const formData = new FormData();

        // Add image file as blob (React Native FormData format)
        const imageBlob = {
            uri: filePathForFormData,
            type: 'image/jpeg',
            name: 'image.jpg',
        } as any;

        formData.append('file', imageBlob);
        formData.append('prompt', prompt);
        console.log('prompt in refine image', prompt);
        
        formData.append('slider_value', normalizedValue as any);
        formData.append('num_inference_steps', '10');
        formData.append('seed', '10');

        const response = await axios.post<RefineImageResponse>(
            GENERATE_ENDPOINT,
            formData,
            {
                headers: {
                    'Content-Type': 'multipart/form-data',
                },
                timeout: 60000, // 60 second timeout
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
            console.log('✅ Image refined successfully');
            return response.data.image_base64;
        } else {
            throw new Error(response.data.error || response.data.message || 'Failed to refine image');
        }
    } catch (error: any) {
        // Clean up temporary file on error
        if (tempFilePath) {
            try {
                await deleteAsync(tempFilePath, { idempotent: true });
            } catch (cleanupError) {
                console.warn('⚠️ Failed to cleanup temp file:', cleanupError);
            }
        }

        console.error('❌ Image refinement error:', error.message);
        throw error;
    }
}

/**
 * Refine an image with hardcoded slider value of 0.5
 * @param imageBase64 - Base64 encoded image
 * @param prompt - The original prompt used to generate the image
 * @returns Promise with refined image base64
 */
export async function refineImageWithFixedValue(
    imageBase64: string,
    prompt: string
): Promise<string> {
    let tempFilePath: string | null = null;

    try {
        console.log('🎨 Refining image with fixed slider value: 0.5');

        // Write base64 to temporary file for FormData
        tempFilePath = `${cacheDirectory}refine_${Date.now()}.jpg`;
        await writeAsStringAsync(tempFilePath, imageBase64, {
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
        formData.append('prompt', prompt);
        formData.append('slider_value', 0.5 as any);
        formData.append('num_inference_steps', '10');
        formData.append('seed', '10');

        const response = await axios.post<RefineImageResponse>(
            GENERATE_ENDPOINT2,
            formData,
            {
                headers: {
                    'Content-Type': 'multipart/form-data',
                },
                timeout: 60000, // 60 second timeout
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
            console.log('✅ Image refined successfully');
            return response.data.image_base64;
        } else {
            throw new Error(response.data.error || response.data.message || 'Failed to refine image');
        }
    } catch (error: any) {
        // Clean up temporary file on error
        if (tempFilePath) {
            try {
                await deleteAsync(tempFilePath, { idempotent: true });
            } catch (cleanupError) {
                console.warn('⚠️ Failed to cleanup temp file:', cleanupError);
            }
        }

        console.error('❌ Image refinement error:', error.message);
        throw error;
    }
}
