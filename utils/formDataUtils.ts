import { Platform } from 'react-native';

/**
 * Convert a URI to a format that works in FormData for both web and native
 * On web: Converts URI to File/Blob
 * On native: Uses React Native FormData format with URI
 */
export async function prepareFormDataFile(
  uri: string,
  fieldName: string,
  options?: {
    type?: string;
    name?: string;
  }
): Promise<any> {
  const type = options?.type || 'image/jpeg';
  const name = options?.name || `${fieldName}.jpg`;

  if (Platform.OS === 'web') {
    // On web, we need to convert URI to a File/Blob
    try {
      let blob: Blob;
      
      // If it's a data URI, convert directly
      if (uri.startsWith('data:')) {
        console.log('📤 Converting data URI to File for web FormData...');
        const response = await fetch(uri);
        blob = await response.blob();
      } else if (uri.startsWith('blob:')) {
        // Blob URIs (common on Expo Web) - fetch them directly
        console.log('📤 Converting blob URI to File for web FormData...');
        const response = await fetch(uri);
        blob = await response.blob();
      } else if (uri.startsWith('file://')) {
        // For file:// URIs on web, we cannot access them directly
        // They need to be converted to data URI or blob URI first
        console.warn('⚠️ file:// URI on web - cannot use directly.');
        throw new Error('file:// URIs are not accessible on web. Images from gallery need to be converted to data URI or blob URI format.');
      } else if (uri.startsWith('http://') || uri.startsWith('https://')) {
        // Remote URL - fetch it
        console.log('📤 Fetching remote URL for web FormData...');
        const response = await fetch(uri);
        blob = await response.blob();
      } else {
        throw new Error(`Unsupported URI format: ${uri.substring(0, 50)}`);
      }
      
      // Create File object for web FormData
      console.log(`✅ Created File object for web: ${name} (${type}, ${blob.size} bytes)`);
      return new File([blob], name, { type });
    } catch (error) {
      console.error('Error preparing file for web FormData:', error);
      throw error;
    }
  } else {
    // On native (iOS/Android), use React Native FormData format with file URI directly
    console.log(`✅ Using native FormData format: ${uri.substring(0, 50)}...`);
    return {
      uri,
      type,
      name,
    } as any;
  }
}

/**
 * Append an image file to FormData in a way that works on both web and native
 * This ensures proper multipart/form-data format for the server
 */
export async function appendImageToFormData(
  formData: FormData,
  fieldName: string,
  uri: string,
  options?: {
    type?: string;
    name?: string;
  }
): Promise<void> {
  const fileFormat = await prepareFormDataFile(uri, fieldName, options);
  formData.append(fieldName, fileFormat);
}

/**
 * Create axios config that properly handles FormData without manual Content-Type header
 * This is crucial to avoid 422 errors - axios must set the boundary automatically
 */
export function getFormDataAxiosConfig(additionalHeaders: Record<string, string> = {}) {
  return {
    headers: {
      ...additionalHeaders,
      // DO NOT set 'Content-Type' here - axios will set it with boundary automatically
    },
    transformRequest: (data: any, headers: any) => {
      // Remove any Content-Type header that might interfere
      // Axios will automatically set: Content-Type: multipart/form-data; boundary=----WebKitFormBoundary...
      delete headers['Content-Type'];
      return data;
    }
  };
}
