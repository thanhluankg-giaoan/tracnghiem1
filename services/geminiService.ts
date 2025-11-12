
import { GoogleGenAI, Type } from "@google/genai";
// FIX: Import MultipleChoiceQuestion for a more specific return type.
import { Question, MultipleChoiceQuestion } from '../types';

let ai: GoogleGenAI | null = null;

if (process.env.API_KEY) {
  ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
} else {
  console.warn("API_KEY environment variable not set. AI features will be disabled.");
}


const questionGenerationSchema = {
    type: Type.OBJECT,
    properties: {
        questions: {
            type: Type.ARRAY,
            description: "An array of quiz questions.",
            items: {
                type: Type.OBJECT,
                properties: {
                    text: {
                        type: Type.STRING,
                        description: "The question text."
                    },
                    options: {
                        type: Type.ARRAY,
                        description: "An array of 4 possible answers.",
                        items: {
                            type: Type.OBJECT,
                            properties: {
                                id: {
                                    type: Type.STRING,
                                    description: "A unique identifier for the option (e.g., 'A', 'B')."
                                },
                                text: {
                                    type: Type.STRING,
                                    description: "The answer text."
                                }
                            },
                            required: ['id', 'text']
                        }
                    },
                    correctAnswerId: {
                        type: Type.STRING,
                        description: "The ID of the correct answer from the options array."
                    }
                },
                required: ['text', 'options', 'correctAnswerId']
            }
        }
    },
    required: ['questions']
};

const studentGenerationSchema = {
    type: Type.OBJECT,
    properties: {
        students: {
            type: Type.ARRAY,
            description: "An array of student names.",
            items: {
                type: Type.OBJECT,
                properties: {
                    name: {
                        type: Type.STRING,
                        description: "The full name of the student."
                    }
                },
                required: ['name']
            }
        }
    },
    required: ['students']
};


// FIX: Changed return type from Omit<Question, 'id'>[] to be more specific to what the function actually returns. This resolves an error in App.tsx.
export const generateQuestions = async (topic: string, count: number): Promise<Omit<MultipleChoiceQuestion, 'id' | 'type'>[]> => {
    if (!ai) {
        throw new Error("AI features are disabled. API key is not configured.");
    }

    try {
        const prompt = `You are an expert quiz creator. Based on the topic "${topic}", generate exactly ${count} multiple-choice questions suitable for a high school level. Each question must have exactly 4 options. Return the result as a valid JSON object matching the provided schema. Do not include any markdown formatting or introductory text.`;

        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: questionGenerationSchema,
            },
        });
        
        const jsonText = response.text.trim();
        const result = JSON.parse(jsonText);

        if (result && result.questions && Array.isArray(result.questions)) {
             return result.questions;
        } else {
            console.error("Unexpected JSON structure from Gemini:", result);
            throw new Error("Failed to generate questions in the expected format.");
        }
    } catch (error) {
        console.error("Error generating questions with Gemini:", error);
        throw new Error("An error occurred while communicating with the AI. Please try again.");
    }
};

export const generateStudents = async (topic: string, count: number): Promise<string[]> => {
    if (!ai) {
        throw new Error("AI features are disabled. API key is not configured.");
    }

    try {
        const prompt = `You are an expert in educational data simulation. Based on the class theme "${topic}", generate a list of ${count} plausible student names. Return the result as a valid JSON object matching the provided schema. Do not include any markdown formatting or introductory text.`;

        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash",
            contents: prompt,
            config: {
                responseMimeType: "application/json",
                responseSchema: studentGenerationSchema,
            },
        });

        const jsonText = response.text.trim();
        const result = JSON.parse(jsonText);

        if (result && result.students && Array.isArray(result.students)) {
            return result.students.map((s: { name: string }) => s.name);
        } else {
            console.error("Unexpected JSON structure from Gemini for students:", result);
            throw new Error("Failed to generate student names in the expected format.");
        }
    } catch (error) {
        console.error("Error generating students with Gemini:", error);
        throw new Error("An error occurred while communicating with the AI. Please try again.");
    }
};
