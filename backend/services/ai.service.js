// All AI calls live here. Controllers never talk to the AI directly.
// This version talks to a LOCAL model through Ollama (no API key, no internet needed).

const { z } = require('zod');

const OLLAMA_URL = process.env.OLLAMA_URL || 'http://127.0.0.1:11434';
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'qwen2.5:3b';

// Accepts a plain string, or a [{role, parts:[{text}]}] array.
const toMessages = (system, contents) => {
  const messages = [];
  if (system) messages.push({ role: 'system', content: system });
  if (typeof contents === 'string') {
    messages.push({ role: 'user', content: contents });
  } else {
    for (const m of contents) {
      messages.push({
        role: m.role === 'model' ? 'assistant' : 'user',
        content: (m.parts || []).map(p => p.text).join('')
      });
    }
  }
  return messages;
};

async function generate({ system, contents, json = false }) {
  try {
    const res = await fetch(`${OLLAMA_URL}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: OLLAMA_MODEL,
        messages: toMessages(system, contents),
        stream: false,
        ...(json && { format: 'json' }),
        options: { temperature: 0.7, num_ctx: 4096 }
      }),
      signal: AbortSignal.timeout(5 * 60 * 1000) // local models can be slow: allow 5 min
    });
    if (!res.ok) throw new Error(`Ollama returned ${res.status}: ${await res.text()}`);
    const data = await res.json();
    return data.message?.content || '';
  } catch (e) {
    const down = e.cause?.code === 'ECONNREFUSED' || /fetch failed/.test(e.message);
    throw Object.assign(
      new Error(down
        ? 'Cannot reach Ollama. Open the Ollama app (or run "ollama serve") and try again.'
        : 'AI service error: ' + (e.message || 'try again')),
      { status: down ? 503 : 502 }
    );
  }
}

// ---- Zod contract for the strategy report ----
const QA = z.object({ question: z.string(), intention: z.string().optional().default(''), answer: z.string() });
const severity = z.preprocess(v => String(v).toLowerCase(), z.enum(['low', 'medium', 'high']));
const ReportSchema = z.object({
  title: z.string().optional(),
  matchScore: z.coerce.number().min(0).max(100),
  summary: z.string(),
  technicalQuestions: z.array(QA),
  behavioralQuestions: z.array(QA),
  skillGaps: z.array(z.object({ skill: z.string(), severity, tip: z.string().optional().default('') })),
  preparationPlan: z.array(z.object({ day: z.coerce.number(), focus: z.string(), tasks: z.array(z.string()) }))
});

const parseJson = t => JSON.parse(t.replace(/```json|```/g, '').trim());

exports.generateStrategy = async ({ jobDescription, resumeText, selfDescription }) => {
  const system = `You are an expert career coach and technical interviewer for campus placements.
Compare the candidate with the job description and reply with ONLY valid JSON of this exact shape:
{"title": string (e.g. "Frontend Developer at Acme"), "matchScore": number 0-100, "summary": string (3 sentences),
"technicalQuestions": [{"question": string, "intention": string, "answer": string}] (6 items),
"behavioralQuestions": [{"question": string, "intention": string, "answer": string}] (4 items),
"skillGaps": [{"skill": string, "severity": "low"|"medium"|"high", "tip": string}] (3-6 items),
"preparationPlan": [{"day": number, "focus": string, "tasks": [string]}] (7 days)}
Be honest with matchScore. Answers are concise model answers (3-5 sentences).`;
  const prompt = `JOB DESCRIPTION:\n${jobDescription}\n\nCANDIDATE RESUME:\n${resumeText || '(not provided)'}\n\nCANDIDATE SELF-DESCRIPTION:\n${selfDescription || '(not provided)'}`;
  for (let attempt = 0; attempt < 2; attempt++) {
    let text;
    try { text = await generate({ system, contents: prompt, json: true }); }
    catch (e) { throw e; }
    try { return ReportSchema.parse(parseJson(text)); } catch { /* retry once on bad JSON */ }
  }
  throw Object.assign(new Error('The AI returned an unexpected format. Please try again.'), { status: 502 });
};

exports.mockReply = async ({ context, history }) => {
  const system = `You are a friendly but professional hiring manager interviewing a fresher for: ${context}.
Rules: ask ONE question at a time. After each candidate answer give 1-2 sentences of feedback, then ask the next question.
Mix technical and behavioural questions. Keep replies under 90 words, plain text only.
After about 8 questions, or if asked to end, give an overall score out of 10, strengths and improvements.`;
  const contents = [{ role: 'user', parts: [{ text: 'Please begin the interview.' }] },
    ...history.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: String(m.text) }] }))];
  return (await generate({ system, contents })).trim();
};

exports.generateResumeHtml = async ({ jobDescription, resumeText, selfDescription }) => {
  const system = `You write ATS-optimised resumes. Output ONE complete, self-contained HTML document (inline CSS, A4, single column,
no tables, no images, standard headings: Summary, Skills, Experience, Projects, Education). Tailor wording and keywords to the job description.
Use ONLY facts from the candidate's input; never invent employers, degrees or numbers. Output raw HTML only, no markdown fences.`;
  const html = await generate({ system, contents: `JOB DESCRIPTION:\n${jobDescription}\n\nCANDIDATE RESUME:\n${resumeText || '(none)'}\n\nCANDIDATE NOTES:\n${selfDescription || '(none)'}` });
  return html.replace(/```html|```/g, '').trim();
};

// ================= Mock interview sessions & question bank =================
async function jsonCall(system, prompt, schema) {
  for (let i = 0; i < 2; i++) {
    const text = await generate({ system, contents: prompt, json: true });
    try { return schema.parse(parseJson(text)); } catch { /* retry once on bad JSON */ }
  }
  throw Object.assign(new Error('The AI returned an unexpected format. Please try again.'), { status: 502 });
}

const persona = ({ type, difficulty, context }) =>
  `You are an experienced ${type} interviewer running a ${difficulty}-level campus interview for: ${context}.`;

exports.nextQuestion = async ({ type, difficulty, context, asked }) => {
  const text = await generate({
    system: `${persona({ type, difficulty, context })} Ask exactly ONE new question. Output only the question text, no preamble or numbering.`,
    contents: asked.length ? `Questions already asked (do not repeat or rephrase): ${JSON.stringify(asked)}` : 'Ask the first question.'
  });
  return text.trim().replace(/^["']|["']$/g, '');
};

const EvalSchema = z.object({ score: z.coerce.number().min(0).max(10), feedback: z.string(), ideal: z.string() });
exports.evaluateAnswer = ({ type, difficulty, context, question, answer }) => jsonCall(
  `${persona({ type, difficulty, context })} Evaluate the candidate's answer fairly but strictly. Reply ONLY with JSON:
{"score": number 0-10, "feedback": string (2-3 sentences: what was good, what was missing), "ideal": string (concise model answer, 3-5 sentences)}`,
  `QUESTION: ${question}\n\nCANDIDATE ANSWER: ${answer}`, EvalSchema);

const SummarySchema = z.object({ strengths: z.array(z.string()), improvements: z.array(z.string()), verdict: z.string() });
exports.summarize = ({ type, difficulty, context, turns }) => jsonCall(
  `${persona({ type, difficulty, context })} The interview is over. Reply ONLY with JSON:
{"strengths": [string] (2-4), "improvements": [string] (2-4, actionable), "verdict": string (2 sentences: overall readiness)}`,
  turns.map((t, i) => `Q${i + 1}: ${t.question}\nAnswer: ${t.answer}\nScore: ${t.score}/10`).join('\n\n'), SummarySchema);

exports.hint = async ({ type, difficulty, context, question }) =>
  (await generate({
    system: `${persona({ type, difficulty, context })} Give a short hint (max 2 sentences) that nudges the candidate in the right direction without giving away the answer. Plain text.`,
    contents: question
  })).trim();

const PracticeSchema = z.object({ items: z.array(z.object({ question: z.string(), answer: z.string() })) });
exports.practiceQuestions = async ({ topic, difficulty, count }) =>
  (await jsonCall(
    'You create interview practice questions for freshers. Reply ONLY with JSON: {"items": [{"question": string, "answer": string (clear model answer, 2-4 sentences)}]}',
    `Create ${count} ${difficulty}-level interview questions on: ${topic}.`, PracticeSchema)).items;
