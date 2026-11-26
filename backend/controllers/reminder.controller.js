const Reminder = require('../models/Reminder');
const { httpError } = require('../utils/status');

exports.list = async (req, res) =>
  res.json(await Reminder.find({ user: req.user._id }).populate('application', 'company role').sort({ completed: 1, dueDate: 1 }));

exports.create = async (req, res) => {
  const { title, dueDate, application } = req.body;
  if (!title || !dueDate) throw httpError(400, 'Title and due date are required.');
  const r = await Reminder.create({ user: req.user._id, title, dueDate, application: application || null });
  res.status(201).json(await r.populate('application', 'company role'));
};

exports.toggle = async (req, res) => {
  const r = await Reminder.findOne({ _id: req.params.id, user: req.user._id });
  if (!r) throw httpError(404, 'Reminder not found.');
  r.completed = !r.completed; await r.save();
  res.json(r);
};

exports.remove = async (req, res) => {
  await Reminder.deleteOne({ _id: req.params.id, user: req.user._id });
  res.json({ message: 'Deleted' });
};
