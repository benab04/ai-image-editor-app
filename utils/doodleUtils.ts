import { Platform } from 'react-native';
import { PathData } from '../components/Canvas/DrawingCanvas';

/**
 * Generate doodle-only image from paths (web-compatible)
 * Creates an SVG and converts it to a base64 PNG data URI
 */
export async function generateDoodleOnlyImageWeb(
  paths: PathData[],
  canvasWidth: number,
  canvasHeight: number
): Promise<string> {
  if (Platform.OS !== 'web') {
    throw new Error('generateDoodleOnlyImageWeb should only be called on web');
  }

  // Create SVG string from paths
  const eraserPaths = paths.filter(p => p.isEraser);
  const drawingPaths = paths.filter(p => !p.isEraser);

  let svgContent = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${canvasWidth}" height="${canvasHeight}" viewBox="0 0 ${canvasWidth} ${canvasHeight}">
  <!-- White background -->
  <rect x="0" y="0" width="${canvasWidth}" height="${canvasHeight}" fill="white"/>
  
  <!-- Define mask for eraser -->
  <defs>
    <mask id="doodleEraserMask">
      <rect x="0" y="0" width="${canvasWidth}" height="${canvasHeight}" fill="white"/>
      ${eraserPaths.map((pathData, index) => `
      <path
        d="${pathData.path}"
        stroke="black"
        stroke-width="${pathData.strokeWidth}"
        fill="none"
        stroke-linecap="round"
        stroke-linejoin="round"
      />`).join('')}
    </mask>
  </defs>
  
  <!-- Drawing paths with mask applied -->
  <g mask="url(#doodleEraserMask)">
    ${drawingPaths.map((pathData, index) => `
    <path
      d="${pathData.path}"
      stroke="${pathData.color}"
      stroke-width="${pathData.strokeWidth}"
      fill="none"
      stroke-linecap="round"
      stroke-linejoin="round"
      opacity="${pathData.opacity || 1}"
    />`).join('')}
  </g>
</svg>`;

  // Convert SVG to data URI
  const svgBlob = new Blob([svgContent], { type: 'image/svg+xml;charset=utf-8' });
  const svgUrl = URL.createObjectURL(svgBlob);

  // Create a canvas and draw the SVG
  return new Promise<string>((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = canvasWidth;
        canvas.height = canvasHeight;
        const ctx = canvas.getContext('2d');
        
        if (!ctx) {
          reject(new Error('Failed to get canvas context'));
          return;
        }

        // Draw white background
        ctx.fillStyle = 'white';
        ctx.fillRect(0, 0, canvasWidth, canvasHeight);
        
        // Draw the SVG image
        ctx.drawImage(img, 0, 0, canvasWidth, canvasHeight);
        
        // Convert canvas to base64 data URI
        const dataUri = canvas.toDataURL('image/png');
        
        // Clean up
        URL.revokeObjectURL(svgUrl);
        
        resolve(dataUri);
      } catch (error) {
        URL.revokeObjectURL(svgUrl);
        reject(error);
      }
    };
    
    img.onerror = (error) => {
      URL.revokeObjectURL(svgUrl);
      reject(new Error('Failed to load SVG image'));
    };
    
    img.src = svgUrl;
  });
}
