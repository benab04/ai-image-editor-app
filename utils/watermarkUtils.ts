import { Platform } from 'react-native';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';

/**
 * Embeds an invisible watermark into an image using LSB (Least Significant Bit) Steganography
 * @param imageUri - The URI of the image (can be file:// or data: URI)
 * @param watermarkText - The text to embed (default: "edited with AI")
 * @returns The URI of the watermarked image
 */
export async function embedWatermark(
  imageUri: string,
  watermarkText: string = 'edited with AI'
): Promise<string> {
  try {
    // On web, return the original image (watermarking not supported on web)
    if (Platform.OS === 'web') {
      return imageUri;
    }

    const FileSystem = require('expo-file-system');
    let processUri = imageUri;

    // If it's a data URI, we need to save it to a temporary file first
    if (imageUri.startsWith('data:')) {
      const base64Data = imageUri.split(',')[1];
      const tempPath = `${FileSystem.cacheDirectory}temp_watermark_${Date.now()}.png`;
      await FileSystem.writeAsStringAsync(tempPath, base64Data, {
        encoding: FileSystem.EncodingType.Base64,
      });
      processUri = tempPath;
    }

    // Ensure the image is in PNG format for pixel manipulation
    const manipulatedImage = await manipulateAsync(
      processUri,
      [],
      { compress: 1, format: SaveFormat.PNG }
    );

    // Read the image as base64
    const imageBase64 = await FileSystem.readAsStringAsync(manipulatedImage.uri, {
      encoding: FileSystem.EncodingType.Base64,
    });

    // Decode base64 to raw bytes
    const imageBytes = base64ToBytes(imageBase64);

    // Embed watermark using LSB steganography
    const watermarkedBytes = embedTextIntoImageBytes(imageBytes, watermarkText);

    // Encode back to base64
    const watermarkedBase64 = bytesToBase64(watermarkedBytes);

    // Save the watermarked image
    const watermarkedPath = `${FileSystem.cacheDirectory}watermarked_${Date.now()}.png`;
    await FileSystem.writeAsStringAsync(watermarkedPath, watermarkedBase64, {
      encoding: FileSystem.EncodingType.Base64,
    });

    // Clean up temp file if we created one
    if (imageUri.startsWith('data:') && processUri !== imageUri) {
      await FileSystem.deleteAsync(processUri, { idempotent: true });
    }

    return watermarkedPath;
  } catch (error) {
    console.error('Error embedding watermark:', error);
    // Return original image if watermarking fails
    return imageUri;
  }
}

/**
 * Embeds text into image bytes using LSB steganography
 * This modifies the least significant bit of each byte to encode the message
 */
function embedTextIntoImageBytes(imageBytes: Uint8Array, text: string): Uint8Array {
  const result = new Uint8Array(imageBytes);

  // Convert text to binary representation
  const textBinary = textToBinary(text);

  // Add a delimiter to mark the end of the message (using null character)
  const delimiter = textToBinary('\0');
  const messageBinary = textBinary + delimiter;

  // Check if we have enough space to embed the message
  // We need at least messageBinary.length bytes in the image
  if (messageBinary.length > result.length) {
    console.warn('Image too small to embed watermark');
    return result;
  }

  // Embed each bit of the message into the LSB of image bytes
  // Skip the first 54 bytes which are typically the PNG header
  const startIndex = 54;

  for (let i = 0; i < messageBinary.length && (startIndex + i) < result.length; i++) {
    const bit = parseInt(messageBinary[i]);
    const byteIndex = startIndex + i;

    // Clear the LSB and set it to the message bit
    result[byteIndex] = (result[byteIndex] & 0xFE) | bit;
  }

  return result;
}

/**
 * Converts text to binary string representation
 */
function textToBinary(text: string): string {
  let binary = '';
  for (let i = 0; i < text.length; i++) {
    const charCode = text.charCodeAt(i);
    // Convert to 8-bit binary
    binary += charCode.toString(2).padStart(8, '0');
  }
  return binary;
}

/**
 * Converts base64 string to Uint8Array
 */
function base64ToBytes(base64: string): Uint8Array {
  // Remove any data URI prefix if present
  const cleanBase64 = base64.replace(/^data:image\/\w+;base64,/, '');

  // Decode base64 to binary string
  const binaryString = atob(cleanBase64);
  const bytes = new Uint8Array(binaryString.length);

  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }

  return bytes;
}

/**
 * Converts Uint8Array to base64 string
 */
function bytesToBase64(bytes: Uint8Array): string {
  let binaryString = '';
  for (let i = 0; i < bytes.length; i++) {
    binaryString += String.fromCharCode(bytes[i]);
  }
  return btoa(binaryString);
}

/**
 * Extracts watermark text from an image (for verification purposes)
 * @param imageUri - The URI of the watermarked image
 * @returns The extracted watermark text, or null if none found
 */
export async function extractWatermark(imageUri: string): Promise<string | null> {
  try {
    // On web, return null (watermarking not supported on web)
    if (Platform.OS === 'web') {
      return null;
    }

    const FileSystem = require('expo-file-system');
    let processUri = imageUri;

    if (imageUri.startsWith('data:')) {
      const base64Data = imageUri.split(',')[1];
      const tempPath = `${FileSystem.cacheDirectory}temp_extract_${Date.now()}.png`;
      await FileSystem.writeAsStringAsync(tempPath, base64Data, {
        encoding: FileSystem.EncodingType.Base64,
      });
      processUri = tempPath;
    }

    const imageBase64 = await FileSystem.readAsStringAsync(processUri, {
      encoding: FileSystem.EncodingType.Base64,
    });

    const imageBytes = base64ToBytes(imageBase64);
    const extractedText = extractTextFromImageBytes(imageBytes);

    // Clean up temp file if we created one
    if (imageUri.startsWith('data:') && processUri !== imageUri) {
      await FileSystem.deleteAsync(processUri, { idempotent: true });
    }

    return extractedText;
  } catch (error) {
    console.error('Error extracting watermark:', error);
    return null;
  }
}

/**
 * Extracts text from image bytes using LSB steganography
 */
function extractTextFromImageBytes(imageBytes: Uint8Array): string | null {
  const startIndex = 54;
  let binaryMessage = '';

  // Extract bits until we find the null terminator
  for (let i = startIndex; i < imageBytes.length; i++) {
    const bit = imageBytes[i] & 1;
    binaryMessage += bit;

    // Check if we have a complete character (8 bits)
    if (binaryMessage.length % 8 === 0) {
      const lastChar = binaryFromText(binaryMessage.slice(-8));
      // Check for null terminator
      if (lastChar === '\0') {
        // Remove the null terminator
        binaryMessage = binaryMessage.slice(0, -8);
        break;
      }
    }

    // Safety limit to prevent infinite loop
    if (binaryMessage.length > 10000) {
      break;
    }
  }

  // Convert binary to text
  const text = binaryFromText(binaryMessage);
  return text || null;
}

/**
 * Converts binary string to text
 */
function binaryFromText(binary: string): string {
  let text = '';
  for (let i = 0; i < binary.length; i += 8) {
    const byte = binary.substr(i, 8);
    if (byte.length === 8) {
      text += String.fromCharCode(parseInt(byte, 2));
    }
  }
  return text;
}
