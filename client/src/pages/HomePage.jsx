import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createRoom } from '../services/websocket.js';

export default function HomePage() {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [roomId, setRoomId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleCreate = async () => {
    if (!name.trim()) {
      setError('Please enter your name');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const newRoomId = await createRoom();
      navigate(`/room/${newRoomId}?name=${encodeURIComponent(name.trim())}`);
    } catch {
      setError('Failed to create room. Is the server running?');
    } finally {
      setLoading(false);
    }
  };

  const handleJoin = () => {
    if (!name.trim()) {
      setError('Please enter your name');
      return;
    }
    if (!roomId.trim()) {
      setError('Please enter a room ID');
      return;
    }
    navigate(`/room/${roomId.trim()}?name=${encodeURIComponent(name.trim())}`);
  };

  return (
    <div className="min-h-screen flex items-center justify-center relative overflow-hidden">
      {/* Background gradient orbs */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -left-40 w-96 h-96 bg-purple-600/20 rounded-full blur-3xl" />
        <div className="absolute -bottom-40 -right-40 w-96 h-96 bg-blue-600/20 rounded-full blur-3xl" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-violet-900/10 rounded-full blur-3xl" />
      </div>

      <div className="glass glow-purple rounded-2xl p-10 w-full max-w-md animate-fade-in relative z-10">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold gradient-text mb-2">CRDT Editor</h1>
          <p className="text-slate-400 text-sm">
            Real-time collaborative text editing with conflict-free replication
          </p>
        </div>

        <div className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5 uppercase tracking-wider">
              Display Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Your name"
              className="w-full px-4 py-2.5 rounded-lg bg-black/40 border border-purple-500/20 text-white placeholder-slate-500 focus:outline-none focus:border-purple-500/50 focus:ring-1 focus:ring-purple-500/30 transition-all"
              onKeyDown={(e) => e.key === 'Enter' && handleCreate()}
            />
          </div>

          <button
            onClick={handleCreate}
            disabled={loading}
            className="w-full py-2.5 rounded-lg bg-gradient-to-r from-violet-600 to-blue-600 text-white font-medium hover:from-violet-500 hover:to-blue-500 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? 'Creating...' : 'Create New Document'}
          </button>

          <div className="flex items-center gap-3 my-2">
            <div className="flex-1 h-px bg-purple-500/20" />
            <span className="text-xs text-slate-500 uppercase">or join</span>
            <div className="flex-1 h-px bg-purple-500/20" />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5 uppercase tracking-wider">
              Room ID
            </label>
            <input
              type="text"
              value={roomId}
              onChange={(e) => setRoomId(e.target.value)}
              placeholder="Paste room ID"
              className="w-full px-4 py-2.5 rounded-lg bg-black/40 border border-purple-500/20 text-white placeholder-slate-500 focus:outline-none focus:border-purple-500/50 focus:ring-1 focus:ring-purple-500/30 transition-all font-mono text-sm"
              onKeyDown={(e) => e.key === 'Enter' && handleJoin()}
            />
          </div>

          <button
            onClick={handleJoin}
            className="w-full py-2.5 rounded-lg border border-purple-500/30 text-purple-300 font-medium hover:bg-purple-500/10 transition-all"
          >
            Join Document
          </button>

          {error && (
            <p className="text-red-400 text-sm text-center animate-fade-in">{error}</p>
          )}
        </div>

        <div className="mt-8 pt-6 border-t border-purple-500/10">
          <div className="grid grid-cols-3 gap-4 text-center">
            <Feature label="CRDT" desc="Conflict-free" />
            <Feature label="WebSocket" desc="Real-time" />
            <Feature label="Vector Clocks" desc="Ordering" />
          </div>
        </div>
      </div>
    </div>
  );
}

function Feature({ label, desc }) {
  return (
    <div>
      <div className="text-xs font-semibold text-purple-400">{label}</div>
      <div className="text-[10px] text-slate-500">{desc}</div>
    </div>
  );
}
