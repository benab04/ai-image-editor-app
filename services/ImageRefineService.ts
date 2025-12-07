import axios from 'axios';
import toast from 'react-hot-toast';
import { appendImageToFormData, getFormDataAxiosConfig } from '../utils/formDataUtils';
import { getCanvasSessionId, getOrCreateSessionId } from '../utils/sessionUtils';

const API_BASE = process.env.EXPO_PUBLIC_ADOBE_API_BASE;
const GENERATE_ENDPOINT = `${API_BASE}/generate`;
const GENERATE_ENDPOINT2 = `${API_BASE}/generate`;
const DECOMPOSE_AND_GENERATE_ENDPOINT = `${API_BASE}/decompose_and_generate`;
const GENERATE_WITH_STRENGTHS_ENDPOINT = `${API_BASE}/generate_with_strengths`;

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
                timeout: 300000, // 5 minutes timeout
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
                timeout: 300000, // 5 minutes timeout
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
        
        // Show network errors in toast
        if (error.code === 'ERR_NETWORK' || 
            error.code === 'ERR_NETWORK_CHANGED' ||
            error.message?.includes('Network Error') ||
            error.message?.includes('ERR_NETWORK_CHANGED') ||
            error.message?.includes('net::ERR_NETWORK_CHANGED') ||
            error.request) {
            toast.error('Network error. Please try again.');
        }
        
        throw error;
    }
}

/**
 * Decompose and generate endpoint
 * Input: file (img), prompt (string), slider_value (number), session_id (string)
 * Output: message at status 200 (don't show as toast)
 */
export async function decomposeAndGenerate(
    imageUri: string,
    prompt: string,
    sliderValue: number,
    sessionId?: string
): Promise<string> {
    try {
        // Use provided session ID, or get canvas session ID, or fallback to general session ID
        const finalSessionId = sessionId || await getCanvasSessionId() || await getOrCreateSessionId();

        console.log('🎨 Decomposing and generating with slider value:', sliderValue);

        // Create FormData for multipart/form-data request
        const formData = new FormData();

        // Add image file using utility that handles web/native compatibility
        await appendImageToFormData(formData, 'file', imageUri, {
            type: 'image/jpeg',
            name: 'image.jpg',
        });

        formData.append('prompt', prompt);
        formData.append('slider_value', sliderValue as any);
        formData.append('session_id', finalSessionId);

        const response = await axios.post<{ message: string }>(
            DECOMPOSE_AND_GENERATE_ENDPOINT,
            formData,
            {
                timeout: 300000, // 5 minutes timeout
                ...getFormDataAxiosConfig(),
            }
        );

        if (response.status === 200 && response.data.message) {
            console.log('✅ Decompose and generate successful:', response.data.message);
            // Return message but don't show as toast (as per user request)
            return response.data.message;
        } else {
            throw new Error('Failed to decompose and generate');
        }
    } catch (error: any) {
        console.error('❌ Decompose and generate error:', error.message);
        
        // Show network errors in toast
        if (error.code === 'ERR_NETWORK' || 
            error.code === 'ERR_NETWORK_CHANGED' ||
            error.message?.includes('Network Error') ||
            error.message?.includes('ERR_NETWORK_CHANGED') ||
            error.message?.includes('net::ERR_NETWORK_CHANGED') ||
            error.request) {
            toast.error('Network error. Please try again.');
        }
        
        throw error;
    }
}

/**
 * Generate with strengths endpoint
 * Input: file (string), prompts (string), session_id, strengths (string)
 * Output: image_base64
 */
export async function generateWithStrengths(
    imageUri: string,
    prompts: string,
    strengths: string,
    sessionId?: string
): Promise<string> {
    try {
        // Use provided session ID, or get canvas session ID, or fallback to general session ID
        const finalSessionId = sessionId || await getCanvasSessionId() || await getOrCreateSessionId();

        console.log('🎨 Generating with strengths');

        // Create FormData for multipart/form-data request
        const formData = new FormData();

        // Add image file using utility that handles web/native compatibility
        await appendImageToFormData(formData, 'file', imageUri, {
            type: 'image/jpeg',
            name: 'image.jpg',
        });

        formData.append('prompts', prompts);
        formData.append('session_id', finalSessionId);
        formData.append('strengths', strengths);

        const response = await axios.post<{ image_base64: string }>(
            GENERATE_WITH_STRENGTHS_ENDPOINT,
            formData,
            {
                timeout: 300000, // 5 minutes timeout
                ...getFormDataAxiosConfig(),
            }
        );

        if (response.data.image_base64) {
            console.log('✅ Generate with strengths successful');
            return response.data.image_base64;
        } else {
            throw new Error('Failed to generate with strengths - no image_base64 in response');
        }
    } catch (error: any) {
        console.error('❌ Generate with strengths error:', error.message);
        
        // Show network errors in toast
        if (error.code === 'ERR_NETWORK' || 
            error.code === 'ERR_NETWORK_CHANGED' ||
            error.message?.includes('Network Error') ||
            error.message?.includes('ERR_NETWORK_CHANGED') ||
            error.message?.includes('net::ERR_NETWORK_CHANGED') ||
            error.request) {
            toast.error('Network error. Please try again.');
        }
        
        throw error;
    }
}
