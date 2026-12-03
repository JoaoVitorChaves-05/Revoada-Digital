import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import type { ForumReply, ProfileType } from '../types/forum.types';
import { canDeleteReply } from '../utils/forumPermissions';
import { useDeleteReply } from '../hooks/useForum';
import { ConfirmDialog } from './ConfirmDialog';

interface DeleteReplyButtonProps {
  postId: string;
  reply: ForumReply;
  userId?: string;
  userProfileType?: ProfileType;
  onDeleted: () => void;
  className?: string;
  iconSize?: number;
}

export function DeleteReplyButton({
  postId,
  reply,
  userId,
  userProfileType,
  onDeleted,
  className,
  iconSize = 10,
}: DeleteReplyButtonProps) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const { deleteReply, loading, error } = useDeleteReply(postId);

  if (!canDeleteReply(reply, userId, userProfileType)) return null;

  async function handleConfirm() {
    if (loading || deleted) return;

    const ok = await deleteReply(reply.id);
    if (ok) {
      setDeleted(true);
      setDialogOpen(false);
      onDeleted();
    }
  }

  return (
    <>
      <button
        type="button"
        data-reply-id={reply.id}
        aria-label="Excluir resposta"
        title="Excluir resposta"
        onClick={() => setDialogOpen(true)}
        className={className}
      >
        <Trash2 size={iconSize} />
      </button>
      <ConfirmDialog
        isOpen={dialogOpen}
        title="Excluir resposta"
        message="Tem certeza que deseja excluir esta resposta? Esta ação não pode ser desfeita."
        confirmLabel="Excluir"
        loading={loading}
        errorMessage={error}
        onConfirm={handleConfirm}
        onCancel={() => setDialogOpen(false)}
      />
    </>
  );
}
