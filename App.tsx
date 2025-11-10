import React, { useState, useEffect } from 'react';
import { generateStoryboard, generatePanelImage, editPanelImage, continueStoryboard } from './services/geminiService';
import type { PanelmuResponse, Panel, Speech } from './types';
import InputForm, { CharacterImage } from './components/InputForm';
import GeneratedStoryboard from './components/GeneratedStoryboard';
import Header from './components/Header';
import Loader from './components/Loader';
import { SparklesIcon, XIcon } from './components/Icons';

// --- Inlined EditModal Component ---
interface EditModalProps {
  panel: Panel;
  imageUrl: string;
  onClose: () => void;
  onSave: (panelId: number, updates: { caption: string, speech: Speech[], visualPrompt: string }) => Promise<void>;
  isLoading: boolean;
}

const EditModal: React.FC<EditModalProps> = ({ panel, imageUrl, onClose, onSave, isLoading }) => {
  const [visualPrompt, setVisualPrompt] = useState('');
  const [caption, setCaption] = useState(panel.caption);
  const [speeches, setSpeeches] = useState<Speech[]>(JSON.parse(JSON.stringify(panel.speech))); // Deep copy

  const handleSave = async () => {
    await onSave(panel.id, { caption, speech: speeches, visualPrompt });
  };
  
  const handleSpeechChange = (index: number, text: string) => {
    const newSpeeches = [...speeches];
    newSpeeches[index].text = text;
    setSpeeches(newSpeeches);
  };

  return (
    <div className="fixed inset-0 bg-gray-500 bg-opacity-30 backdrop-blur-sm flex items-center justify-center z-50 p-4" aria-modal="true" role="dialog">
      <div className="bg-surface rounded-2xl border border-border shadow-soft-lg w-full max-w-4xl max-h-[90vh] flex flex-col">
        <header className="p-4 flex justify-between items-center border-b border-border flex-shrink-0">
          <h2 className="text-xl font-bold font-display">Edit Panel {panel.id}</h2>
          <button onClick={onClose} className="text-text-muted hover:text-text-main" aria-label="Close">
            <XIcon />
          </button>
        </header>

        <main className="p-6 flex-grow overflow-y-auto grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="relative flex items-center justify-center">
            <img src={imageUrl} alt={`Panel ${panel.id}`} className="w-full h-auto object-contain rounded-lg max-h-[65vh]" />
            {isLoading && (
              <div className="absolute inset-0 bg-black bg-opacity-50 rounded-lg flex items-center justify-center">
                <Loader />
              </div>
            )}
          </div>
          <div className="flex flex-col space-y-4">
            {/* --- Text Editing --- */}
            <div>
              <h3 className="text-lg font-semibold mb-2 font-display">Edit Text</h3>
              <div className="space-y-3">
                <div>
                  <label htmlFor="caption" className="block text-sm font-medium text-text-muted mb-1">Caption</label>
                  <input id="caption" type="text" value={caption} onChange={e => setCaption(e.target.value)} className="w-full bg-bkg border border-border rounded-lg p-2 text-text-main" />
                </div>
                {speeches.map((speech, index) => (
                  <div key={index}>
                     <label htmlFor={`speech-${index}`} className="block text-sm font-medium text-text-muted mb-1">Speech ({speech.character})</label>
                     <textarea id={`speech-${index}`} value={speech.text} onChange={e => handleSpeechChange(index, e.target.value)} rows={2} className="w-full bg-bkg border border-border rounded-lg p-2 text-text-main" />
                  </div>
                ))}
              </div>
            </div>

            {/* --- Visual Editing --- */}
            <div className="pt-4 border-t border-border">
              <h3 className="text-lg font-semibold mb-2 font-display">Regenerate Image (Optional)</h3>
              <label htmlFor="visualPrompt" className="block text-sm font-medium text-text-muted mb-2">
                Visual Edit Instruction
              </label>
              <textarea
                id="visualPrompt"
                value={visualPrompt}
                onChange={(e) => setVisualPrompt(e.target.value)}
                rows={4}
                className="w-full bg-bkg border border-border rounded-lg p-3 text-text-main focus:ring-2 focus:ring-primary focus:border-primary transition duration-200"
                placeholder="e.g., 'Change the character's shirt to red' or 'Add a dramatic sunset'. Leave blank to only save text changes."
              />
            </div>
             <details className="text-xs">
              <summary className="cursor-pointer text-text-muted hover:text-text-main">View original image prompt</summary>
              <p className="mt-2 p-2 bg-bkg border border-border rounded text-gray-400 break-words max-h-32 overflow-y-auto">
                {panel.image_prompt}
              </p>
            </details>
          </div>
        </main>
        
        <footer className="p-4 border-t border-border flex justify-end">
            <button
              onClick={handleSave}
              disabled={isLoading}
              className="btn-primary w-full md:w-auto flex items-center justify-center gap-2 px-6 py-3 border border-transparent text-base font-medium rounded-md text-white transition duration-200"
            >
              {isLoading ? 'Saving...' : 'Save Changes'}
              {!isLoading && <SparklesIcon />}
            </button>
        </footer>
      </div>
    </div>
  );
};

