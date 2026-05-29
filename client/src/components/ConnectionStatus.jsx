import { useEditorStore } from '../store/editorStore.js';

const STATUS_CONFIG = {
  connected: { color: 'bg-emerald-400', label: 'Connected', pulse: false },
  connecting: { color: 'bg-yellow-400', label: 'Connecting...', pulse: true },
  reconnecting: { color: 'bg-yellow-400', label: 'Reconnecting...', pulse: true },
  disconnected: { color: 'bg-red-400', label: 'Disconnected', pulse: true },
  error: { color: 'bg-red-400', label: 'Connection Error', pulse: true },
  failed: { color: 'bg-red-400', label: 'Connection Failed', pulse: false },
};

export default function ConnectionStatus() {
  const { connectionStatus, reconnectAttempt, syncState, vectorClock } = useEditorStore();
  const config = STATUS_CONFIG[connectionStatus] ?? STATUS_CONFIG.disconnected;

  return (
    <footer className="glass border-t border-purple-500/10 px-4 py-2 flex items-center justify-between text-xs shrink-0">
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
          <span
            className={`w-2 h-2 rounded-full ${config.color} ${config.pulse ? 'animate-pulse-glow' : ''}`}
          />
          <span className="text-slate-400">
            {config.label}
            {connectionStatus === 'reconnecting' && reconnectAttempt > 0 && (
              <span className="text-slate-500"> (attempt {reconnectAttempt})</span>
            )}
          </span>
        </div>

        <div className="text-slate-500">
          Sync: <span className="text-purple-400">{syncState}</span>
        </div>
      </div>

      <div className="font-mono text-slate-500 truncate max-w-md">
        Clock:{' '}
        {Object.keys(vectorClock).length === 0
          ? '{}'
          : JSON.stringify(vectorClock)}
      </div>
    </footer>
  );
}
