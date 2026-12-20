// ============================================================
// geminiService.js  -  Asks Gemini AI to write DRAFT quiz questions.
// These do not go straight to students. An admin approves them with /quizadmin review.
// (It calls the REST API directly instead of using a library, so no extra package is needed.)
//
// If something goes wrong, you get a clear hint. If the model name is old (404),
// the bot looks for a current model by itself and tries again.
// ============================================================
const { geminiApiKey, geminiModel } = require('../config');

const API = 'https://generativelanguage.googleapis.com/v1beta';
let modelInUse = geminiModel; // when a 404 happens, the new model is remembered here

function buildPrompt({ domain, topic, difficulty, count }) {
  return `You are creating multiple-choice quiz questions for students learning programming.
Domain: ${domain}
Topic: ${topic}
Difficulty: ${difficulty}
Number of questions: ${count}

Rules:
- Each question must be factually correct and unambiguous, with exactly ONE correct option.
- Exactly 4 options per question, all different, with plausible wrong options.
- Keep each question under 250 characters and each option under 90 characters.
- Add a short explanation (under 200 characters) of why the answer is correct.
- Do not repeat questions.

Return ONLY a JSON array, no other text. Each item must look exactly like:
{"question": "...", "options": ["...", "...", "...", "..."], "correctIndex": 0, "explanation": "..."}
where correctIndex is the 0-based index (0-3) of the correct option.`;
}

function extractJsonArray(text) {
  const cleaned = text.replace(/```json|```/gi, '').trim();
  const start = cleaned.indexOf('[');
  const end = cleaned.lastIndexOf(']');
  if (start === -1 || end === -1) throw new Error('The AI did not return valid JSON, please try again.');
  return JSON.parse(cleaned.slice(start, end + 1));
}

// Is one question in the right format? If not, returns null.
function validateItem(item) {
  if (!item || typeof item.question !== 'string') return null;
  const question = item.question.trim();
  if (question.length < 10 || question.length > 300) return null;

  if (!Array.isArray(item.options) || item.options.length !== 4) return null;
  const options = item.options.map((o) => (typeof o === 'string' ? o.trim() : ''));
  if (options.some((o) => o.length < 1 || o.length > 100)) return null;
  if (new Set(options.map((o) => o.toLowerCase())).size !== 4) return null; // all 4 must be different

  if (!Number.isInteger(item.correctIndex) || item.correctIndex < 0 || item.correctIndex > 3) return null;

  const explanation = typeof item.explanation === 'string' ? item.explanation.trim().slice(0, 300) : '';
  return { question, options, correctIndex: item.correctIndex, explanation };
}

// ---------- Making errors easy to understand ----------
function apiMessage(body) {
  try {
    const m = JSON.parse(body)?.error?.message || body;
    return String(m).replace(/AIza[0-9A-Za-z_-]+/g, '[key hidden]').slice(0, 180); // the key must never be shown
  } catch {
    return String(body).replace(/AIza[0-9A-Za-z_-]+/g, '[key hidden]').slice(0, 180);
  }
}

function explainError(status, body, model) {
  const detail = apiMessage(body);
  const lower = detail.toLowerCase();
  if (lower.includes('location')) {
    return `Gemini does not allow requests from this server's location (${detail}). You need to change the hosting region or use another host.`;
  }
  if (status === 400 && (lower.includes('api key') || lower.includes('api_key'))) {
    return 'GEMINI_API_KEY is wrong. Make a new key at https://aistudio.google.com/apikey, paste it without spaces, then Restart the bot.';
  }
  if (status === 401 || status === 403) {
    return `The key has no permission (${detail}). Is the key from the right project? Is the Gemini API enabled? Try making a new key.`;
  }
  if (status === 404) {
    const hint = suggestedModel(body);
    return `The model "${model}" was not found or has been shut down.` +
      (hint ? ` Google suggests: ${hint}. Set GEMINI_MODEL=${hint} in the Environment and Restart.` : ' Set the current model name in GEMINI_MODEL in the Environment (see the README).');
  }
  if (status === 429) {
    return 'The Gemini free limit has been used up for now. Try again later or tomorrow, or ask for fewer questions.';
  }
  if (status >= 500) return 'Gemini is busy right now. Please try again in a little while.';
  return `Gemini error ${status}: ${detail}`;
}

