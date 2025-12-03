import axios from 'axios';

const BASE = 'https://keshaventerprises0039--sam3-segment-anything-fastapi-app.modal.run';
const CREATE_MASKS_ENDPOINT = `${BASE}/create-masks`;

// Track failed images to prevent repeated calls
const failedImagesCache = new Map<string, number>(); // imageHash -> attemptCount
const MAX_RETRIES = 2;

export interface CreateMasksRequest {
    image_base64: string;
    points_per_batch?: number;
}

export interface MaskObject {
    mask_id: number;
    mask_base64: string;
    area: number;
    bbox: number[];
    centroid: number[];
    percentage_of_image: number;
}

export interface CreateMasksResponse {
    session_id: string;
    total_masks: number;
    image_size: any;
    masks: (string | MaskObject)[]; // Can be either base64 strings or mask objects
}

// Generate a simple hash for the image to track it
function getImageHash(imageBase64: string): string {
    const cleanBase64 = imageBase64.startsWith('data:') ? imageBase64.split(',')[1] : imageBase64;
    // Use first 100 chars + length as a simple hash
    return `${cleanBase64.substring(0, 100)}_${cleanBase64.length}`;
}

// Clear failed cache when image changes (call this from context)
export function clearFailedImageCache() {
    failedImagesCache.clear();
    console.log('🗑️ SAM failed images cache cleared');
}

export async function createMasks(imageBase64: string, pointsPerBatch = 64): Promise<CreateMasksResponse> {
    const imageHash = getImageHash(imageBase64);

    // Check if this image has already failed MAX_RETRIES times
    const attemptCount = failedImagesCache.get(imageHash) || 0;
    if (attemptCount >= MAX_RETRIES) {
        console.log(`⛔ SAM API skipped - image already failed ${MAX_RETRIES} times. Change the image to retry.`);
        throw new Error(`SAM API failed ${MAX_RETRIES} times for this image. Please change the image to retry.`);
    }

    try {
        console.log(`🎯 Hitting SAM /create-masks API... (Attempt ${attemptCount + 1}/${MAX_RETRIES})`);
        console.log('📊 Points per batch:', pointsPerBatch);
        console.log('🖼️ Image base64 length:', imageBase64.length);
        console.log('🔗 Endpoint:', CREATE_MASKS_ENDPOINT);

        // Check if image starts with data URI prefix
        const hasDataPrefix = imageBase64.startsWith('data:');
        console.log('🏷️ Image has data URI prefix:', hasDataPrefix);

        // Strip data URI prefix if present
        let cleanBase64 = imageBase64;
        if (hasDataPrefix) {
            const base64Data = imageBase64.split(',')[1];
            if (base64Data) {
                cleanBase64 = base64Data;
                console.log('✂️ Stripped data URI prefix, new length:', cleanBase64.length);
            }
        }

        const payload: CreateMasksRequest = {
            image_base64: cleanBase64,
            points_per_batch: pointsPerBatch,
        } as any;

        console.log('📤 Sending request to SAM API...');
        const resp = await axios.post<CreateMasksResponse>(CREATE_MASKS_ENDPOINT, payload, {
            headers: { 'Content-Type': 'application/json' },
            timeout: 120000,
        });

        console.log('✅ SAM /create-masks SUCCESS');
        console.log('📦 Response:', {
            session_id: resp.data.session_id,
            total_masks: resp.data.total_masks,
            image_size: resp.data.image_size,
            masks_count: resp.data.masks?.length || 0
        });

        // Clear the failed count on success
        if (failedImagesCache.has(imageHash)) {
            failedImagesCache.delete(imageHash);
            console.log('✅ Cleared failed attempts for this image');
        }

        return resp.data;
    } catch (err: any) {
        // Increment attempt count for this image
        const newAttemptCount = attemptCount + 1;
        failedImagesCache.set(imageHash, newAttemptCount);

        // Only log detailed errors for non-404 errors or if it's the last retry
        const is404 = err?.response?.status === 404;

        if (!is404 || newAttemptCount >= MAX_RETRIES) {
            console.error(`❌ SAM /create-masks ERROR (Attempt ${newAttemptCount}/${MAX_RETRIES}):`, err?.message || err);

            if (!is404) {
                console.error('🔍 Error details:', {
                    code: err?.code,
                    errno: err?.errno,
                    syscall: err?.syscall,
                    isAxiosError: err?.isAxiosError,
                    hasResponse: !!err?.response,
                    hasRequest: !!err?.request
                });

                if (err?.response) {
                    console.error('📋 Error Response:', {
                        status: err.response.status,
                        statusText: err.response.statusText,
                        data: err.response.data
                    });
                } else if (err?.request) {
                    console.error('📡 Request made but no response received');
                    console.error('Request details:', typeof err.request === 'object' ? 'Request object exists' : err.request);
                }
            }
        } else {
            // For 404, just log once as info
            console.log('ℹ️ SAM service unavailable (404), will retry if image changes');
        }

        if (newAttemptCount >= MAX_RETRIES) {
            console.error(`🚫 Maximum retry attempts (${MAX_RETRIES}) reached for this image. Change the image to retry.`);
        }

        throw err;
    }
}
