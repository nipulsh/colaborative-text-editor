import { useSearchParams, useParams } from 'react-router-dom';
import { useWebSocket } from '../hooks/useWebSocket.js';
import { useEditorSync } from '../hooks/useEditorSync.js';
import Navbar from '../components/Navbar.jsx';
import CollaboratorsPanel from '../components/CollaboratorsPanel.jsx';
import Editor from '../components/Editor.jsx';
import DebugPanel from '../components/DebugPanel.jsx';
import ConnectionStatus from '../components/ConnectionStatus.jsx';
import TypingIndicator from '../components/TypingIndicator.jsx';

export default function EditorPage() {
  const { roomId } = useParams();
  const [searchParams] = useSearchParams();
  const userName = searchParams.get('name') || 'Anonymous';

  const { sendOperations, sendCursor, notifyTyping } = useWebSocket(roomId, userName);
  const { handleChange, setApplying } = useEditorSync({ sendOperations, notifyTyping });

  return (
    <div className="h-screen flex flex-col bg-[#0a0a0f] overflow-hidden">
      <Navbar roomId={roomId} />

      <div className="flex flex-1 min-h-0">
        <CollaboratorsPanel />

        <main className="flex-1 flex flex-col min-w-0 relative">
          <div className="flex-1 min-h-0 p-4">
            <Editor
              onChange={handleChange}
              onCursorChange={sendCursor}
              setApplying={setApplying}
            />
          </div>

          <TypingIndicator />
          <DebugPanel />
        </main>
      </div>

      <ConnectionStatus />
    </div>
  );
}
