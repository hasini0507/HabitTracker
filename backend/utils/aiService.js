import { GoogleGenAI } from "@google/genai";
import {
  createAIKey,
  withAICache,
} from "./aiResponseCache.js";

// ==========================================
// 1. AI ERROR HANDLING
// ==========================================

export class AIServiceError extends Error {
  constructor(message, status = 502, code = "AI_ERROR") {
    super(message);

    this.name = "AIServiceError";
    this.status = status;
    this.code = code;
  }
}

// ==========================================
// 2. MODEL COOLDOWN MANAGEMENT
// ==========================================

const modelCooldowns = new Map();

function isModelAvailable(model) {
  return Date.now() >= (modelCooldowns.get(model) || 0);
}

function statusOf(error) {
  return Number(
    error?.status ||
    error?.statusCode ||
    error?.response?.status ||
    0
  );
}

function getRetryDelay(error) {
  const message = String(error?.message || "");

  const match = message.match(
    /"retryDelay"\s*:\s*"([\d.]+)s"/i
  );

  if (match) {
    return Math.max(
      1000,
      Math.ceil(Number(match[1]) * 1000)
    );
  }

  return 60 * 1000;
}

function setModelCooldown(model, error) {
  const delay = getRetryDelay(error);

  modelCooldowns.set(
    model,
    Date.now() + delay
  );

  console.warn(
    `[AI] ${model} paused for ${Math.ceil(delay / 1000)} seconds`
  );
}

// ==========================================
// 3. ERROR CLASSIFICATION
// ==========================================

function isTransientError(error) {
  const status = statusOf(error);

  return (
    [408, 500, 502, 503, 504].includes(status) ||
    ["ECONNRESET", "ETIMEDOUT", "EAI_AGAIN"].includes(
      error?.code || error?.cause?.code
    )
  );
}

function mapError(error) {
  if (error instanceof AIServiceError) {
    return error;
  }

  const status = statusOf(error);

  if (status === 429) {
    return new AIServiceError(
      "AI usage limit reached. Please try again later.",
      429,
      "AI_RATE_LIMIT"
    );
  }

  if (status === 401 || status === 403) {
    return new AIServiceError(
      "AI authentication failed.",
      503,
      "AI_AUTH_ERROR"
    );
  }

  if (status === 404) {
    return new AIServiceError(
      "The configured AI model is unavailable.",
      503,
      "AI_NOT_FOUND"
    );
  }

  if (status === 400) {
    return new AIServiceError(
      "Invalid AI request.",
      400,
      "AI_BAD_REQUEST"
    );
  }

  if (isTransientError(error)) {
    return new AIServiceError(
      "AI service is temporarily unavailable.",
      503,
      "AI_UNAVAILABLE"
    );
  }

  return new AIServiceError(
    "AI generation failed.",
    502,
    "AI_REQUEST_FAILED"
  );
}

// ==========================================
// 4. GEMINI CLIENT
// ==========================================

function getClient() {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    throw new AIServiceError(
      "Gemini API key is not configured.",
      503,
      "AI_NOT_CONFIGURED"
    );
  }

  return new GoogleGenAI({ apiKey });
}

function sleep(ms) {
  return new Promise((resolve) =>
    setTimeout(resolve, ms)
  );
}

function validatePrompt(prompt) {
  if (
    typeof prompt !== "string" ||
    !prompt.trim()
  ) {
    throw new AIServiceError(
      "A valid AI prompt is required.",
      400,
      "AI_INVALID_PROMPT"
    );
  }
}

// ==========================================
// 5. JSON RESPONSE PARSING
// ==========================================

function parseJsonResponse(text) {
  const cleaned = text
    .replace(/^\uFEFF/, "")
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "")
    .trim();

  try {
    return JSON.parse(cleaned);

  } catch {
    throw new AIServiceError(
      "AI returned invalid JSON.",
      502,
      "AI_INVALID_JSON"
    );
  }
}

// ==========================================
// 6. EXECUTE GEMINI REQUEST
// ==========================================

async function executeCall(
  ai,
  model,
  prompt,
  options = {}
) {
  const {
    jsonMode = false,
    responseSchema = null,
  } = options;

  console.log(`[AI] Trying model: ${model}`);

  console.log(
    `[AI] Response mode: ${jsonMode ? "JSON" : "TEXT"}`
  );

  const request = {
    model,
    contents: prompt,
  };

  // Native JSON response mode.
  // Normal text requests remain unchanged.

  if (jsonMode) {
    request.config = {
      responseMimeType: "application/json",
    };

    if (responseSchema) {
      request.config.responseSchema =
        responseSchema;
    }
  }

  const response =
    await ai.models.generateContent(request);

  const finishReason =
    response.candidates?.[0]?.finishReason;

  if (finishReason === "MAX_TOKENS") {
    throw new AIServiceError(
      "AI response was truncated.",
      502,
      "AI_TRUNCATED_RESPONSE"
    );
  }

  const text = response.text?.trim();

  if (!text) {
    throw new AIServiceError(
      "AI returned an empty response.",
      502,
      "AI_EMPTY_RESPONSE"
    );
  }

  // Validate JSON before reporting success.

  if (jsonMode) {
    const parsed = parseJsonResponse(text);

    console.log(
      `[AI] Valid JSON received: ${model}`
    );

    console.log(
      `[AI] Generation successful: ${model}`
    );

    return parsed;
  }

  console.log(
    `[AI] Generation successful: ${model}`
  );

  return text;
}

// ==========================================
// 7. INTELLIGENT MODEL SWITCHING
// ==========================================

