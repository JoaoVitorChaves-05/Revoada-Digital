import express from 'express';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import forumRouter from './forum.routes';
import { ForumAuthorizationError, forumService } from '../services/forum.service';

const JWT_SECRET_TEST = 'chave-jwt-apenas-para-testes';

vi.mock('../services/forum.service', () => ({
	ForumAuthorizationError: class ForumAuthorizationError extends Error {
		constructor() {
			super('Você não tem permissão para excluir este conteúdo');
			this.name = 'ForumAuthorizationError';
		}
	},
	forumService: {
		listPosts: vi.fn(),
		deletePost: vi.fn(),
		deleteReply: vi.fn(),
	},
}));

function createTestApp() {
	const app = express();
	app.use(express.json());
	app.use('/forum', forumRouter);
	return app;
}

describe('GET /forum/posts', () => {
	beforeEach(() => {
		vi.resetAllMocks();
	});

	it('retorna 200 e usa a primeira página por padrão', async () => {
		vi.mocked(forumService.listPosts).mockResolvedValue([]);

		const response = await request(createTestApp())
			.get('/forum/posts');

		expect(response.status).toBe(200);
		expect(response.body).toEqual([]);
		expect(forumService.listPosts).toHaveBeenCalledWith({
			page: 1,
		});
	});

	describe('DELETE /forum/posts/:id', () => {
		beforeEach(() => {
			vi.resetAllMocks();
			vi.stubEnv('JWT_SECRET', JWT_SECRET_TEST);
		});

		it('exige autenticação', async () => {
			const response = await request(createTestApp()).delete('/forum/posts/post-1');

			expect(response.status).toBe(401);
			expect(forumService.deletePost).not.toHaveBeenCalled();
		});

		it('passa a identidade do JWT ao serviço', async () => {
			const token = jwt.sign({}, JWT_SECRET_TEST, { subject: 'admin-1', expiresIn: '1h' });
			vi.mocked(forumService.deletePost).mockResolvedValue({
				id: 'post-1',
				authorId: 'author-1',
				title: 'Post de teste',
				content: 'Conteúdo de teste',
				subject: 'MATH',
				createdAt: new Date(),
				updatedAt: new Date(),
			});

			const response = await request(createTestApp())
				.delete('/forum/posts/post-1')
				.set('Authorization', `Bearer ${token}`);

			expect(response.status).toBe(204);
			expect(forumService.deletePost).toHaveBeenCalledWith('post-1', 'admin-1');
		});

		it('retorna 403 quando o serviço nega a permissão', async () => {
			const token = jwt.sign({}, JWT_SECRET_TEST, { subject: 'student-1', expiresIn: '1h' });
			vi.mocked(forumService.deletePost).mockRejectedValue(new ForumAuthorizationError());

			const response = await request(createTestApp())
				.delete('/forum/posts/post-1')
				.set('Authorization', `Bearer ${token}`);

			expect(response.status).toBe(403);
			expect(response.body.error).toBe('Você não tem permissão para excluir este conteúdo');
		});
	});

	describe('DELETE /forum/posts/:postId/replies/:id', () => {
		beforeEach(() => {
			vi.resetAllMocks();
			vi.stubEnv('JWT_SECRET', JWT_SECRET_TEST);
		});

		it('exige autenticação', async () => {
			const response = await request(createTestApp())
				.delete('/forum/posts/post-1/replies/reply-1');

			expect(response.status).toBe(401);
			expect(forumService.deleteReply).not.toHaveBeenCalled();
		});

		it('passa a identidade do JWT ao serviço', async () => {
			const token = jwt.sign({}, JWT_SECRET_TEST, { subject: 'admin-1', expiresIn: '1h' });
			vi.mocked(forumService.deleteReply).mockResolvedValue({
				id: 'reply-1',
				forumId: 'post-1',
				authorId: 'author-1',
				replyContent: 'Resposta de teste',
				createdAt: new Date(),
				updatedAt: new Date(),
			});

			const response = await request(createTestApp())
				.delete('/forum/posts/post-1/replies/reply-1')
				.set('Authorization', `Bearer ${token}`);

			expect(response.status).toBe(204);
			expect(forumService.deleteReply).toHaveBeenCalledWith(
				'post-1',
				'reply-1',
				'admin-1',
			);
		});

		it('retorna 403 quando o serviço nega a permissão', async () => {
			const token = jwt.sign({}, JWT_SECRET_TEST, { subject: 'student-1', expiresIn: '1h' });
			vi.mocked(forumService.deleteReply).mockRejectedValue(new ForumAuthorizationError());

			const response = await request(createTestApp())
				.delete('/forum/posts/post-1/replies/reply-1')
				.set('Authorization', `Bearer ${token}`);

			expect(response.status).toBe(403);
			expect(response.body.error).toBe('Você não tem permissão para excluir este conteúdo');
		});
	});

	it('envia matéria e página convertida ao service', async () => {
		vi.mocked(forumService.listPosts).mockResolvedValue([]);

		const response = await request(createTestApp())
			.get('/forum/posts')
			.query({ subject: 'MATH', page: '2' });

		expect(response.status).toBe(200);
		expect(forumService.listPosts).toHaveBeenCalledWith({
			subject: 'MATH',
			page: 2,
		});
	});

	it.each(['0', '-1', 'abc'])(
		'retorna 400 para página inválida: %s',
		async (page) => {
			const response = await request(createTestApp())
				.get('/forum/posts')
				.query({ page });

			expect(response.status).toBe(400);
			expect(response.body.error).toBe('Parâmetros inválidos');
			expect(forumService.listPosts).not.toHaveBeenCalled();
		},
	);

	it('retorna 400 para matéria inválida', async () => {
		const response = await request(createTestApp())
			.get('/forum/posts')
			.query({ subject: 'SCIENCE' });

		expect(response.status).toBe(400);
		expect(forumService.listPosts).not.toHaveBeenCalled();
	});

	it('retorna 500 quando o service falha', async () => {
		vi.mocked(forumService.listPosts).mockRejectedValue(
			new Error('Falha na consulta'),
		);

		const response = await request(createTestApp())
			.get('/forum/posts');

		expect(response.status).toBe(500);
		expect(response.body.error).toBe('Erro ao listar postagens');
	});
});