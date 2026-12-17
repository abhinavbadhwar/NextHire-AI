const crypto = require('crypto');
const nodemailer = require('nodemailer');
const Otp = require('../models/Otp');
const { httpError } = require('../utils/status');
const hash = c => crypto.createHmac('sha256', process.env.JWT_SECRET).update(c).digest('hex');

// Sends from our own Gmail account over SMTP (needs a Google app password)
const mailer = () => nodemailer.createTransport({ service: 'gmail', connectionTimeout: 10000,
  auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } });

async function mail(to, code) {
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
    if (process.env.NODE_ENV === 'production') throw httpError(500, 'Email is not configured.');
    return console.log(`OTP for ${to}: ${code}`);
  }
  try {
    await mailer().sendMail({ from: `"NextHire AI" <${process.env.SMTP_USER}>`, to,
      subject: 'Your NextHire AI code', text: `Your code is ${code}. It expires in 10 minutes.` });
  } catch (e) {
    console.error('Email failed:', e.message);
    await Otp.deleteMany({ email: to }); // allow an immediate retry
    throw httpError(502, 'Could not send the email. Try again.');
  }
}

exports.send = async (email, purpose) => {
  if (await Otp.exists({ email, purpose, createdAt: { $gt: new Date(Date.now() - 30000) } }))
    throw httpError(429, 'Please wait 30 seconds before asking for a new code.');
  const code = String(crypto.randomInt(100000, 1000000));
  await Otp.deleteMany({ email, purpose });
  await Otp.create({ email, purpose, hash: hash(code) });
  await mail(email, code);
};

exports.check = async (email, purpose, code) => {
  const o = await Otp.findOneAndUpdate({ email, purpose }, { $inc: { tries: 1 } });
  if (!o || o.tries >= 5 || o.hash !== hash(String(code))) throw httpError(400, 'Wrong or expired code.');
  await o.deleteOne();
};