async function generateContentWithRetry(
  prompt,
  options = {}
) {
  const ai = getClient();

  const primaryModel =
    process.env.GEMINI_MODEL ||
    "gemini-3.8-flash";

  const fallbackModel =
    process.env.GEMINI_FALLBACK_MODEL ||
    "gemini-3.5-flash-lite";

  const models = [
    ...new Set([primaryModel, fallbackModel]),
  ];

  let lastError = null;

  for (const model of models) {
    if (!isModelAvailable(model)) {
      console.log(
        `[AI] Skipping ${model}: cooldown active`
      );

      continue;
    }

    const maxAttempts =
      model === primaryModel ? 2 : 1;

    for (
      let attempt = 1;
      attempt <= maxAttempts;
      attempt++
    ) {
      try {
        return await executeCall(
          ai,
          model,
          prompt,
          options
        );

      } catch (error) {
        lastError = error;

        const status = statusOf(error);

        console.warn(
          `[AI] ${model} failed. Status: ${
            status || "Unknown"
          }. Code: ${
            error.code || "Unknown"
          }`
        );

        // ==================================
        // QUOTA EXCEEDED
        // ==================================

        if (status === 429) {
          setModelCooldown(model, error);

          break;
        }

        // ==================================
        // MODEL NOT AVAILABLE
        // ==================================

        if (status === 404) {
          modelCooldowns.set(
            model,
            Date.now() + 5 * 60 * 1000
          );

          break;
        }

        // ==================================
        // AUTHENTICATION FAILURE
        // ==================================

        if ([401, 403].includes(status)) {
          throw mapError(error);
        }

        // ==================================
        // INVALID REQUEST
        // ==================================

        if (status === 400) {
          // Structured output support may differ
          // between configured models.

          if (options.jsonMode) {
            console.warn(
              `[AI] JSON request rejected by ${model}. Trying next model.`
            );

            break;
          }

          throw mapError(error);
        }

        // ==================================
        // INVALID OR INCOMPLETE AI RESPONSE
        // ==================================

        if (
          [
            "AI_INVALID_JSON",
            "AI_EMPTY_RESPONSE",
            "AI_TRUNCATED_RESPONSE",
          ].includes(error.code)
        ) {
          console.warn(
            `[AI] Invalid output from ${model}. Trying next model.`
          );

          break;
        }

        // ==================================
        // TEMPORARY NETWORK OR SERVER ERROR
        // ==================================

        if (isTransientError(error)) {
          if (attempt < maxAttempts) {
            await sleep(750 * attempt);

            continue;
          }

          modelCooldowns.set(
            model,
            Date.now() + 30 * 1000
          );

          break;
        }

        break;
      }
    }
  }

  if (lastError) {
    throw mapError(lastError);
  }

  throw new AIServiceError(
    "All configured AI models are temporarily unavailable.",
    503,
    "AI_MODELS_UNAVAILABLE"
  );
}

// ==========================================
// 8. GENERATE NORMAL TEXT
// ==========================================

export async function generateText(
  prompt,
  options = {}
) {
  validatePrompt(prompt);

  const {
    cache = false,
    cacheScope = null,
    force = false,
    ttl = 15 * 60 * 1000,
  } = options;

  const generator = () =>
    generateContentWithRetry(prompt, {
      jsonMode: false,
    });

  if (!cache || !cacheScope) {
    return generator();
  }

  const key = createAIKey({
    scope: String(cacheScope),

    mode: "text",

    prompt,

    primaryModel:
      process.env.GEMINI_MODEL ||
      "gemini-3.8-flash",

    fallbackModel:
      process.env.GEMINI_FALLBACK_MODEL ||
      "gemini-3.5-flash-lite",
  });

  return withAICache(key, generator, {
    ttl,
    force,
  });
}

// ==========================================
// 9. GENERATE STRUCTURED JSON
// ==========================================

export async function generateJson(
  prompt,
  fallback = null,
  responseSchema = null,
  options = {}
) {
  validatePrompt(prompt);

  const {
    cache = false,
    cacheScope = null,
    force = false,
    ttl = 15 * 60 * 1000,
  } = options;

  const structuredPrompt = `
${prompt}

IMPORTANT OUTPUT REQUIREMENTS:

- Return valid JSON only.
- Follow the requested JSON structure exactly.
- Include all required fields.
- Do not include Markdown code fences.
- Do not include explanations outside the JSON.
- Escape special characters and newlines correctly.
- Do not truncate arrays or objects.
`;

  const generator = () =>
    generateContentWithRetry(
      structuredPrompt,
      {
        jsonMode: true,
        responseSchema,
      }
    );

  try {
    if (!cache || !cacheScope) {
      return await generator();
    }

    const key = createAIKey({
      scope: String(cacheScope),

      mode: "json",

      prompt: structuredPrompt,

      responseSchema,

      primaryModel:
        process.env.GEMINI_MODEL ||
        "gemini-3.8-flash",

      fallbackModel:
        process.env.GEMINI_FALLBACK_MODEL ||
        "gemini-3.5-flash-lite",
    });

    return await withAICache(
      key,
      generator,
      {
        ttl,
        force,
      }
    );

  } catch (error) {
    if (
      [
        "AI_INVALID_JSON",
        "AI_EMPTY_RESPONSE",
        "AI_TRUNCATED_RESPONSE",
      ].includes(error.code)
    ) {
      console.warn(
        `[AI] Structured generation failed: ${error.code}. Using fallback.`
      );

      return fallback;
    }

    throw error;
  }
}