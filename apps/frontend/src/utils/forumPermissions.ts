import type { ForumPost, ForumReply, ProfileType } from '../types/forum.types';

function canDeleteForumContent(
  authorId: string,
  userId: string | undefined,
  profileType: ProfileType | undefined,
): boolean {
  if (userId === undefined) return false;
  if (authorId === userId) return true;
  if (profileType === 'TEACHER' || profileType === 'ADMIN') return true;
  return false;
}

/**
 * Decide se o usuário logado pode excluir um post do fórum.
 *
 * Regra: é o autor (`post.authorId === userId`) OU é professor/admin
 * (`profileType === 'TEACHER'` ou `'ADMIN'`). Sem usuário logado retorna `false`.
 *
 * Função pura: o retorno depende somente dos três argumentos, nenhum argumento
 * é mutado e nenhuma chamada de rede é realizada.
 */
export function canDeletePost(
  post: Pick<ForumPost, 'authorId'>,
  userId: string | undefined,
  profileType: ProfileType | undefined,
): boolean {
  return canDeleteForumContent(post.authorId, userId, profileType);
}

export function canDeleteReply(
  reply: Pick<ForumReply, 'authorId'>,
  userId: string | undefined,
  profileType: ProfileType | undefined,
): boolean {
  return canDeleteForumContent(reply.authorId, userId, profileType);
}
