require('dotenv').config({ override: true }); // values in backend/.env win over old terminal variables
const http = require('http');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const jwt = require('jsonwebtoken');
const { Server } = require('socket.io');
const connectDB = require('./config/db');
const routes = require('./routes');
const User = require('./models/User');
const BlacklistToken = require('./models/BlacklistToken');
const Booking = require('./models/Booking');

const app = express();
const server = http.createServer(app);
app.set('trust proxy', 1);
const CLIENT = process.env.CLIENT_URL || 'http://localhost:5173';

app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(cors({ origin: CLIENT, credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use(morgan('dev'));
app.get('/', (req, res) => res.json({ name: 'NextHire AI API', status: 'running' }));
app.use('/api', routes);
app.use((err, req, res, next) => {
  if (err.name === 'ValidationError') err.status = 400;
  if (err.code === 'LIMIT_FILE_SIZE') { err.status = 400; err.message = 'File too large (max 5 MB).'; }
  if (!err.status || err.status >= 500) console.error(err.message);
  res.status(err.status || 500).json({ message: err.message || 'Server error' });
});

// ---------- Socket.io: notifications + WebRTC signaling ----------
const io = new Server(server, { cors: { origin: CLIENT, credentials: true } });
app.set('io', io);

io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token;
    if (!token || (await BlacklistToken.exists({ token }))) throw new Error('no token');
    const { id } = jwt.verify(token, process.env.JWT_SECRET);
    socket.user = await User.findById(id).select('name role');
    if (!socket.user) throw new Error('no user');
    next();
  } catch { next(new Error('unauthorized')); }
});

io.on('connection', socket => {
  socket.join(`user:${socket.user._id}`); // personal room for notifications
  if (['user', 'admin'].includes(socket.user.role)) socket.join('students'); // live 'new job' broadcasts

  socket.on('room:join', async ({ roomId }, ack) => {
    const vi = await Booking.findOne({ roomId, status: 'confirmed' });
    const ok = vi && [vi.student, vi.interviewer].some(x => x.equals(socket.user._id));
    if (!ok) return ack?.({ error: 'You are not allowed in this room.' });
    socket.join(roomId);
    socket.to(roomId).emit('room:peer-joined', { name: socket.user.name });
    ack?.({ ok: true });
  });

  // WebRTC offer / answer / ICE candidates are simply relayed to the other peer
  socket.on('signal', ({ roomId, data }) => { if (socket.rooms.has(roomId)) socket.to(roomId).emit('signal', data); });
  socket.on('room:leave', ({ roomId }) => { socket.leave(roomId); socket.to(roomId).emit('room:peer-left'); });
  socket.on('disconnecting', () => {
    for (const r of socket.rooms) if (r !== socket.id && !r.startsWith('user:')) socket.to(r).emit('room:peer-left');
  });
});

const PORT = process.env.PORT || 5001;
connectDB()
  .then(() => server.listen(PORT, () => {
    const key = (process.env.LLM_API_KEY || '').trim();
    console.log(`\n  NextHire AI API -> http://localhost:${PORT}`);
    if (key) {
      console.log(`  AI: hosted Llama, models: ${process.env.LLM_MODEL || 'llama-3.1-8b-instant,llama-3.3-70b-versatile'}`);
      if (!key.startsWith('gsk_')) console.log('  WARNING: LLM_API_KEY does not start with gsk_ - use a key from console.groq.com/keys (Groq, not xAI Grok).');
    } else {
      console.log(`  AI: LLM_API_KEY is empty -> using local Ollama (${process.env.OLLAMA_MODEL || 'qwen2.5:3b'}). Paste your Groq key in backend/.env to use hosted Llama.`);
    }
    console.log('');
  }))
  .catch(err => {
    console.error('\n  Could not connect to MongoDB:', err.message);
    console.error('  Start MongoDB locally, or put a MongoDB Atlas URL in backend/.env (MONGO_URI).\n');
    process.exit(1);
  });
