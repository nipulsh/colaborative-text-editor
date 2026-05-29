import { useEditorStore } from '../store/editorStore.js';

export default function TypingIndicator() {
  const { typingUsers, clientId } = useEditorStore();
  const others = typingUsers.filter((u) => u.clientId !== clientId);

  if (others.length === 0) return null;

  const names = others.map((u) => u.name).join(', ');

  return (
    <div className="px-4 py-1.5 text-xs text-purple-400 animate-fade-in shrink-0">
      <span className="inline-flex items-center gap-1.5">
        <span className="flex gap-0.5">
          <span className="w-1 h-1 rounded-full bg-purple-400 animate-bounce" style={{ animationDelay: '0ms' }} />
          <span className="w-1 h-1 rounded-full bg-purple-400 animate-bounce" style={{ animationDelay: '150ms' }} />
          <span className="w-1 h-1 rounded-full bg-purple-400 animate-bounce" style={{ animationDelay: '300ms' }} />
        </span>
        {names} {others.length === 1 ? 'is' : 'are'} typing
      </span>
    </div>
  );
}
