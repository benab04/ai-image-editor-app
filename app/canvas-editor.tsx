import CanvasEditor from '../components/Canvas/CanvasEditor';
import { useCanvas } from '../contexts/CanvasContext';

export default function CanvasEditorScreen() {
  const { canvasSize, dimensions } = useCanvas();
  console.log('CanvasEditorScreen - canvasSize:', canvasSize, 'dimensions:', dimensions);
  if (!canvasSize || !dimensions) return null;

  return (
    <CanvasEditor
      canvasSize={canvasSize}
      dimensions={dimensions}
    />
  );
}
