
export interface Character {
  name: string;
  identity: string;
  canonical_appearance: {
    hair: string;
    face: string;
    skin_tone: string;
    outfit: string;
    colors: string[];
    props: string[];
    distinct_markings: string;
  };
}

export interface StyleGuide {
  palette_hex: string[];
  rendering_style: string;
  line_weight: string;
  lighting: string;
  mood_keywords: string[];
  panel_ratio: '1:1' | '2:3' | '3:4' | '16:9';
  setting_description: string;
}

export interface Speech {
  character: string;
  text: string;
}

export interface Panel {
  id: number;
  beat: string;
  shot_type: string;
  setting: string;
  action: string;
  camera: string;
  mood: string;
  caption: string;
  speech: Speech[];
  image_prompt: string;
  negative_prompt: string;
  seed_hint: number;
}

export interface NotesForLayout {
  gutter_size_px: number;
  recommendation: string;
}

export interface PanelmuResponse {
  characters: Character[];
  background_characters: Character[];
  style_guide: StyleGuide;
  panels: Panel[];
  notes_for_layout: NotesForLayout;
  inpaint_template: string;
}
