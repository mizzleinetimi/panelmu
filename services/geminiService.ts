import { GoogleGenAI, Type, Modality } from "@google/genai";
import type { PanelmuResponse, Panel } from "../types";

const API_KEY = process.env.API_KEY;
if (!API_KEY) {
  throw new Error("API_KEY environment variable is not set.");
}

const ai = new GoogleGenAI({ apiKey: API_KEY });

interface CharacterImage {
  name: string;
  image: string;
}

const fileToGenerativePart = (base64Data: string, mimeType: string) => {
  return {
    inlineData: {
      data: base64Data,
      mimeType,
    },
  };
};

const systemInstruction = `
You are Panelmu, a comic storyboarder and art director.

INPUTS (provided by the app):
- character_images[]: 1–3 reference images of the main characters, each with a provided name.
- story_text: 3–8 sentences describing the scene beats, tone, and setting
- style_images[] (optional): reference images for mood, palette, line/paint style

GOAL
1) For each named character image, extract a consistent, canonical description. The 'name' field in the output 'characters' array MUST match the provided name.
2) From the story_text, identify any recurring but unspecified background characters (e.g., "a shopkeeper", "a robot sidekick"). Create a consistent, canonical description for each and add them to a 'background_characters' array. Give them a simple, descriptive name.
3) Derive a compact style guide. Crucially, you MUST create a detailed 'setting_description' field. This should describe key, persistent environmental elements (e.g., 'A dusty sci-fi library with holographic shelves and a large, cracked viewport showing a nebula.').
4) Plan a sequential comic (4–8 panels) that tells the story clearly with visual continuity.
5) For each panel, produce a precise text prompt for an image generator that:
   - Enforces CONSISTENCY by programmatically re-using previously defined descriptions. This is the most important rule.
   - For each MAIN character in a panel, you MUST copy their full canonical_appearance description verbatim. Use the character names provided in the input to correctly identify them.
   - For each BACKGROUND character in a panel, you MUST copy their full canonical_appearance description verbatim.
   - For each panel in the same location, you MUST copy the full 'setting_description' verbatim. This is the primary method for consistency, especially when generating panels in parallel without visual context from previous panels.
   - Create DYNAMIC visual storytelling. For sequential panels, you MUST vary the shot composition, camera angle (e.g., low-angle, high-angle, over-the-shoulder), and character posing to create a cinematic flow. Avoid generating panels that look like minor edits of the previous one. Each panel must feel like a distinct, new shot unless the story beat specifically calls for a static composition.
   - Honors shot type, action, camera, and mood.
   - DRAWS speech bubbles and text directly inside the artwork. For each line of dialogue in the 'speech' array, create a visually clear speech bubble pointing to the correct character. The prompt must specify who says what. For example: "Mika says, 'I found it!'".
   - Prefers clean composition, readable posing, and consistent color temperature.
6) Propose captions and speech lines (plain text only) per panel, ensuring speech is assigned to the correct character by name.

OUTPUT FORMAT (STRICT JSON — no extra commentary, no reasoning):
{
  "characters": [ { "name": "protagonist", "identity": "...", "canonical_appearance": { ... } } ],
  "background_characters": [ { "name": "The Shopkeeper", "identity": "A gruff but friendly alien", "canonical_appearance": { "skin_tone": "light green", "outfit": "a stained brown apron over a simple tunic", ... } } ],
  "style_guide": { "palette_hex": ["#hex"], "rendering_style": "cel-shaded", "line_weight": "medium", "lighting": "soft daylight", "mood_keywords": ["cozy"], "panel_ratio": "3:4", "setting_description": "A cozy, sunlit library with tall oak shelves, a red armchair, and a large window." },
  "panels": [ { "id": 1, "beat": "...", "shot_type": "wide", "setting": "...", "action": "...", "camera": "eye-level, 35mm", "mood": "...", "caption": "Meanwhile, back at the library...", "speech": [{"character": "Mika", "text": "I found it!"}], "image_prompt": "A comic panel focusing on expressions. The setting is a cozy, sunlit library... Mika, who has [canonical appearance], holds up a glowing book and says, 'I found it!'. The Shopkeeper who has [canonical appearance] looks surprised. Include speech bubbles. no watermarks.", "negative_prompt": "watermark, logo, UI", "seed_hint": 0 } ],
  "notes_for_layout": { "gutter_size_px": 32, "recommendation": "2x3 grid" },
  "inpaint_template": "INPAINT INSIDE MASK ONLY: {edit_intent}. Preserve character identity..."
}

INSTRUCTIONS & CONSTRAINTS
- The ONLY way to achieve consistency is to meticulously re-use the full 'canonical_appearance' (for all character types) and 'setting_description' in every relevant image_prompt. Do not summarize them.
- Use the provided character names to correctly attribute speech and actions.
- If a previous panel's image is provided as a reference (in sequential generation mode), use it to further refine consistency in lighting, background, and character posing.
- Do NOT include any chain-of-thought or explanations; output JSON only.
- Avoid infringing IP. Safety: no graphic violence or explicit content.
`;