// ---------- Model auto-discovery (only on a 404) ----------
const versionOf = (name) => parseFloat(name.match(/gemini-(\d+(?:\.\d+)?)/)[1]);
const newestFirst = (a, b) => versionOf(b) - versionOf(a);

// The models available for this key: stable "flash" first, then "flash-lite".
// (Special models like image / tts / live / preview / exp are skipped.)
async function listCandidateModels(signal) {
  const res = await fetch(`${API}/models?pageSize=1000`, { headers: { 'x-goog-api-key': geminiApiKey }, signal });
  if (!res.ok) return [];
  const data = await res.json();

  const names = (data.models || [])
    .filter((m) => (m.supportedGenerationMethods || []).includes('generateContent'))
    .map((m) => m.name.replace(/^models\//, ''));

  const stable = names.filter((n) => /^gemini-\d+(\.\d+)?-flash$/.test(n)).sort(newestFirst);
  const lite = names.filter((n) => /^gemini-\d+(\.\d+)?-flash-lite$/.test(n)).sort(newestFirst);
  return [...stable, ...lite];
}

// Sometimes Google tells us in the error itself: "please use models/gemini-3.5-flash-lite"
const suggestedModel = (body) => (String(body).match(/use models\/([A-Za-z0-9._-]+)/i) || [])[1];

async function callModel(model, prompt, signal) {
  return fetch(`${API}/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': geminiApiKey },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: 'application/json', temperature: 0.7 },
    }),
    signal,
  });
}

// On a 404: try the model Google suggested, then the models from the list, one by one.
// The first one that does not give a 404 is used (it may be a 200 or another error, which the code below handles).
async function tryFallbackModels(firstBody, tried, prompt, signal) {
  const fromList = await listCandidateModels(signal).catch(() => []);
  const candidates = [...new Set([suggestedModel(firstBody), ...fromList])].filter((m) => m && m !== tried);
  for (const model of candidates.slice(0, 4)) {
    const res = await callModel(model, prompt, signal);
    if (res.status !== 404) return { res, model };
  }
  return null;
}

async function generateQuestions({ domain, topic, difficulty, count }) {
  if (!geminiApiKey) throw new Error("GEMINI_API_KEY is not set (add it in your host's Environment and Restart the bot).");

  const prompt = buildPrompt({ domain, topic, difficulty, count });
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 60000);

  try {
    let res = await callModel(modelInUse, prompt, controller.signal);

    // The model name is old, or the model is closed to new users? Look for another model and try it
    if (res.status === 404) {
      const firstBody = await res.text();
      const next = await tryFallbackModels(firstBody, modelInUse, prompt, controller.signal);
      if (!next) {
        console.error(`Gemini API 404 (model ${modelInUse}):`, apiMessage(firstBody));
        throw new Error(explainError(404, firstBody, modelInUse));
      }
      console.warn(`Gemini model "${modelInUse}" did not work, using "${next.model}".`);
      modelInUse = next.model;
      res = next.res;
    }

    if (!res.ok) {
      const body = await res.text();
      console.error(`Gemini API ${res.status} (model ${modelInUse}):`, apiMessage(body));
      throw new Error(explainError(res.status, body, modelInUse));
    }

    const data = await res.json();
    if (data?.promptFeedback?.blockReason) {
      throw new Error(`Gemini blocked the request (${data.promptFeedback.blockReason}). Try a different topic.`);
    }
    const text = (data?.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('');
    if (!text) throw new Error('Gemini returned an empty answer. Please try again.');

    return extractJsonArray(text).map(validateItem).filter(Boolean);
  } catch (err) {
    if (err.name === 'AbortError') throw new Error('Gemini did not answer within 60 seconds. Please try again.');
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { generateQuestions, validateItem };