type GenerationMode = 'sequential' | 'parallel';

const App: React.FC = () => {
  const [isLoadingStoryboard, setIsLoadingStoryboard] = useState<boolean>(false);
  const [isGeneratingPanels, setIsGeneratingPanels] = useState<boolean>(false);
  const [isContinuingStory, setIsContinuingStory] = useState<boolean>(false);
  const [storyboardData, setStoryboardData] = useState<PanelmuResponse | null>(null);
  const [panelImages, setPanelImages] = useState<{ [panelId: number]: string }>({});
  const [error, setError] = useState<string | null>(null);
  
  const [characterImagesInput, setCharacterImagesInput] = useState<CharacterImage[]>([]);
  const [styleImagesInput, setStyleImagesInput] = useState<string[]>([]);
  const [generationMode, setGenerationMode] = useState<GenerationMode>('sequential');

  const [editingPanel, setEditingPanel] = useState<Panel | null>(null);
  const [isEditingImage, setIsEditingImage] = useState<boolean>(false);

  const generateImagesForPanels = async (
    panels: Panel[],
    styleGuide: PanelmuResponse['style_guide'],
    characterImages: string[],
    styleImages: string[],
    mode: GenerationMode,
    initialContextImage: string | null = null
  ) => {
      const createFullPrompt = (panel: Panel) => `
        ${panel.image_prompt}
        STYLE: ${styleGuide.rendering_style}, line weight ${styleGuide.line_weight}, palette ${styleGuide.palette_hex.join(', ')}, lighting ${styleGuide.lighting}, mood ${styleGuide.mood_keywords.join(', ')}.
        ASPECT: ${styleGuide.panel_ratio}.
        AVOID: ${panel.negative_prompt}.
      `;

      if (mode === 'sequential') {
        let previousPanelImage: string | null = initialContextImage;
        for (const panel of panels) {
          try {
            const baseReferenceImages = [...characterImages, ...styleImages];
            const contextualReferenceImages = previousPanelImage
              ? [...baseReferenceImages, `data:image/jpeg;base64,${previousPanelImage}`]
              : baseReferenceImages;
            
            const fullPrompt = createFullPrompt(panel);
            const imageData = await generatePanelImage(fullPrompt, contextualReferenceImages);
            
            setPanelImages(prev => ({ ...prev, [panel.id]: `data:image/jpeg;base64,${imageData}` }));
            previousPanelImage = imageData;
          } catch (err) {
              console.error(`Failed to generate image for panel ${panel.id}:`, err);
          }
        }
      } else { // Parallel mode
        const imageGenerationPromises = panels.map(panel => (async () => {
          try {
            const fullPrompt = createFullPrompt(panel);
            const referenceImages = [...characterImages, ...styleImages];
            const imageData = await generatePanelImage(fullPrompt, referenceImages);
            setPanelImages(prev => ({ ...prev, [panel.id]: `data:image/jpeg;base64,${imageData}` }));
          } catch (err) {
            console.error(`Failed to generate image for panel ${panel.id}:`, err);
          }
        })());

        await Promise.all(imageGenerationPromises);
      }
  };

  const handleGenerateStoryboard = async (
    characterImages: CharacterImage[],
    styleImages: string[],
    storyText: string,
    mode: GenerationMode,
  ) => {
    setIsLoadingStoryboard(true);
    setIsGeneratingPanels(false);
    setError(null);
    setStoryboardData(null);
    setPanelImages({});
    setCharacterImagesInput(characterImages);
    setStyleImagesInput(styleImages);
    setGenerationMode(mode);
    
    try {
      const result = await generateStoryboard(characterImages, styleImages, storyText);
      setStoryboardData(result);
      setIsLoadingStoryboard(false);
      
      setIsGeneratingPanels(true);
      const characterImageStrings = characterImages.map(c => c.image);
      await generateImagesForPanels(result.panels, result.style_guide, characterImageStrings, styleImages, mode);

    } catch (err)
{
      console.error(err);
      setError(err instanceof Error ? `Failed to generate storyboard or panels: ${err.message}` : 'An unknown error occurred.');
      setIsLoadingStoryboard(false);
    } finally {
      setIsGeneratingPanels(false);
    }
  };

  const handleContinueStory = async () => {
    if (!storyboardData) return;

    setIsContinuingStory(true);
    setError(null);
    try {
      const newPanels = await continueStoryboard(storyboardData);

      const lastPanelId = storyboardData.panels[storyboardData.panels.length - 1]?.id || 0;
      newPanels.forEach((panel, index) => {
          panel.id = lastPanelId + 1 + index;
      });

      const updatedData = {
          ...storyboardData,
          panels: [...storyboardData.panels, ...newPanels],
      };
      setStoryboardData(updatedData);

      const lastOriginalPanel = storyboardData.panels[storyboardData.panels.length - 1];
      let initialContextImage: string | null = null;
      if (generationMode === 'sequential' && panelImages[lastOriginalPanel.id]) {
        initialContextImage = panelImages[lastOriginalPanel.id].split(',')[1];
      }

      const characterImageStrings = characterImagesInput.map(c => c.image);
      await generateImagesForPanels(newPanels, storyboardData.style_guide, characterImageStrings, styleImagesInput, generationMode, initialContextImage);

    } catch (err) {
      console.error(err);
      setError(err instanceof Error ? `Failed to continue story: ${err.message}` : 'An unknown error occurred.');
    } finally {
      setIsContinuingStory(false);
    }
  };
  
  const handleOpenEditModal = (panel: Panel) => {
    if (panelImages[panel.id]) {
      setEditingPanel(panel);
    }
  };

  const handleCloseEditModal = () => setEditingPanel(null);

  const handleUpdatePanel = async (panelId: number, updates: { caption: string, speech: Speech[], visualPrompt: string }) => {
    const originalPanel = storyboardData?.panels.find(p => p.id === panelId);
    if (!originalPanel) return;

    const speechChanged = JSON.stringify(updates.speech) !== JSON.stringify(originalPanel.speech);

    // 1. Update text locally for instant feedback
    setStoryboardData(prevData => {
        if (!prevData) return null;
        const newPanels = prevData.panels.map(p => 
            p.id === panelId 
                ? { ...p, caption: updates.caption, speech: updates.speech } 
                : p
        );
        return { ...prevData, panels: newPanels };
    });

    const visualEditRequested = updates.visualPrompt.trim();
    
    // 2. Trigger visual update via API if a prompt or speech changed
    if (visualEditRequested || speechChanged) {
        setIsEditingImage(true);
        setError(null);
        try {
            let editInstruction = updates.visualPrompt;
            if (speechChanged) {
                const newDialogue = updates.speech.map(s => `${s.character} says, "${s.text}"`).join('; ');
                const speechInstruction = newDialogue 
                    ? `Update the dialogue in the speech bubbles to reflect the following: ${newDialogue}.`
                    : 'Remove all speech bubbles from the image.';
                editInstruction = editInstruction ? `${editInstruction}. ${speechInstruction}` : speechInstruction;
            }

            const originalImage = panelImages[panelId];
            const characterImageStrings = characterImagesInput.map(c => c.image);
            const referenceImages = [...characterImageStrings, ...styleImagesInput];
            const newImageData = await editPanelImage(originalImage, editInstruction, referenceImages);
            setPanelImages(prev => ({ ...prev, [panelId]: `data:image/jpeg;base64,${newImageData}` }));
        } catch (err) {
            console.error(err);
            setError(err instanceof Error ? `Failed to edit image: ${err.message}` : 'An unknown error occurred.');
        } finally {
            setIsEditingImage(false);
        }
    } else {
      // 3. Close modal if no visual change was requested
      handleCloseEditModal();
    }
  };


  useEffect(() => {
    if (!isEditingImage) {
      handleCloseEditModal();
    }
  }, [isEditingImage]);


  return (
    <div className="min-h-screen flex flex-col">
      <Header />
      <main className="flex-grow p-4 md:p-8">
        <div className="max-w-7xl mx-auto space-y-8">
          <InputForm onSubmit={handleGenerateStoryboard} isLoading={isLoadingStoryboard || isGeneratingPanels} />
          {error && (
            <div className="bg-red-100 border border-red-300 text-red-800 p-4 rounded-lg text-center">
              <p className="font-bold">An Error Occurred</p>
              <p>{error}</p>
            </div>
          )}
          {isLoadingStoryboard && (
            <div className="flex flex-col items-center justify-center space-y-4 text-center p-8 bg-surface rounded-2xl shadow-soft-lg">
              <Loader />
              <h2 className="text-xl font-semibold text-text-main font-display">Panelmu is thinking...</h2>
              <p className="text-text-muted max-w-md">Analyzing characters, interpreting the story, and designing the comic layout.</p>
            </div>
          )}
          {isGeneratingPanels && !storyboardData && (
             <div className="flex flex-col items-center justify-center space-y-4 text-center p-8 bg-surface rounded-2xl shadow-soft-lg">
                <Loader />
                <h2 className="text-xl font-semibold text-text-main font-display">Generating Storyboard & Panels...</h2>
                <p className="text-text-muted max-w-md">This may take a minute.</p>
            </div>
          )}
          {storyboardData && (
            <GeneratedStoryboard 
              data={storyboardData} 
              panelImages={panelImages} 
              onEditImage={handleOpenEditModal}
              onContinueStory={handleContinueStory}
              isGeneratingPanels={isGeneratingPanels}
              isContinuingStory={isContinuingStory}
            />
          )}
        </div>
      </main>
      {editingPanel && (
        <EditModal 
          panel={editingPanel}
          imageUrl={panelImages[editingPanel.id]}
          onClose={handleCloseEditModal}
          onSave={handleUpdatePanel}
          isLoading={isEditingImage}
        />
      )}
    </div>
  );
};

export default App;