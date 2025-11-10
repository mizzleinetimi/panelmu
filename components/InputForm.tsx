import React, { useState } from 'react';
import ImageUpload from './ImageUpload';
import { SparklesIcon } from './Icons';

type GenerationMode = 'sequential' | 'parallel';
export interface CharacterImage {
  name: string;
  image: string;
}

interface InputFormProps {
  onSubmit: (characterImages: CharacterImage[], styleImages: string[], storyText: string, mode: GenerationMode) => void;
  isLoading: boolean;
}

const InputForm: React.FC<InputFormProps> = ({ onSubmit, isLoading }) => {
  const [characterImages, setCharacterImages] = useState<CharacterImage[]>([]);
  const [styleImages, setStyleImages] = useState<string[]>([]);
  const [storyText, setStoryText] = useState<string>('');
  const [generationMode, setGenerationMode] = useState<GenerationMode>('sequential');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!storyText.trim() || characterImages.length === 0) {
        alert("Please provide at least one character image and the story text.");
        return;
    }
    if (characterImages.some(c => !c.name.trim())) {
      alert("Please provide a name for each character.");
      return;
    }
    onSubmit(characterImages, styleImages, storyText, generationMode);
  };

  const isSubmitDisabled = isLoading || characterImages.length === 0 || !storyText || characterImages.some(c => !c.name.trim());

  return (
    <form onSubmit={handleSubmit} className="bg-surface p-6 rounded-2xl border border-border space-y-6 shadow-soft-lg">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <ImageUpload 
          label="Character Images (1-3)"
          maxFiles={3}
          onFilesChange={(files) => setCharacterImages(files as CharacterImage[])}
          required
          withNames
        />
        <ImageUpload 
          label="Style Images (Optional)"
          maxFiles={3}
          onFilesChange={(files) => setStyleImages(files as string[])}
        />
      </div>
      <div>
        <label htmlFor="storyText" className="block text-sm font-medium text-text-muted mb-2">
          Story Text (3-8 sentences)
        </label>
        <textarea
          id="storyText"
          value={storyText}
          onChange={(e) => setStoryText(e.target.value)}
          rows={6}
          className="w-full bg-bkg border border-border rounded-xl p-3 text-text-main focus:ring-2 focus:ring-primary focus:border-primary transition duration-200"
          placeholder="e.g., A young astronaut discovers a glowing plant on a desolate moon. Startled, she reaches out, and the plant pulses with light, revealing a hidden cave behind her..."
          required
        />
      </div>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
        <div>
          <label className="block text-sm font-medium text-text-muted mb-2">Generation Mode</label>
          <div className="flex space-x-4 rounded-xl bg-bkg p-1 border border-border">
            <button type="button" onClick={() => setGenerationMode('sequential')} className={`w-full text-center px-3 py-1.5 text-sm font-medium rounded-lg transition-colors ${generationMode === 'sequential' ? 'bg-primary text-white shadow-sm' : 'text-text-muted hover:bg-border'}`}>
              Sequential
              <p className="text-xs opacity-80 font-normal">Max Consistency</p>
            </button>
            <button type="button" onClick={() => setGenerationMode('parallel')} className={`w-full text-center px-3 py-1.5 text-sm font-medium rounded-lg transition-colors ${generationMode === 'parallel' ? 'bg-primary text-white shadow-sm' : 'text-text-muted hover:bg-border'}`}>
              Parallel
              <p className="text-xs opacity-80 font-normal">Fast Mode</p>
            </button>
          </div>
        </div>
        <button 
          type="submit" 
          disabled={isSubmitDisabled}
          className="btn-primary w-full h-full flex items-center justify-center gap-2 px-6 py-3 border border-transparent text-base font-medium rounded-md text-white focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-offset-bkg focus:ring-primary transition duration-200"
        >
          {isLoading ? 'Generating...' : 'Generate Storyboard'}
          {!isLoading && <SparklesIcon />}
        </button>
      </div>
    </form>
  );
};

export default InputForm;