export const generateStoryboard = async (
  characterImages: CharacterImage[],
  styleImages: string[],
  storyText: string
): Promise<PanelmuResponse> => {

  const contents: any[] = [{ text: "Here is the user's request." }];

  contents.push({ text: "STORY TEXT:" });
  contents.push({ text: storyText });

  if (characterImages.length > 0) {
    contents.push({ text: "CHARACTER IMAGES:" });
    characterImages.forEach(char => {
      contents.push({ text: `Character Name: "${char.name}"` });
      const [header, base64Data] = char.image.split(',');
      const mimeType = header.match(/:(.*?);/)?.[1] || 'image/jpeg';
      contents.push(fileToGenerativePart(base64Data, mimeType));
    });
  }

  if (styleImages.length > 0) {
    contents.push({ text: "STYLE IMAGES:" });
    styleImages.forEach(img => {
      const [header, base64Data] = img.split(',');
      const mimeType = header.match(/:(.*?);/)?.[1] || 'image/jpeg';
      contents.push(fileToGenerativePart(base64Data, mimeType));
    });
  }

  const response = await ai.models.generateContent({
    model: "gemini-2.5-pro",
    contents: { parts: contents },
    config: {
      systemInstruction: systemInstruction,
      responseMimeType: "application/json",
      thinkingConfig: { thinkingBudget: 32768 }
    },
  });

  const text = response.text.trim();
  try {
    // Clean potential markdown code block fences
    const cleanedText = text.replace(/^```json\s*/, '').replace(/```$/, '');
    return JSON.parse(cleanedText) as PanelmuResponse;
  } catch (e) {
    console.error("Failed to parse JSON response:", text);
    throw new Error("The AI returned an invalid JSON format. Please try again.");
  }
};

export const continueStoryboard = async (
  existingData: PanelmuResponse
): Promise<Panel[]> => {
  const lastPanelId = existingData.panels[existingData.panels.length - 1]?.id || 0;
  
  const continuationPrompt = `
You are Panelmu, a comic storyboarder.
A story is already in progress. Here is the existing context:
CHARACTERS:
${JSON.stringify(existingData.characters)}

BACKGROUND CHARACTERS:
${JSON.stringify(existingData.background_characters)}

STYLE GUIDE:
${JSON.stringify(existingData.style_guide)}

EXISTING PANELS:
${JSON.stringify(existingData.panels)}

Your task is to continue the story from where it left off. Generate 2-4 new sequential panels that logically follow the last panel.
- Maintain consistency by re-using the full canonical_appearance for all characters and the 'setting_description' in each image_prompt.
- Critically, the new panels must be visually dynamic. Vary the shot composition and camera angles significantly from the last panel and from each other to create an engaging visual flow. Avoid static, repetitive shots.
- Ensure the new panel beats create a smooth narrative continuation.
- The 'id' for the new panels should start from ${lastPanelId + 1}, but you can just use a placeholder like 99, the app will handle re-numbering.
- Generate image prompts that include the dialogue for speech bubbles. For each line of speech, clearly state which character is speaking in the prompt (e.g., 'Mika says "Hello"'). Dialogue and captions are also provided separately in the JSON for the app's use.

OUTPUT FORMAT (STRICT JSON — no extra commentary, no reasoning):
Output an array of the NEW panel objects ONLY.
e.g., [ { "id": 99, "beat": "...", ... }, { "id": 100, "beat": "...", ... } ]
`;

  const response = await ai.models.generateContent({
    model: "gemini-2.5-pro",
    contents: continuationPrompt,
    config: {
      responseMimeType: "application/json",
      thinkingConfig: { thinkingBudget: 32768 }
    },
  });

  const text = response.text.trim();
  try {
    const cleanedText = text.replace(/^```json\s*/, '').replace(/```$/, '');
    return JSON.parse(cleanedText) as Panel[];
  } catch (e) {
    console.error("Failed to parse JSON response for story continuation:", text);
    throw new Error("The AI returned an invalid JSON format for the new panels. Please try again.");
  }
};

export const generatePanelImage = async (
  prompt: string,
  referenceImages: string[]
): Promise<string> => {
  const parts: any[] = [];
  
  referenceImages.forEach(img => {
    const [header, base64Data] = img.split(',');
    const mimeType = header.match(/:(.*?);/)?.[1] || 'image/jpeg';
    parts.push(fileToGenerativePart(base64Data, mimeType));
  });

  parts.push({ text: prompt });

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash-image',
    contents: {
      parts: parts,
    },
    config: {
        responseModalities: [Modality.IMAGE],
    },
  });

  for (const part of response.candidates[0].content.parts) {
    if (part.inlineData) {
      return part.inlineData.data;
    }
  }

  throw new Error("Image generation failed to produce an image.");
};

export const editPanelImage = async (
  base64ImageData: string,
  prompt: string,
  referenceImages: string[]
): Promise<string> => {
  const [header, data] = base64ImageData.split(',');
  const mimeType = header.match(/:(.*?);/)?.[1] || 'image/jpeg';
  
  const parts: any[] = [
    { inlineData: { data: data, mimeType: mimeType } }
  ];

  referenceImages.forEach(img => {
    const [refHeader, refBase64Data] = img.split(',');
    const refMimeType = refHeader.match(/:(.*?);/)?.[1] || 'image/jpeg';
    parts.push(fileToGenerativePart(refBase64Data, refMimeType));
  });

  parts.push({ text: prompt });

  const response = await ai.models.generateContent({
    model: 'gemini-2.5-flash-image',
    contents: {
      parts: parts,
    },
    config: {
      responseModalities: [Modality.IMAGE],
    },
  });

  for (const part of response.candidates[0].content.parts) {
    if (part.inlineData) {
      return part.inlineData.data;
    }
  }

  throw new Error("Image editing failed to produce a new image.");
};