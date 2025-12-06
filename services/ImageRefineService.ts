import axios from 'axios';
import { appendImageToFormData, getFormDataAxiosConfig } from '../utils/formDataUtils';
import { convertImageToBase64 } from '../utils/imageUtils';

const API_BASE = process.env.EXPO_PUBLIC_ADOBE_API_BASE;
const GENERATE_ENDPOINT = `${API_BASE}/generate`;
const GENERATE_ENDPOINT2 = `${API_BASE}/generate`;

interface RefineImageResponse {
    success: boolean;
    image_base64?: string;
    message?: string;
    error?: string;
}

// In-memory cache for refined images
// Key: imageUri + prompt + sliderValue
// Value: base64 image
const refineCache = new Map<string, string>();

/**
 * Generate cache key from image URI, prompt, and slider value
 */
function getCacheKey(imageUri: string, prompt: string, sliderValue: number): string {
    return `${imageUri}|${prompt}|${sliderValue}`;
}

/**
 * Clear the entire refine cache
 */
export function clearRefineCache(): void {
    refineCache.clear();
    console.log('🗑️ Refine cache cleared');
}

export async function refineImage(
    imageUri: string,
    prompt: string,
    sliderValue: number
): Promise<string> {
    try {
        // Check cache first
        const cacheKey = getCacheKey(imageUri, prompt, sliderValue);
        const cachedResult = refineCache.get(cacheKey);

        if (cachedResult) {
            console.log('✅ Returning cached refined image for slider value:', sliderValue);
            return cachedResult;
        }

        // Convert slider value from 0-10 to 0.0-1.0
        const normalizedValue = sliderValue / 10;

        console.log('🎨 Refining original input image with slider value:', sliderValue, '→', normalizedValue.toFixed(1));

        // Create FormData for multipart/form-data request
        const formData = new FormData();

        // Add image file using utility that handles web/native compatibility
        await appendImageToFormData(formData, 'file', imageUri, {
            type: 'image/jpeg',
            name: 'image.jpg',
        });
        formData.append('prompt', prompt);
        console.log('prompt in refine image', prompt);

        formData.append('slider_value', normalizedValue as any);
        formData.append('num_inference_steps', '10');
        formData.append('seed', '10');

        const response = await axios.post<RefineImageResponse>(
            GENERATE_ENDPOINT,
            formData,
            {
                timeout: 180000, // 3 minutes timeout
                ...getFormDataAxiosConfig(),
            }
        );

        if (response.data.success && response.data.image_base64) {
            console.log('✅ Image refined successfully');

            // Store in cache
            refineCache.set(cacheKey, response.data.image_base64);
            console.log('💾 Cached refined image for slider value:', sliderValue);

            return response.data.image_base64;
        } else {
            throw new Error(response.data.error || response.data.message || 'Failed to refine image');
        }
    } catch (error: any) {
        console.error('❌ Image refinement error:', error.message);
        throw error;
    }
}

export async function refineImageWithFixedValue(
    imageBase64: string,
    prompt: string
): Promise<string> {
    try {
        // Check cache first (using a unique key for fixed value)
        const cacheKey = getCacheKey(imageBase64.substring(0, 100), prompt, 5); // 5 represents 0.5 slider value
        const cachedResult = refineCache.get(cacheKey);

        if (cachedResult) {
            console.log('✅ Returning cached refined image with fixed slider value: 0.5');
            return cachedResult;
        }

        console.log('🎨 Refining image with fixed slider value: 0.5');

        // Convert base64 to data URI for appendImageToFormData
        const imageUri = imageBase64.startsWith('data:') ? imageBase64 : `data:image/jpeg;base64,${imageBase64}`;

        // Create FormData for multipart/form-data request
        const formData = new FormData();

        // Add image file using utility that handles web/native compatibility
        await appendImageToFormData(formData, 'file', imageUri, {
            type: 'image/jpeg',
            name: 'image.jpg',
        });

        formData.append('prompt', prompt);
        formData.append('slider_value', 0.5 as any);
        formData.append('num_inference_steps', '10');
        formData.append('seed', '10');

        const response = await axios.post<RefineImageResponse>(
            GENERATE_ENDPOINT2,
            formData,
            {
                timeout: 180000, // 3 minutes timeout
                ...getFormDataAxiosConfig(),
            }
        );

        if (response.data.success && response.data.image_base64) {
            console.log('✅ Image refined successfully');

            // Store in cache
            refineCache.set(cacheKey, response.data.image_base64);
            console.log('💾 Cached refined image with fixed slider value: 0.5');

            return response.data.image_base64;
        } else {
            throw new Error(response.data.error || response.data.message || 'Failed to refine image');
        }
    } catch (error: any) {
        console.error('❌ Image refinement error:', error.message);
        throw error;
    }
}
