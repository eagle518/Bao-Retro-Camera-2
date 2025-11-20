import { GoogleGenAI } from "@google/genai";
import { CaptionRequest } from '../types';

// Initialize the client
const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const generatePhotoCaption = async ({ imageBase64, language }: CaptionRequest): Promise<string> => {
  try {
    const cleanBase64 = imageBase64.replace(/^data:image\/(png|jpeg|jpg|webp);base64,/, '');

    const prompt = `
      Analyze this image. 
      Write a very short, warm, nostalgic, and handwritten-style blessing or nice comment about the photo.
      The tone should be like a memory keeper.
      Language: ${language}.
      Maximum 12 words.
      Do not include quotes.
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: 'image/png', // Assuming standard canvas export
              data: cleanBase64
            }
          },
          { text: prompt }
        ]
      }
    });

    return response.text?.trim() || "A beautiful moment captured.";
  } catch (error) {
    console.error("Error generating caption:", error);
    return "Moment frozen in time.";
  }
};
