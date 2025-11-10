import React, { useState, useRef, useEffect } from 'react';
import type { Panel, StyleGuide, Speech } from '../types';
import { DownloadIcon } from './Icons';

interface ComicStitcherProps {
  panels: Panel[];
  panelImages: { [panelId: number]: string };
  styleGuide: StyleGuide;
}

// --- Canvas Drawing Helpers ---

const calculateCoverSourceRect = (sw: number, sh: number, dw: number, dh: number) => {
    const sAR = sw / sh;
    const dAR = dw / dh;
    let sx = 0, sy = 0, sWidth = sw, sHeight = sh;

    if (sAR > dAR) {
      sWidth = sh * dAR;
      sx = (sw - sWidth) / 2;
    } else if (sAR < dAR) {
      sHeight = sw / dAR;
      sy = (sh - sHeight) / 2;
    }
    return { sx, sy, sWidth, sHeight };
};

const ComicStitcher: React.FC<ComicStitcherProps> = ({ panels, panelImages, styleGuide }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [columns, setColumns] = useState(2);
  const [gutter, setGutter] = useState(32);
  const [margin, setMargin] = useState(48);
  const [outputWidth, setOutputWidth] = useState(2400);
  const [renderedDataUrl, setRenderedDataUrl] = useState<string | null>(null);

  const draw = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const loadedImages = await Promise.all(
      panels.map(panel => new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = reject;
        img.src = panelImages[panel.id];
      }))
    );
    
    const n = loadedImages.length;
    const cols = Math.max(1, Math.min(columns, n));
    const rows = Math.ceil(n / cols);
    
    const [w, h] = styleGuide.panel_ratio.split(':').map(Number);
    const ratio = w / h;

    const innerW = outputWidth - (margin * 2) - (gutter * (cols - 1));
    const slotW = Math.floor(innerW / cols);
    const slotH = Math.floor(slotW / ratio);
    
    const outH = (margin * 2) + (rows * slotH) + (gutter * (rows - 1));
    canvas.width = outputWidth;
    canvas.height = outH;

    // --- Main Drawing ---
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, outputWidth, outH);

    // Draw Panels
    for (let i = 0; i < n; i++) {
      const panel = panels[i];
      const r = Math.floor(i / cols);
      const c = i % cols;
      const x = margin + c * (slotW + gutter);
      const y = margin + r * (slotH + gutter);
      
      // Draw Image
      const img = loadedImages[i];
      const { sx, sy, sWidth, sHeight } = calculateCoverSourceRect(img.width, img.height, slotW, slotH);
      ctx.drawImage(img, sx, sy, sWidth, sHeight, x, y, slotW, slotH);
      
      // --- Draw Text Overlays ---
      const PADDING = slotW * 0.03;

      // Draw Caption
      if (panel.caption) {
        const FONT_SIZE = slotH * 0.05;
        const CAPTION_HEIGHT = FONT_SIZE * 1.5;
        ctx.fillStyle = 'rgba(250, 204, 21, 0.9)'; // yellow-400 with opacity
        ctx.fillRect(x + PADDING, y + PADDING, slotW - PADDING * 2, CAPTION_HEIGHT);

        ctx.fillStyle = '#000000';
        ctx.font = `bold ${FONT_SIZE * 0.7}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(panel.caption.toUpperCase(), x + slotW / 2, y + PADDING + CAPTION_HEIGHT / 2);
      }
      
      // Speech bubbles are now rendered into the image, so we don't draw them here.
    }
    
    setRenderedDataUrl(canvas.toDataURL('image/png'));
  };

  useEffect(() => {
    draw();
  }, [panels, panelImages, columns, gutter, margin, outputWidth]);

  return (
    <div className="bg-surface p-6 rounded-2xl border border-border space-y-6 shadow-soft-lg">
      <h2 className="text-2xl font-bold text-center font-display">Stitch & Export Comic</h2>
      
      {/* --- Controls --- */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div>
          <label htmlFor="columns" className="block text-sm font-medium text-text-muted mb-1">Columns</label>
          <input id="columns" type="number" value={columns} onChange={e => setColumns(Number(e.target.value))} min="1" max={panels.length} className="w-full bg-bkg border border-border rounded-lg p-2" />
        </div>
        <div>
          <label htmlFor="gutter" className="block text-sm font-medium text-text-muted mb-1">Gutter (px)</label>
          <input id="gutter" type="number" value={gutter} onChange={e => setGutter(Number(e.target.value))} min="0" className="w-full bg-bkg border border-border rounded-lg p-2" />
        </div>
        <div>
          <label htmlFor="margin" className="block text-sm font-medium text-text-muted mb-1">Margin (px)</label>
          <input id="margin" type="number" value={margin} onChange={e => setMargin(Number(e.target.value))} min="0" className="w-full bg-bkg border border-border rounded-lg p-2" />
        </div>
        <div>
          <label htmlFor="outputWidth" className="block text-sm font-medium text-text-muted mb-1">Width (px)</label>
          <input id="outputWidth" type="number" value={outputWidth} onChange={e => setOutputWidth(Number(e.target.value))} min="500" step="100" className="w-full bg-bkg border border-border rounded-lg p-2" />
        </div>
      </div>

      <div className="flex justify-center">
         <a 
            href={renderedDataUrl || '#'}
            download={`panelforge_comic_${Date.now()}.png`}
            className={`btn-primary flex items-center gap-2 px-6 py-3 border border-transparent text-base font-medium rounded-md text-white transition duration-200 ${!renderedDataUrl ? 'opacity-50 cursor-not-allowed' : ''}`}
            onClick={(e) => !renderedDataUrl && e.preventDefault()}
        >
          <DownloadIcon /> Export PNG
        </a>
      </div>

      {/* --- Preview --- */}
      <div className="bg-bkg p-4 rounded-md border border-border">
         <h3 className="text-lg font-semibold mb-2 text-text-muted">Preview</h3>
         {renderedDataUrl ? (
            <img src={renderedDataUrl} alt="Comic Strip Preview" className="w-full h-auto object-contain rounded" />
         ) : (
            <p className="text-center text-text-muted">Generating preview...</p>
         )}
         <canvas ref={canvasRef} className="hidden"></canvas>
      </div>
    </div>
  );
};

export default ComicStitcher;