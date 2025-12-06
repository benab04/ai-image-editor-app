import axios from 'axios';
import toast from 'react-hot-toast';
import { appendImageToFormData, getFormDataAxiosConfig } from '../utils/formDataUtils';

const API_BASE = process.env.EXPO_PUBLIC_ADOBE_API_BASE;
const MIN_REQUEST_INTERVAL = 2000; // 2 seconds between requests
const API_TIMEOUT = 300000; // 5 minutes

// Rate limiting tracker for each endpoint
let lastRequestTimes: Record<string, number> = {
    generate: 0,
    submitAnswers: 0,
    textDecision: 0,
    textOverlay: 0,
};

/**
 * Check if enough time has passed since last request to this endpoint
 */
function checkRateLimit(endpoint: string): void {
    const now = Date.now();
    const lastTime = lastRequestTimes[endpoint] || 0;
    const timeSinceLastRequest = now - lastTime;

    if (timeSinceLastRequest < MIN_REQUEST_INTERVAL) {
        // Rate limit: wait before next request
        // waitTime is calculated but not used (could be used for user feedback)
    }

    lastRequestTimes[endpoint] = now;
}

export interface MCQOption {
    key: string;
    value: string;
    effect: string;
}

export interface MCQQuestion {
    id: string;
    category: string;
    priority: string;
    question: string;
    options: MCQOption[];
}

export interface GenerateResponse {
    session_id: string;
    follow_up_questions?: MCQQuestion[];
    questions?: MCQQuestion[]; // API may return 'questions' instead of 'follow_up_questions'
    image_base64?: string;
    text_question?: {
        additionalProp1: any;
    };
    message: string;
    stage?: string;
}

export interface SubmitAnswersResponse {
    stage: string;
    image_base64?: string;
    text_question?: {
        additionalProp1: any;
    };
    follow_up_questions: MCQQuestion[];
    message: string;
}

export interface FinalImageResponse {
    image_url?: string;
    generated_image_base64?: string;
    hasFollowUpQuestions: boolean;
    followUpQuestions?: MCQQuestion[];
    sessionId?: string;
    success: boolean;
    errorMessage?: string;
    stage?: string;
    message?: string;
    text_question?: {
        category: string;
        id: string;
        options: string[];
        question: string;
    };
}

export interface TextDecisionResponse {
    success: boolean;
    needs_more_info?: boolean;
    questions?: MCQQuestion[];
    workflow_type?: string;
    message?: string;
    errorMessage?: string;
}

export interface TextOverlayResponse {
    success: boolean;
    image_base64?: string;
    text_overlay?: {
        additionalProp1: any;
    };
    message?: string;
    errorMessage?: string;
}

export class PosterService {
    /**
     * Upload image and get questions
     * @param mainImageUri - The image imported by the plus button (required, sent as 'file')
     * @param prompt - Description of what you want
     * @param canvasImageUri - The canvas size/image chosen by the user (optional, sent as 'reference_image')
     */
    static async uploadImageAndGetQuestions(
        mainImageUri: string, // Image from plus button (required)
        prompt: string,
        canvasImageUri?: string | null // Canvas image (optional)
    ): Promise<{ success: boolean; data?: GenerateResponse; errorMessage?: string }> {
        try {
            console.log('📤 Uploading image to poster API...');
            
            // Validate API base URL
            if (!API_BASE) {
                throw new Error('API_BASE is not configured. Set EXPO_PUBLIC_ADOBE_API_BASE environment variable.');
            }
            
            const formData = new FormData();
            
            // Main image (from plus button) - sent as 'file' (required)
            console.log('📤 Preparing main image (file) for FormData...');
            await appendImageToFormData(formData, 'file', mainImageUri, {
                type: 'image/jpeg',
                name: 'image.jpg',
            });
            
            formData.append('prompt', prompt);
            
            // Canvas image - sent as 'reference_image' (optional)
            if (canvasImageUri) {
                console.log('📤 Preparing canvas image (reference_image) for FormData...');
                await appendImageToFormData(formData, 'reference_image', canvasImageUri, {
                    type: 'image/jpeg',
                    name: 'reference_image.jpg',
                });
                console.log('📤 Added canvas image as reference_image to poster request');
            }
            
            console.log('📤 Sending request to /api/v1/poster/generate endpoint...');
            
            // Use utility config to avoid manual Content-Type header (causes 422 errors)
            const response = await axios.post(`${API_BASE}/api/v1/poster/generate`, formData, {
                timeout: API_TIMEOUT,
                ...getFormDataAxiosConfig(),
            });
            console.log('✅ Received MCQ questions:', response.data);
            return {
                success: true,
                data: response.data as GenerateResponse,
            };
        } catch (error: any) {
            console.error('❌ Error uploading image:', error);

            let errorMessage = 'Failed to upload image and get questions.';

            if (error.response) {
                console.error('Response error:', error.response.data);
                const responseData = error.response.data;
                
                // Handle Pydantic validation errors (array of error objects)
                if (Array.isArray(responseData?.detail)) {
                    const validationErrors = responseData.detail
                        .map((err: any) => {
                            // Extract meaningful error message from validation error object
                            if (typeof err === 'object' && err.msg) {
                                const loc = Array.isArray(err.loc) ? err.loc.join('.') : '';
                                return `${loc ? loc + ': ' : ''}${err.msg}`;
                            }
                            return typeof err === 'string' ? err : JSON.stringify(err);
                        })
                        .join('; ');
                    errorMessage = `Validation error: ${validationErrors}`;
                } else if (responseData?.detail) {
                    // Single detail error (could be string or object)
                    if (typeof responseData.detail === 'string') {
                        errorMessage = responseData.detail;
                    } else if (typeof responseData.detail === 'object' && responseData.detail.msg) {
                        errorMessage = responseData.detail.msg;
                    } else {
                        errorMessage = JSON.stringify(responseData.detail);
                    }
                } else if (responseData?.message) {
                    errorMessage = typeof responseData.message === 'string' 
                        ? responseData.message 
                        : JSON.stringify(responseData.message);
                }
            } else if (error.request) {
                errorMessage = 'No response from server. Please check your connection.';
            } else {
                errorMessage = error.message || errorMessage;
            }

            // Show network errors in toast
            if (error.code === 'ERR_NETWORK' || error.message?.includes('Network Error') || error.request) {
                toast.error('Network error. Please try again.');
            }

            return {
                success: false,
                errorMessage: String(errorMessage), // Ensure it's always a string
            };
        }
    }

