import React from 'react';
import type { PanelmuResponse, Panel, Character } from '../types';
import StoryboardPanel from './StoryboardPanel';
import ComicStitcher from './ComicStitcher';
import { ContinueIcon } from './Icons';
import Loader from './Loader';

interface GeneratedStoryboardProps {
  data: PanelmuResponse;
  panelImages: { [panelId: number]: string };
  onEditImage: (panel: Panel) => void;
  onContinueStory: () => void;
  isGeneratingPanels: boolean;
  isContinuingStory: boolean;
}

const CharacterCard: React.FC<{title: string, characters: Character[]}> = ({ title, characters }) => {
  if (characters.length === 0) return null;
  return (
    <div className="bg-surface p-6 rounded-2xl border border-border shadow-soft-lg">
      <h2 className="text-xl font-bold mb-4 border-b border-border pb-2 font-display">{title}</h2>
      <div className="space-y-4">
        {characters.map((char, index) => (
          <div key={index}>
            <h3 className="font-semibold text-primary">{char.name}</h3>
            <p className="text-sm text-text-muted italic">"{char.identity}"</p>
            <ul className="mt-2 text-sm space-y-1 list-disc list-inside">
              {char.canonical_appearance.hair && <li><strong>Hair:</strong> {char.canonical_appearance.hair}</li>}
              {char.canonical_appearance.outfit && <li><strong>Outfit:</strong> {char.canonical_appearance.outfit}</li>}
              {char.canonical_appearance.skin_tone && <li><strong>Skin:</strong> {char.canonical_appearance.skin_tone}</li>}
              {char.canonical_appearance.colors?.length > 0 && <li><strong>Colors:</strong> 
                <span className="flex items-center gap-2 mt-1">
                  {char.canonical_appearance.colors.map((color, cIdx) => (
                    <span key={cIdx} className="w-4 h-4 rounded-full border border-border" style={{backgroundColor: color}}></span>
                  ))}
                  {char.canonical_appearance.colors.join(', ')}
                </span>
              </li>}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}

const GeneratedStoryboard: React.FC<GeneratedStoryboardProps> = ({ data, panelImages, onEditImage, onContinueStory, isGeneratingPanels, isContinuingStory }) => {
  const { characters, style_guide, panels, background_characters } = data;
  const allPanelsGenerated = panels.every(p => !!panelImages[p.id]);

  return (
    <div className="space-y-8">
      {/* --- Details Section --- */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        <CharacterCard title="Main Characters" characters={characters} />
        
        <div className="bg-surface p-6 rounded-2xl border border-border shadow-soft-lg">
          <h2 className="text-xl font-bold mb-4 border-b border-border pb-2 font-display">Style & Setting Guide</h2>
          <div className="grid grid-cols-2 gap-4 text-sm">
            <div><strong>Rendering:</strong> {style_guide.rendering_style}</div>
            <div><strong>Line Weight:</strong> {style_guide.line_weight}</div>
            <div><strong>Lighting:</strong> {style_guide.lighting}</div>
            <div><strong>Ratio:</strong> {style_guide.panel_ratio}</div>
            <div className="col-span-2"><strong>Mood:</strong> {style_guide.mood_keywords.join(', ')}</div>
            <div className="col-span-2">
              <strong>Palette:</strong>
              <div className="flex gap-2 mt-1">
                {style_guide.palette_hex.map((color, index) => (
                  <div key={index} className="w-6 h-6 rounded-md border border-border" style={{ backgroundColor: color }} title={color}></div>
                ))}
              </div>
            </div>
             <div className="col-span-2 mt-2 pt-2 border-t border-border">
                <strong>Setting Description:</strong>
                <p className="text-text-muted">{style_guide.setting_description}</p>
             </div>
          </div>
        </div>
        
        <CharacterCard title="Background & Secondary Characters" characters={background_characters} />

      </div>

      {/* --- Timeline Section --- */}
      <div>
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-2xl font-bold font-display">Storyboard Timeline</h2>
          <button 
            onClick={onContinueStory}
            disabled={isContinuingStory || isGeneratingPanels}
            className="flex items-center justify-center gap-2 px-4 py-2 border border-border text-sm font-medium rounded-full text-text-main bg-surface hover:bg-border disabled:bg-gray-100 disabled:text-gray-400 disabled:cursor-not-allowed transition duration-200"
            >
            {isContinuingStory ? <><Loader/> Extending...</> : <>Continue Story <ContinueIcon/></>}
          </button>
        </div>
        <div className="flex overflow-x-auto space-x-6 pb-4 -mx-4 px-4 bg-bkg/50 py-4 rounded-2xl">
          {panels.map(panel => (
            <StoryboardPanel 
              key={panel.id}
              panel={panel}
              imageUrl={panelImages[panel.id]}
              onEdit={() => onEditImage(panel)}
              isLoading={(isGeneratingPanels || isContinuingStory) && !panelImages[panel.id]}
            />
          ))}
        </div>
      </div>
      
      {/* --- Stitcher Section --- */}
      {allPanelsGenerated && (
          <ComicStitcher 
            panels={panels}
            panelImages={panelImages}
            styleGuide={style_guide}
          />
      )}

    </div>
  );
};

export default GeneratedStoryboard;