import { useState } from 'react';
import { useEditorStore } from '../store/editorStore.js';

export default function DebugPanel() {
  const [expanded, setExpanded] = useState(false);
  const [tab, setTab] = useState('ops');

  const {
    incomingOps,
    pendingOps,
    operationLog,
    vectorClock,
    users,
    syncState,
    connectionStatus,
    text,
    crdt,
  } = useEditorStore();

  if (!expanded) {
    return (
      <button
        onClick={() => setExpanded(true)}
        className="mx-4 mb-2 py-1.5 px-3 rounded-lg text-xs text-slate-500 hover:text-purple-400 border border-purple-500/10 hover:border-purple-500/30 transition-all shrink-0"
      >
        Show Debug Panel
      </button>
    );
  }

  return (
    <div className="mx-4 mb-2 glass rounded-lg border border-purple-500/20 overflow-hidden shrink-0 max-h-48 flex flex-col animate-fade-in">
      <div className="flex items-center justify-between px-3 py-2 border-b border-purple-500/10">
        <div className="flex gap-1">
          {['ops', 'clock', 'users', 'state'].map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-2 py-0.5 rounded text-[10px] uppercase tracking-wider transition-all ${
                tab === t
                  ? 'bg-purple-500/20 text-purple-300'
                  : 'text-slate-500 hover:text-slate-300'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
        <button
          onClick={() => setExpanded(false)}
          className="text-slate-500 hover:text-slate-300 text-xs"
        >
          Hide
        </button>
      </div>

      <div className="flex-1 overflow-y-auto scrollbar-thin p-3 font-mono text-[11px]">
        {tab === 'ops' && (
          <div className="space-y-2">
            <Section title={`Incoming (${incomingOps.length})`}>
              {incomingOps.length === 0 ? (
                <Empty />
              ) : (
                incomingOps.map((op, i) => <OpLine key={i} op={op} />)
              )}
            </Section>
            <Section title={`Pending (${pendingOps.length})`}>
              {pendingOps.length === 0 ? (
                <Empty />
              ) : (
                pendingOps.map((op, i) => <OpLine key={i} op={op} />)
              )}
            </Section>
            <Section title={`Log (${operationLog.length})`}>
              {operationLog.slice(-10).reverse().map((op, i) => (
                <OpLine key={i} op={op} />
              ))}
            </Section>
          </div>
        )}

        {tab === 'clock' && (
          <pre className="text-purple-300 whitespace-pre-wrap">
            {JSON.stringify(vectorClock, null, 2)}
          </pre>
        )}

        {tab === 'users' && (
          <pre className="text-blue-300 whitespace-pre-wrap">
            {JSON.stringify(users, null, 2)}
          </pre>
        )}

        {tab === 'state' && (
          <div className="space-y-2 text-slate-400">
            <Row label="Connection" value={connectionStatus} />
            <Row label="Sync" value={syncState} />
            <Row label="Text length" value={text.length} />
            <Row label="CRDT chars" value={crdt?.chars?.size ?? 0} />
            <Row label="Visible chars" value={crdt?.getVisibleChars?.()?.length ?? 0} />
            <Row label="Operations" value={crdt?.operations?.length ?? 0} />
          </div>
        )}
      </div>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <div>
      <div className="text-[10px] uppercase tracking-wider text-slate-500 mb-1">{title}</div>
      {children}
    </div>
  );
}

function OpLine({ op }) {
  const color = op.type === 'insert' ? 'text-emerald-400' : 'text-red-400';
  return (
    <div className={`${color} truncate`}>
      [{op.type}] {op.type === 'insert' ? `"${op.char}" after ${op.afterId}` : op.targetId}
      {' '}
      <span className="text-slate-600">@{op.clientId}:{op.counter ?? '-'}</span>
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex justify-between">
      <span>{label}</span>
      <span className="text-purple-300">{value}</span>
    </div>
  );
}

function Empty() {
  return <div className="text-slate-600 italic">None</div>;
}