    /**
     * Step 2: Submit answers to descriptive questions
     * Format: Array of {id, answer} objects as shown in API documentation
     */
    static async submitAnswers(
        sessionId: string,
        answers: { id: string; answer: string }[] // Array of {id, answer} objects
    ): Promise<FinalImageResponse> {
        try {
            // Check rate limit
            checkRateLimit('submitAnswers');

            console.log('📤 Submitting answers to descriptive questions...');

            console.log('📝 Answers:', JSON.stringify(answers, null, 2));
            console.log('📝 Session ID:', sessionId);

            const payload = {
                answer: answers,
                session_id: sessionId,
            };

            // console.log('📤 Sending payload to /generate/answers:', payload);

            const response = await axios.post(
                // `${API_BASE}/generate/answers`,
                `${API_BASE}/api/v1/poster/generate/answers`,
                payload,
                {
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    timeout: API_TIMEOUT,
                }
            );

            console.log('✅ Received response of the questions answered :', response.data);

            const data: SubmitAnswersResponse = response.data;

            // Check if there are follow-up questions
            if (data.follow_up_questions && data.follow_up_questions.length > 0) {
                console.log('🔄 Received follow-up questions:', data.follow_up_questions.length);
                return {
                    success: true,
                    hasFollowUpQuestions: true,
                    followUpQuestions: data.follow_up_questions,
                    sessionId: sessionId, // Keep the same session ID
                };
            }

            // Check if response contains image data
            if (data.image_base64 && data.image_base64.trim() !== '') {
                console.log('🖼️ Received image base64 from API');

                // Convert base64 to data URI for display
                let imageBase64 = data.image_base64;

                // If it doesn't start with data:, add the prefix
                if (!imageBase64.startsWith('data:')) {
                    imageBase64 = `data:image/png;base64,${imageBase64}`;
                }

                console.log('✅ Image converted to data URI');

                // Check if there's a text_question (text overlay stage)
                if (data.stage === 'text_question' && data.text_question) {
                    console.log('📝 Text overlay question received');
                    return {
                        success: true,
                        generated_image_base64: imageBase64,
                        hasFollowUpQuestions: false,
                        stage: data.stage,
                        message: data.message,
                        text_question: data.text_question as any,
                    };
                }

                return {
                    success: true,
                    generated_image_base64: imageBase64,
                    hasFollowUpQuestions: false,
                };
            }

            return {
                success: false,
                errorMessage: 'No image data or follow-up questions in response',
                hasFollowUpQuestions: false,
            };
        } catch (error: any) {
            console.error('❌ Error submitting answers:', error);

            let errorMessage = 'Failed to generate poster.';

            if (error.response) {
                console.error('Response error:', error.response.data);
                errorMessage = error.response.data?.detail || error.response.data?.message || errorMessage;
            } else if (error.request) {
                errorMessage = 'No response from server. Please check your connection.';
            } else {
                errorMessage = error.message || errorMessage;
            }

            // Show network errors in toast
            if (error.code === 'ERR_NETWORK' || error.message?.includes('Network Error') || error.request) {
                toast.error('Network error. Please try again.');
            }

            return {
                success: false,
                errorMessage,
                hasFollowUpQuestions: false,
            };
        }
    }

