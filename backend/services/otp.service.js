const crypto = require('crypto');
const Otp = require('../models/Otp');
const { httpError } = require('../utils/status');
const hash = c => crypto.createHmac('sha256', process.env.JWT_SECRET).update(c).digest('hex');

// Brevo HTTP API: works on hosts that block SMTP ports
async function mail(to, code) {
  if (!process.env.BREVO_API_KEY) {
    if (process.env.NODE_ENV === 'production') throw httpError(500, 'Email is not configured.');
    return console.log(`OTP for ${to}: ${code}`);
  }
  const r = await fetch('https://api.brevo.com/v3/smtp/email', { method: 'POST',
    headers: { 'api-key': process.env.BREVO_API_KEY, 'content-type': 'application/json' },
    body: JSON.stringify({ sender: { name: 'NextHire AI', email: process.env.MAIL_FROM }, to: [{ email: to }],
      subject: 'Your NextHire AI code', textContent: `Your code is ${code}. It expires in 10 minutes.` }) });
  if (!r.ok) throw httpError(502, 'Could not send the email. Try again.');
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
