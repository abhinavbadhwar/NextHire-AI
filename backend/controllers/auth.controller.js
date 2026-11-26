const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const BlacklistToken = require('../models/BlacklistToken');
const { httpError } = require('../utils/status');

const sign = u => jwt.sign({ id: u._id }, process.env.JWT_SECRET, { expiresIn: '7d' });
const view = u => ({ id: u._id, name: u.name, email: u.email, role: u.role, profile: u.profile });

exports.register = async (req, res) => {
  const { name, email, password, role } = req.body;
  if (!name || !email || !password || password.length < 6) throw httpError(400, 'Name, email and a password of 6+ characters are required.');
  if (await User.exists({ email: email.toLowerCase() })) throw httpError(409, 'This email is already registered.');
  const user = await User.create({
    name, email, password: await bcrypt.hash(password, 12), // 12 salt rounds
    role: ['interviewer', 'recruiter'].includes(role) ? role : 'user' // admin cannot be self-assigned
  });
  res.status(201).json({ token: sign(user), user: view(user) });
};

exports.login = async (req, res) => {
  const { email = '', password = '' } = req.body;
  const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
  if (!user || !(await bcrypt.compare(password, user.password))) throw httpError(401, 'Invalid email or password.');
  res.json({ token: sign(user), user: view(user) });
};

exports.logout = async (req, res) => {
  const { exp } = jwt.decode(req.token);
  await BlacklistToken.create({ token: req.token, expiresAt: new Date(exp * 1000) });
  res.json({ message: 'Logged out' });
};

exports.me = (req, res) => res.json({ user: view(req.user) });
