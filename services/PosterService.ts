import axios from 'axios';

// const API_BASE = 'http://13.203.222.194';
const API_BASE = "https://rohan-iiciitkgp--adobe-unified-backend-lite-fastapi-entrypoint.modal.run/api/v1/poster"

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
    questions: MCQQuestion[];
    message: string;
    hint: string;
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
}

export class PosterService {
    /**
     * Step 1: Upload image and get MCQ preference questions
     */
    static async uploadImageAndGetQuestions(
        imageUri: string,
        prompt: string,
        referenceImageUri?: string | null
    ): Promise<{ success: boolean; data?: GenerateResponse; errorMessage?: string }> {
        try {
            console.log('📤 Uploading image to poster API...');

            // Create form data
            const formData = new FormData();

            // Add image as blob
            const imageBlob = {
                uri: imageUri,
                type: 'image/jpeg',
                name: 'image.jpg',
            } as any;

            formData.append('file', imageBlob);
            formData.append('prompt', prompt);

            // Add optional reference image if provided
            if (referenceImageUri) {
                const referenceImageBlob = {
                    uri: referenceImageUri,
                    type: 'image/jpeg',
                    name: 'reference_image.jpg',
                } as any;
                formData.append('reference_image', referenceImageBlob);
                console.log('📤 Added reference image to poster request');
            }

            console.log('📤 Sending request to /generate endpoint...');

            const response = await axios.post(`${API_BASE}/generate`, formData, {
            // const response = await axios.post(`${API_BASE}/api/v1/poster/generate`, formData, {
                headers: {
                    'Content-Type': 'multipart/form-data',
                },
                timeout: 300000, // 5 minutes
            });
            console.log(response.data);
            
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
                errorMessage = error.response.data?.detail || error.response.data?.message || errorMessage;
            } else if (error.request) {
                errorMessage = 'No response from server. Please check your connection.';
            } else {
                errorMessage = error.message || errorMessage;
            }

            return {
                success: false,
                errorMessage,
            };
        }
    }

    /**
     * Step 2: Submit MCQ answers and get result (could be image or more questions)
     * Format: "1-A, 2-B, 3-C, 4-A, 5-B, 6-A"
     * Uses the order of questions from the API response to format answers correctly
     */
    static async submitAnswers(
        sessionId: string,
        answers: Record<string, string>, // e.g., { "q1": "A", "q2": "B", ... }
        questions?: { id: string }[] // Optional: questions array to maintain order
    ): Promise<FinalImageResponse> {
        try {
            console.log('📤 Submitting MCQ answers...');

            // Format answers as "1-A, 2-B, 3-C..."
            // If questions array is provided, use its order; otherwise sort by ID
            let formattedAnswers: string;
            if (questions && questions.length > 0) {
                // Use question order from API response
                formattedAnswers = questions
                    .map((q, index) => {
                        const answer = answers[q.id];
                        return answer ? `${index + 1}-${answer}` : null;
                    })
                    .filter(Boolean)
                    .join(', ');
            } else {
                // Fallback: sort by question ID
                formattedAnswers = Object.entries(answers)
                    .sort(([keyA], [keyB]) => keyA.localeCompare(keyB))
                    .map(([questionId, answer], index) => `${index + 1}-${answer}`)
                    .join(', ');
            }

            console.log('📝 Formatted answers:', formattedAnswers);
            console.log('📝 Session ID:', sessionId);

            const payload = {
                answer: formattedAnswers,
                session_id: sessionId,
            };

            console.log('📤 Sending payload to /generate/answers:', payload);

            const response = await axios.post(
                `${API_BASE}/generate/answers`,
                // `${API_BASE}/api/v1/poster/generate/answers`,
                payload,
                {
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    timeout: 300000, // 5 minutes for image generation
                }
            );

            console.log('✅ Received response:', response.data);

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

            return {
                success: false,
                errorMessage,
                hasFollowUpQuestions: false,
            };
        }
    }
}
