import { useEditorStore } from '../store/editorStore.js';
import { wsService } from '../services/websocket.js';

export default function Navbar({ roomId }) {
  const { userName, undo, redo, undoManager, roomId: storeRoomId } = useEditorStore();

  const broadcastOps = (ops) => {
    const rid = storeRoomId || roomId;
    if (!rid) return;
    ops.forEach((op) => wsService.sendOperation(rid, op));
  };

  const handleUndo = () => {
    const ops = undo();
    if (ops?.length) broadcastOps(ops);
  };

  const handleRedo = () => {
    const ops = redo();
    if (ops?.length) broadcastOps(ops);
  };

  const copyRoomId = () => {
    navigator.clipboard.writeText(roomId);
  };

  return (
    <header className="glass border-b border-purple-500/10 px-4 py-3 flex items-center justify-between shrink-0">
      <div className="flex items-center gap-4">
        <h1 className="text-lg font-bold gradient-text">CRDT Editor</h1>
        <div className="hidden sm:flex items-center gap-2 text-xs">
          <span className="text-slate-500">Room</span>
          <code className="px-2 py-0.5 rounded bg-black/40 border border-purple-500/20 text-purple-300 font-mono">
            {roomId}
          </code>
          <button
            onClick={copyRoomId}
            className="text-slate-400 hover:text-purple-400 transition-colors"
            title="Copy room ID"
          >
            <CopyIcon />
          </button>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div className="flex items-center gap-1">
          <button
            onClick={handleUndo}
            disabled={!undoManager.canUndo()}
            className="p-1.5 rounded hover:bg-purple-500/10 text-slate-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-all"
            title="Undo"
          >
            <UndoIcon />
          </button>
          <button
            onClick={handleRedo}
            disabled={!undoManager.canRedo()}
            className="p-1.5 rounded hover:bg-purple-500/10 text-slate-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-all"
            title="Redo"
          >
            <RedoIcon />
          </button>
        </div>

        <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-black/30 border border-purple-500/20">
          <span
            className="w-2 h-2 rounded-full"
            style={{ backgroundColor: useEditorStore.getState().userColor }}
          />
          <span className="text-sm text-slate-300">{userName}</span>
        </div>
      </div>
    </header>
  );
}

function CopyIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <rect x="9" y="9" width="13" height="13" rx="2" />
      <path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1" />
    </svg>
  );
}

function UndoIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M3 10h10a5 5 0 015 5v2M3 10l4-4M3 10l4 4" />
    </svg>
  );
}

function RedoIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M21 10H11a5 5 0 00-5 5v2M21 10l-4-4M21 10l-4 4" />
    </svg>
  );
}