    /**
     * Step 3: Handle text decision (user chooses to add text or not)
     */
    static async handleTextDecision(
        answer: string,
        sessionId: string
    ): Promise<TextDecisionResponse> {
        try {
            // Check rate limit
            checkRateLimit('textDecision');

            console.log('📤 Sending text decision...');

            const payload = {
                answer: answer, // "A" for yes, "B" for no
                session_id: sessionId,
            };

            console.log('📤 Payload:', payload);

            const response = await axios.post(
                `${API_BASE}/api/v1/poster/generate/text`,
                payload,
                {
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    timeout: API_TIMEOUT,
                }
            );

            console.log('✅ Text decision response /generate/text:', response.data);

            const data = response.data;

            // If user chose to add text and received more questions
            if (data.needs_more_info && data.questions) {
                return {
                    success: true,
                    needs_more_info: true,
                    questions: data.questions,
                    workflow_type: data.workflow_type,
                    message: data.message,
                };
            }

            return {
                success: true,
                needs_more_info: false,
                message: data.message || 'Text decision processed',
            };
        } catch (error: any) {
            console.error('❌ Error in text decision:', error);

            let errorMessage = 'Failed to process text decision.';

            if (error.response) {
                console.error('Response error:', error.response.data);
                errorMessage = error.response.data?.detail || error.response.data?.message || errorMessage;
            } else if (error.request) {
                errorMessage = 'No response from server. Please check your connection.';
            } else {
                errorMessage = error.message || errorMessage;
            }

            // Show network errors in toast
            if (error.code === 'ERR_NETWORK' || error.message?.includes('Network Error') || error.request) {
                toast.error('Network error. Please try again.');
            }

            return {
                success: false,
                errorMessage,
            };
        }
    }

    /**
     * Step 4: Submit text overlay preferences and apply text
     */
    static async applyTextOverlay(
        answers: Record<string, string>,
        sessionId: string,
        questions?: { id: string }[]
    ): Promise<TextOverlayResponse> {
        try {
            // Check rate limit
            checkRateLimit('textOverlay');

            console.log('📤 Applying text overlay...');
            console.log('📋 Raw answers:', answers);
            console.log('📋 Questions:', questions);

            // Format answers as "1-A, 2-B, 3-C..." or "1-Custom Text, 2-Another Text..."
            let formattedAnswers: string;
            if (questions && questions.length > 0) {
                formattedAnswers = questions
                    .map((q, index) => {
                        const answer = answers[q.id];
                        console.log(`  Q${index + 1} (${q.id}): answer = "${answer}"`);
                        return answer ? `${index + 1}-${answer}` : null;
                    })
                    .filter(Boolean)
                    .join(', ');
            } else {
                formattedAnswers = Object.entries(answers)
                    .sort(([keyA], [keyB]) => keyA.localeCompare(keyB))
                    .map(([questionId, answer], index) => `${index + 1}-${answer}`)
                    .join(', ');
            }

            console.log('📤 Formatted answers for API:', formattedAnswers);

            const payload = {
                answer: formattedAnswers,
                session_id: sessionId,
            };

            console.log('📤 Text overlay payload:', payload);

            const response = await axios.post(
                // `${API_BASE}/generate/text/apply`,
                `${API_BASE}/api/v1/poster/generate/text/apply`,
                payload,
                {
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    timeout: API_TIMEOUT,
                }
            );

            console.log('✅ Text overlay response: /generate/text/apply', response.data);

            const data = response.data;

            if (data.image_base64) {
                let imageBase64 = data.image_base64;
                if (!imageBase64.startsWith('data:')) {
                    imageBase64 = `data:image/png;base64,${imageBase64}`;
                }

                return {
                    success: true,
                    image_base64: imageBase64,
                    text_overlay: data.text_overlay,
                    message: data.message,
                };
            }

            return {
                success: false,
                errorMessage: 'No image data in text overlay response',
            };
        } catch (error: any) {
            console.error('❌ Error applying text overlay:', error);

            let errorMessage = 'Failed to apply text overlay.';

            if (error.response) {
                console.error('Response error:', error.response.data);
                errorMessage = error.response.data?.detail || error.response.data?.message || errorMessage;
            } else if (error.request) {
                errorMessage = 'No response from server. Please check your connection.';
            } else {
                errorMessage = error.message || errorMessage;
            }

            // Show network errors in toast
            if (error.code === 'ERR_NETWORK' || error.message?.includes('Network Error') || error.request) {
                toast.error('Network error. Please try again.');
            }

            return {
                success: false,
                errorMessage,
            };
        }
    }
}
