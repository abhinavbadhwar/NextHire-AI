const InterviewReport = require('../models/InterviewReport');
const InterviewSession = require('../models/InterviewSession');
const ai = require('../services/ai.service');
const { htmlToPdf } = require('../services/resume.service');
const { httpError } = require('../utils/status');

async function readResume(file) {
  if (!file) return '';
  const pdfParse = require('pdf-parse/lib/pdf-parse.js');
  const { text } = await pdfParse(file.buffer);
  return text.slice(0, 12000);
}

// ---------- strategy report ----------
exports.strategy = async (req, res) => {
  const { jobDescription = '', selfDescription = '', title = '' } = req.body;
  if (jobDescription.trim().length < 30) throw httpError(400, 'Please paste the job description (at least a few lines).');
  const resumeText = await readResume(req.file);
  if (!resumeText && !selfDescription.trim()) throw httpError(400, 'Upload your resume (PDF) or write a short self-description.');
  const report = await ai.generateStrategy({ jobDescription, resumeText, selfDescription });
  const doc = await InterviewReport.create({ ...report, title: title || report.title || 'Interview strategy', jobDescription, user: req.user._id });
  res.status(201).json(doc);
};
exports.reports = async (req, res) => res.json(await InterviewReport.find({ user: req.user._id }).sort({ createdAt: -1 }));
exports.removeReport = async (req, res) => { await InterviewReport.deleteOne({ _id: req.params.id, user: req.user._id }); res.json({ message: 'Deleted' }); };

// ---------- structured mock interview sessions ----------
const TYPES = ['Technical', 'HR', 'Behavioural', 'DSA', 'System Design'];
const ctxOf = s => ({ type: s.type, difficulty: s.difficulty, context: s.context });

async function finish(s) {
  const answered = s.turns.filter(t => t.answer && t.answer !== '(skipped)');
  const all = s.turns.filter(t => t.answer);
  const avg = all.length ? all.reduce((a, t) => a + (t.score || 0), 0) / all.length : 0;
  const summary = answered.length ? await ai.summarize({ ...ctxOf(s), turns: all }) : { strengths: [], improvements: ['Answer at least one question to get feedback.'], verdict: 'No answers were given.' };
  s.overall = { ...summary, score: Math.round(avg * 10) / 10 };
  s.status = 'completed';
}

async function activeSession(req) {
  const s = await InterviewSession.findOne({ _id: req.params.id, user: req.user._id });
  if (!s) throw httpError(404, 'Interview not found.');
  if (s.status !== 'active') throw httpError(400, 'This interview is already finished.');
  return s;
}

exports.startMock = async (req, res) => {
  const { type = 'Technical', difficulty = 'Medium', context = '', count = 5 } = req.body;
  if (!TYPES.includes(type)) throw httpError(400, 'Invalid interview type.');
  if (!['Easy', 'Medium', 'Hard'].includes(difficulty)) throw httpError(400, 'Invalid difficulty.');
  if (context.trim().length < 3) throw httpError(400, 'Tell the interviewer which role you are practising for.');
  const total = [5, 8, 10].includes(Number(count)) ? Number(count) : 5;
  const question = await ai.nextQuestion({ type, difficulty, context, asked: [] });
  res.status(201).json(await InterviewSession.create({ user: req.user._id, type, difficulty, context: context.slice(0, 3000), total, turns: [{ question }] }));
};

exports.answer = async (req, res) => {
  const s = await activeSession(req);
  const turn = s.turns[s.turns.length - 1];
  const answer = (req.body.answer || '').trim();
  if (!req.body.skip && answer.length < 3) throw httpError(400, 'Please write your answer first.');
  if (req.body.skip) Object.assign(turn, { answer: '(skipped)', score: 0, feedback: 'You skipped this question.', ideal: '' });
  else {
    const ev = await ai.evaluateAnswer({ ...ctxOf(s), question: turn.question, answer });
    Object.assign(turn, { answer, score: ev.score, feedback: ev.feedback, ideal: ev.ideal });
  }
  if (s.turns.length < s.total) s.turns.push({ question: await ai.nextQuestion({ ...ctxOf(s), asked: s.turns.map(t => t.question) }) });
  else await finish(s);
  res.json(await s.save());
};

exports.hint = async (req, res) => {
  const s = await activeSession(req);
  const turn = s.turns[s.turns.length - 1];
  const hint = await ai.hint({ ...ctxOf(s), question: turn.question });
  turn.hintUsed = true; await s.save();
  res.json({ hint });
};

exports.endMock = async (req, res) => {
  const s = await activeSession(req);
  if (!s.turns[s.turns.length - 1].answer) s.turns.pop();
  if (!s.turns.length) { await s.deleteOne(); return res.json({ deleted: true }); }
  await finish(s);
  res.json(await s.save());
};

exports.sessions = async (req, res) => res.json(await InterviewSession.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(100));
exports.removeSession = async (req, res) => { await InterviewSession.deleteOne({ _id: req.params.id, user: req.user._id }); res.json({ message: 'Deleted' }); };

// ---------- question bank ----------
exports.practice = async (req, res) => {
  const { topic = '', difficulty = 'Medium', count = 5 } = req.body;
  if (topic.trim().length < 2) throw httpError(400, 'Choose or type a topic.');
  res.json({ items: await ai.practiceQuestions({ topic: topic.slice(0, 80), difficulty, count: Math.min(Number(count) || 5, 10) }) });
};

// ---------- ATS resume ----------
exports.resume = async (req, res) => {
  const { jobDescription = '', selfDescription = '' } = req.body;
  if (jobDescription.trim().length < 30) throw httpError(400, 'Please paste the job description.');
  const resumeText = await readResume(req.file);
  if (!resumeText && !selfDescription.trim()) throw httpError(400, 'Upload your resume (PDF) or describe your background.');
  const html = await ai.generateResumeHtml({ jobDescription, resumeText, selfDescription });
  const pdf = await htmlToPdf(html);
  res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': 'attachment; filename="ATS-Resume.pdf"' }).send(pdf);
};
