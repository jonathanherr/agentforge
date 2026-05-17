import { GoogleGenAI } from "@google/genai";

export async function chatWithAgent(
  systemPrompt: string, 
  history: { role: 'user' | 'model', parts: { text: string }[] }[], 
  message: string,
  tools: string[] = [],
  outputFormat: string = 'markdown'
) {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const model = "gemini-3-flash-preview";

  const formattedPrompt = `${systemPrompt}\n\nYou must respond in ${outputFormat.toUpperCase()} format.`;

  const chat = ai.chats.create({
    model,
    config: {
      systemInstruction: formattedPrompt,
      tools: tools.includes('google_search') ? [{ googleSearch: {} }] : [],
    },
    history: history,
  });

  const result = await chat.sendMessage({ message });
  return {
    text: result.text || '',
    groundingChunks: result.candidates?.[0]?.groundingMetadata?.groundingChunks || []
  };
}

export async function generateAgentAvatar(description: string) {
  // Use image generation skill or just a placeholder for now
  // For this app, I'll use boring avatars or simple initials if generation is slow/costly
  // but let's try to offer a generation function if requested.
  return `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(description)}`;
}
