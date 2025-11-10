import React from 'react';
import type { Panel } from '../types';
import Loader from './Loader';
import { CameraIcon, ImageIcon, QuoteIcon, EditIcon, DownloadIcon } from './Icons';

interface StoryboardPanelProps {
  panel: Panel;
  imageUrl?: string;
  onEdit: () => void;
  isLoading: boolean;
}

const DetailItem: React.FC<{ icon: React.ReactNode; label: string; value: string }> = ({ icon, label, value }) => (
  <div className="flex items-start text-xs">
    <div className="text-text-muted mr-2 mt-0.5 flex-shrink-0">{icon}</div>
    <div>
      <span className="font-semibold text-text-muted">{label}: </span>
      <span className="text-text-main break-words">{value}</span>
    </div>
  </div>
);

const StoryboardPanel: React.FC<StoryboardPanelProps> = ({ panel, imageUrl, onEdit, isLoading }) => {
  return (
    <div className="bg-surface border border-border rounded-2xl shadow-soft-lg flex flex-col overflow-hidden w-80 flex-shrink-0">
      <div className="aspect-w-4 aspect-h-3 bg-bkg relative group">
        {isLoading ? (
          <div className="flex flex-col items-center justify-center h-full text-text-muted">
            <Loader />
            <p className="mt-2 text-sm">Generating...</p>
          </div>
        ) : imageUrl ? (
          <>
            <img src={imageUrl} alt={`Panel ${panel.id}: ${panel.beat}`} className="w-full h-full object-cover" />
            
            {/* --- Text Overlays --- */}
            <div className="absolute inset-0 p-2 flex flex-col justify-between pointer-events-none">
              {panel.caption && (
                <div className="bg-yellow-400 text-black text-xs font-bold uppercase tracking-wider p-2 rounded-sm shadow-lg self-center text-center">
                  {panel.caption}
                </div>
              )}
               {/* Speech bubbles are now rendered into the image */}
            </div>
            
            {/* --- Action Buttons --- */}
            <div className="absolute top-2 right-2 flex gap-2 transition-opacity opacity-0 group-hover:opacity-100 focus-within:opacity-100">
              <a 
                href={imageUrl}
                download={`panel-${panel.id}.jpeg`}
                className="bg-black bg-opacity-60 hover:bg-opacity-80 text-white p-2 rounded-full"
                aria-label="Download panel"
              >
                <DownloadIcon />
              </a>
              <button 
                onClick={onEdit}
                className="bg-black bg-opacity-60 hover:bg-opacity-80 text-white p-2 rounded-full"
                aria-label="Edit panel"
              >
                <EditIcon />
              </button>
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center h-full p-4 text-center text-text-muted">
            <ImageIcon />
            <p className="mt-2 text-sm">Generation failed</p>
          </div>
        )}
      </div>

      <div className="p-4 flex-grow flex flex-col">
        <h3 className="font-bold text-lg text-text-main font-display">Panel {panel.id}</h3>
        <p className="text-sm text-text-muted italic mb-3">"{panel.beat}"</p>

        <div className="space-y-2 mb-4 flex-grow">
          <DetailItem icon={<CameraIcon />} label="Shot" value={panel.shot_type} />
          {panel.speech.map((s, i) => (
            <DetailItem key={i} icon={<QuoteIcon />} label={s.character} value={`"${s.text}"`} />
          ))}
        </div>
        
        <details className="text-xs">
          <summary className="cursor-pointer text-text-muted hover:text-text-main">View Generation Prompt</summary>
          <p className="mt-2 p-2 bg-bkg border border-border rounded text-gray-400 break-words max-h-32 overflow-y-auto">{panel.image_prompt}</p>
        </details>
      </div>
    </div>
  );
};

export default StoryboardPanel;