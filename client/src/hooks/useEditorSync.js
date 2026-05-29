import { useRef, useCallback } from 'react';
import { useEditorStore } from '../store/editorStore.js';

/**
 * Bridges Monaco editor changes to CRDT operations.
 * Uses a ref lock to prevent feedback loops when applying remote updates.
 */
export function useEditorSync({ sendOperations, notifyTyping }) {
  const isApplyingRef = useRef(false);
  const { applyLocalEdit, pushUndo, isApplyingRemote } = useEditorStore();

  const handleChange = useCallback(
    (newText) => {
      if (isApplyingRef.current || isApplyingRemote) return;

      notifyTyping?.();

      const ops = applyLocalEdit(newText);
      if (ops.length > 0) {
        pushUndo(ops);
        sendOperations(ops);
      }
    },
    [applyLocalEdit, pushUndo, sendOperations, notifyTyping, isApplyingRemote]
  );

  const setApplying = useCallback((value) => {
    isApplyingRef.current = value;
  }, []);

  return { handleChange, setApplying };
}
