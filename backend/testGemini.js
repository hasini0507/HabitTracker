import "dotenv/config";
import { GoogleGenAI } from "@google/genai";

async function testGemini() {
  try {
    if (!process.env.GEMINI_API_KEY) {
      throw new Error("GEMINI_API_KEY is missing from .env");
    }

    const ai = new GoogleGenAI({
      apiKey: process.env.GEMINI_API_KEY,
    });

    const model = "gemini-3.5-flash-lite";

    console.log("Testing model:", model);

    const response = await ai.models.generateContent({
      model,
      contents: `
        Create a 7-day beginner running plan.
        Recommend specific habits, running exercises,
        strength training, nutrition and recovery.
      `,
    });

    console.log("\nAI CONNECTION SUCCESSFUL\n");
    console.log(response.text);

  } catch (error) {
    console.error("\nAI CONNECTION FAILED\n");
    console.error("Status:", error.status);
    console.error("Error:", error.message);
  }
}

testGemini();