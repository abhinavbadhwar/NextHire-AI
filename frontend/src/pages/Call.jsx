import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { connectSocket } from '../socket';
import { useAuth } from '../context/AuthContext';

// Peer-to-peer WebRTC call. Socket.io only relays the offer / answer / ICE messages.
export default function Call() {
  const { roomId } = useParams();
  const nav = useNavigate();
  const { user } = useAuth();
  const back = user.role === 'interviewer' ? '/interviewer' : '/sessions';
  const localRef = useRef(null), remoteRef = useRef(null), streamRef = useRef(null);
  const [status, setStatus] = useState('Starting camera...');
  const [muted, setMuted] = useState(false);
  const [camOff, setCamOff] = useState(false);

  useEffect(() => {
    let cancelled = false, pc, stream;
    const socket = connectSocket();
    let chain = Promise.resolve(); // process signals one at a time, in order

    const onPeerJoined = async () => {
      setStatus('Connecting...');
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      socket.emit('signal', { roomId, data: { sdp: pc.localDescription } });
    };
    const handleSignal = async ({ sdp, candidate }) => {
      if (sdp) {
        await pc.setRemoteDescription(sdp);
        if (sdp.type === 'offer') {
          const answer = await pc.createAnswer();
          await pc.setLocalDescription(answer);
          socket.emit('signal', { roomId, data: { sdp: pc.localDescription } });
        }
      } else if (candidate) { try { await pc.addIceCandidate(candidate); } catch { /* ignore */ } }
    };
    const onSignal = msg => { chain = chain.then(() => handleSignal(msg)).catch(() => {}); };
    const onPeerLeft = () => { setStatus('The other person left the call.'); if (remoteRef.current) remoteRef.current.srcObject = null; };

    (async () => {
      try { stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true }); }
      catch { setStatus('Camera / microphone permission was denied.'); return; }
      if (cancelled) { stream.getTracks().forEach(t => t.stop()); return; }
      streamRef.current = stream; localRef.current.srcObject = stream;

      pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] }); // no TURN server
      stream.getTracks().forEach(t => pc.addTrack(t, stream));
      pc.ontrack = e => { remoteRef.current.srcObject = e.streams[0]; setStatus('Connected'); };
      pc.onicecandidate = e => { if (e.candidate) socket.emit('signal', { roomId, data: { candidate: e.candidate } }); };

      socket.on('room:peer-joined', onPeerJoined);
      socket.on('signal', onSignal);
      socket.on('room:peer-left', onPeerLeft);
      socket.emit('room:join', { roomId }, res => setStatus(res?.error || 'Waiting for the other person to join...'));
    })();

    return () => {
      cancelled = true;
      socket.emit('room:leave', { roomId });
      socket.off('room:peer-joined', onPeerJoined); socket.off('signal', onSignal); socket.off('room:peer-left', onPeerLeft);
      stream?.getTracks().forEach(t => t.stop());
      pc?.close();
    };
  }, [roomId]);

  const toggle = (kind, setter, value) => {
    streamRef.current?.getTracks().filter(t => t.kind === kind).forEach(t => (t.enabled = value));
    setter(!value);
  };

  return (
    <div>
      <div className="mb-4 flex items-center justify-between">
        <div><h1 className="text-xl font-bold">Live interview</h1><p className="text-sm text-slate-500">{status}</p></div>
        <button className="btn bg-rose-600 text-white hover:bg-rose-700" onClick={() => nav(back)}>Leave call</button>
      </div>
      <div className="relative overflow-hidden rounded-2xl bg-slate-900" style={{ aspectRatio: '16/9' }}>
        <video ref={remoteRef} autoPlay playsInline className="h-full w-full object-cover" />
        <video ref={localRef} autoPlay playsInline muted className="absolute bottom-4 right-4 w-48 rounded-xl border-2 border-white/60 bg-black object-cover shadow-lg" />
      </div>
      <div className="mt-4 flex justify-center gap-3">
        <button className="btn-ghost" onClick={() => toggle('audio', setMuted, muted)}>{muted ? '🔇 Unmute' : '🎤 Mute'}</button>
        <button className="btn-ghost" onClick={() => toggle('video', setCamOff, camOff)}>{camOff ? '📷 Camera on' : '📷 Camera off'}</button>
      </div>
    </div>
  );
}
