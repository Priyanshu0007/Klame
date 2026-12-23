import { useState } from 'react';

import { FolderList } from '@/components/folder-list';
import { Sheet } from '@/components/sheet';
import { useAppDispatch } from '@/store';
import type { VaultDocument } from '@/store/types';
import { documentMoved } from '@/store/vault-slice';

import { FolderEditor } from './folder-editor';

type Props = { document: VaultDocument | undefined; open: boolean; onClose: () => void };

export function MoveSheet({ document, open, onClose }: Props) {
  const dispatch = useAppDispatch();
  const [creating, setCreating] = useState(false);

  const moveTo = (folderId: string) => {
    if (document) dispatch(documentMoved({ id: document.id, folderId }));
    onClose();
  };

  return (
    <>
      <Sheet open={open} onClose={onClose} title="Move to">
        <FolderList
          selected={document?.folderId}
          onSelect={moveTo}
          onNewFolder={() => {
            onClose();
            setCreating(true);
          }}
        />
      </Sheet>
      <FolderEditor open={creating} onClose={() => setCreating(false)} onCreated={moveTo} />
    </>
  );
}
