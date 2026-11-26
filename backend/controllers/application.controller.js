const Application = require('../models/Application');
const { STATUSES, canMove, httpError } = require('../utils/status');

const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const SORTS = { newest: { appliedDate: -1 }, oldest: { appliedDate: 1 }, company: { company: 1 } };

exports.list = async (req, res) => {
  const { q, status, from, to, sort } = req.query;
  const filter = { user: req.user._id };
  if (status && STATUSES.includes(status)) filter.status = status;
  if (q) { const r = new RegExp(esc(q), 'i'); filter.$or = [{ company: r }, { role: r }]; }
  if (from || to) filter.appliedDate = { ...(from && { $gte: new Date(from) }), ...(to && { $lte: new Date(to + 'T23:59:59') }) };
  res.json(await Application.find(filter).sort(SORTS[sort] || { order: 1, createdAt: -1 }));
};

exports.create = async (req, res) => {
  const { company, role, status = 'Applied' } = req.body;
  if (!company || !role) throw httpError(400, 'Company and role are required.');
  if (!STATUSES.includes(status)) throw httpError(400, 'Invalid status.');
  const order = await Application.countDocuments({ user: req.user._id, status });
  res.status(201).json(await Application.create({ ...req.body, user: req.user._id, order }));
};

exports.update = async (req, res) => {
  const app = await Application.findOne({ _id: req.params.id, user: req.user._id });
  if (!app) throw httpError(404, 'Application not found.');
  if (req.body.status && !canMove(app.status, req.body.status))
    throw httpError(400, `Cannot move from ${app.status} to ${req.body.status}.`);
  ['company', 'role', 'status', 'location', 'salary', 'link', 'notes', 'appliedDate'].forEach(k => { if (req.body[k] !== undefined) app[k] = req.body[k]; });
  res.json(await app.save());
};

exports.remove = async (req, res) => {
  await Application.deleteOne({ _id: req.params.id, user: req.user._id });
  res.json({ message: 'Deleted' });
};

// Drag-and-drop: change status (validated by the state graph) and re-sequence the column order
exports.move = async (req, res) => {
  const { status, index } = req.body;
  if (!STATUSES.includes(status)) throw httpError(400, 'Invalid status.');
  const app = await Application.findOne({ _id: req.params.id, user: req.user._id });
  if (!app) throw httpError(404, 'Application not found.');
  if (!canMove(app.status, status)) throw httpError(400, `Cannot move from ${app.status} to ${status}.`);
  app.status = status; await app.save();
  const column = await Application.find({ user: req.user._id, status, _id: { $ne: app._id } }).sort({ order: 1, createdAt: -1 });
  const at = Number.isInteger(index) ? Math.max(0, Math.min(index, column.length)) : column.length;
  column.splice(at, 0, app);
  await Application.bulkWrite(column.map((a, n) => ({ updateOne: { filter: { _id: a._id }, update: { $set: { order: n } } } })));
  res.json(app);
};
