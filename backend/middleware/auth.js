const jwt = require('jsonwebtoken');
const User = require('../models/User');
const BlacklistToken = require('../models/BlacklistToken');

exports.protect = async (req, res, next) => {
  try {
    const token = (req.headers.authorization || '').replace('Bearer ', '');
    if (!token) return res.status(401).json({ message: 'Please log in.' });
    if (await BlacklistToken.exists({ token })) return res.status(401).json({ message: 'Session ended. Please log in again.' });
    const { id, iat } = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(id);
    if (!user) return res.status(401).json({ message: 'Account not found.' });
    if (user.passwordChangedAt && iat < Math.floor(user.passwordChangedAt / 1000)) throw new Error('old');
    req.user = user; req.token = token;
    next();
  } catch { res.status(401).json({ message: 'Invalid or expired session.' }); }
};

exports.allow = (...roles) => (req, res, next) =>
  roles.includes(req.user.role) ? next() : res.status(403).json({ message: 'You do not have access to this.' });
