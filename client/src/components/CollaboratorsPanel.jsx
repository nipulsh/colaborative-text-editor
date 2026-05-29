import { useEditorStore } from '../store/editorStore.js';

export default function CollaboratorsPanel() {
  const { users, clientId, remoteCursors } = useEditorStore();

  return (
    <aside className="w-64 glass border-r border-purple-500/10 flex flex-col shrink-0 animate-fade-in">
      <div className="p-4 border-b border-purple-500/10">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Collaborators
        </h2>
        <p className="text-2xl font-bold text-white mt-1">{users.length}</p>
      </div>

      <div className="flex-1 overflow-y-auto scrollbar-thin p-3 space-y-2">
        {users.map((user) => {
          const isMe = user.clientId === clientId;
          const cursor = remoteCursors[user.clientId];

          return (
            <div
              key={user.clientId}
              className={`flex items-center gap-3 p-2.5 rounded-lg transition-all ${
                isMe
                  ? 'bg-purple-500/10 border border-purple-500/30 glow-purple'
                  : 'bg-black/20 border border-transparent hover:border-purple-500/20'
              }`}
            >
              <div
                className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white shrink-0"
                style={{
                  backgroundColor: user.color,
                  boxShadow: isMe ? `0 0 12px ${user.color}66` : 'none',
                }}
              >
                {user.name?.charAt(0)?.toUpperCase() ?? '?'}
              </div>

              <div className="min-w-0 flex-1">
                <div className="text-sm font-medium text-slate-200 truncate">
                  {user.name}
                  {isMe && (
                    <span className="ml-1.5 text-[10px] text-purple-400">(you)</span>
                  )}
                </div>
                <div className="text-[10px] text-slate-500 font-mono truncate">
                  {user.clientId}
                </div>
                {cursor && !isMe && (
                  <div className="text-[10px] text-slate-500 mt-0.5">
                    L{cursor.lineNumber ?? cursor.line ?? 1}:
                    {cursor.column ?? 1}
                  </div>
                )}
                {user.isTyping && !isMe && (
                  <div className="text-[10px] text-purple-400 mt-0.5 animate-pulse">
                    typing...
                  </div>
                )}
              </div>

              <div
                className={`w-2 h-2 rounded-full shrink-0 ${isMe ? 'bg-emerald-400' : 'bg-emerald-400/60'}`}
              />
            </div>
          );
        })}

        {users.length === 0 && (
          <p className="text-xs text-slate-500 text-center py-4">
            Waiting for collaborators...
          </p>
        )}
      </div>
    </aside>
  );
}
