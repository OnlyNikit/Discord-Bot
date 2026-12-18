// ============================================================
// geminiService.js  -  Gemini AI se quiz ke DRAFT questions banwata hai.
// Ye sidha students ko nahi jaate. Admin /quizadmin review se approve karta hai.
// (Library ki jagah seedha REST API use ki hai, taaki extra package na lage.)
// ============================================================
const { geminiApiKey, geminiModel } = require('../config');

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
  if (start === -1 || end === -1) throw new Error('AI ne valid JSON nahi diya.');
  return JSON.parse(cleaned.slice(start, end + 1));
}

// Ek question sahi format mein hai ya nahi. Galat ho toh null.
function validateItem(item) {
  if (!item || typeof item.question !== 'string') return null;
  const question = item.question.trim();
  if (question.length < 10 || question.length > 300) return null;

  if (!Array.isArray(item.options) || item.options.length !== 4) return null;
  const options = item.options.map((o) => (typeof o === 'string' ? o.trim() : ''));
  if (options.some((o) => o.length < 1 || o.length > 100)) return null;
  if (new Set(options.map((o) => o.toLowerCase())).size !== 4) return null; // sab alag hone chahiye

  if (!Number.isInteger(item.correctIndex) || item.correctIndex < 0 || item.correctIndex > 3) return null;

  const explanation = typeof item.explanation === 'string' ? item.explanation.trim().slice(0, 300) : '';
  return { question, options, correctIndex: item.correctIndex, explanation };
}

async function generateQuestions({ domain, topic, difficulty, count }) {
  if (!geminiApiKey) throw new Error('GEMINI_API_KEY set nahi hai (hosting ke Environment mein daalo).');

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(geminiModel)}:generateContent`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 45000);

  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': geminiApiKey },
      body: JSON.stringify({
        contents: [{ parts: [{ text: buildPrompt({ domain, topic, difficulty, count }) }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.7 },
      }),
      signal: controller.signal,
    });

    if (!res.ok) {
      const body = await res.text();
      throw new Error(`Gemini API error ${res.status}: ${body.slice(0, 200)}`);
    }

    const data = await res.json();
    const text = (data?.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('');
    if (!text) throw new Error('Gemini ne khaali jawab diya.');

    return extractJsonArray(text).map(validateItem).filter(Boolean);
  } catch (err) {
    if (err.name === 'AbortError') throw new Error('Gemini ne time pe jawab nahi diya, dobara try karo.');
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { generateQuestions, validateItem };
