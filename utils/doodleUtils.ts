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

/**
 * Generate composite image (base image + doodle paths) from paths (web-compatible)
 * Uses SVG compositing with masks to match DrawingCanvas behavior, converting to base64 PNG data URI
 */
export async function generateCompositeImageWeb(
  baseImageUri: string,
  paths: PathData[],
  canvasWidth: number,
  canvasHeight: number
): Promise<string> {
  if (Platform.OS !== 'web') {
    throw new Error('generateCompositeImageWeb should only be called on web');
  }

  // Separate eraser and drawing paths
  const eraserPaths = paths.filter(p => p.isEraser);
  const drawingPaths = paths.filter(p => !p.isEraser);

  // If no paths, just return the base image
  if (paths.length === 0) {
    return new Promise<string>((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = canvasWidth;
        canvas.height = canvasHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Failed to get canvas context'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvasWidth, canvasHeight);
        resolve(canvas.toDataURL('image/png'));
      };
      img.onerror = () => reject(new Error('Failed to load base image'));
      
      if (baseImageUri.startsWith('data:') || baseImageUri.startsWith('blob:') || baseImageUri.startsWith('http')) {
        img.src = baseImageUri;
      } else {
        fetch(baseImageUri)
          .then(r => r.blob())
          .then(b => { img.src = URL.createObjectURL(b); })
          .catch(e => reject(new Error(`Failed to load image: ${e.message}`)));
      }
    });
  }

  // Create SVG string for the doodle overlay (paths with eraser mask)
  let svgContent = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${canvasWidth}" height="${canvasHeight}" viewBox="0 0 ${canvasWidth} ${canvasHeight}">
  <!-- Transparent background -->
  <rect x="0" y="0" width="${canvasWidth}" height="${canvasHeight}" fill="transparent"/>
  
  <!-- Define mask for eraser (same as DoodleOnlyCanvas) -->
  ${eraserPaths.length > 0 ? `
  <defs>
    <mask id="compositeEraserMask">
      <rect x="0" y="0" width="${canvasWidth}" height="${canvasHeight}" fill="white"/>
      ${eraserPaths.map((pathData) => `
      <path
        d="${pathData.path.replace(/"/g, '&quot;')}"
        stroke="black"
        stroke-width="${pathData.strokeWidth}"
        fill="none"
        stroke-linecap="round"
        stroke-linejoin="round"
      />`).join('')}
    </mask>
  </defs>
  ` : ''}
  
  <!-- Drawing paths with mask applied (if eraser exists) -->
  ${eraserPaths.length > 0 ? `<g mask="url(#compositeEraserMask)">` : '<g>'}
    ${drawingPaths.map((pathData) => `
    <path
      d="${pathData.path.replace(/"/g, '&quot;')}"
      stroke="${pathData.color.replace(/"/g, '&quot;')}"
      stroke-width="${pathData.strokeWidth}"
      fill="none"
      stroke-linecap="round"
      stroke-linejoin="round"
      opacity="${pathData.opacity || 1}"
    />`).join('')}
  </g>
</svg>`;

  // Convert SVG to blob URL
  const svgBlob = new Blob([svgContent], { type: 'image/svg+xml;charset=utf-8' });
  const svgUrl = URL.createObjectURL(svgBlob);

  return new Promise<string>((resolve, reject) => {
    // Load base image
    const baseImg = new Image();
    baseImg.crossOrigin = 'anonymous'; // Handle CORS if needed
    
    baseImg.onload = () => {
      // Load SVG overlay
      const overlayImg = new Image();
      overlayImg.crossOrigin = 'anonymous';
      
      overlayImg.onload = () => {
        try {
          // Create canvas
          const canvas = document.createElement('canvas');
          canvas.width = canvasWidth;
          canvas.height = canvasHeight;
          const ctx = canvas.getContext('2d');
          
          if (!ctx) {
            URL.revokeObjectURL(svgUrl);
            reject(new Error('Failed to get canvas context'));
            return;
          }

          // Draw base image first
          ctx.drawImage(baseImg, 0, 0, canvasWidth, canvasHeight);
          
          // Draw doodle overlay on top (paths with eraser mask applied)
          ctx.drawImage(overlayImg, 0, 0, canvasWidth, canvasHeight);
          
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
      
      overlayImg.onerror = (error) => {
        URL.revokeObjectURL(svgUrl);
        reject(new Error('Failed to load SVG overlay'));
      };
      
      overlayImg.src = svgUrl;
    };
    
    baseImg.onerror = (error) => {
      URL.revokeObjectURL(svgUrl);
      reject(new Error('Failed to load base image'));
    };
    
    // Handle different URI types for base image
    if (baseImageUri.startsWith('data:')) {
      baseImg.src = baseImageUri;
    } else if (baseImageUri.startsWith('blob:')) {
      baseImg.src = baseImageUri;
    } else if (baseImageUri.startsWith('http://') || baseImageUri.startsWith('https://')) {
      baseImg.src = baseImageUri;
    } else {
      // For file:// URIs or other types, try to fetch and convert
      fetch(baseImageUri)
        .then(response => {
          if (!response.ok) throw new Error(`HTTP ${response.status}`);
          return response.blob();
        })
        .then(blob => {
          const url = URL.createObjectURL(blob);
          baseImg.src = url;
        })
        .catch(error => {
          URL.revokeObjectURL(svgUrl);
          reject(new Error(`Failed to load image from URI: ${baseImageUri.substring(0, 50)} - ${error.message}`));
        });
    }
  });
}
