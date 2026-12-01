import { Router, Request, Response, NextFunction } from 'express';
import {
  createAttempt,
  readAttempt,
  deleteAttempt,
  saveAttemptAnswer,
  submitAttempt,
  getAttemptsFromUser,
  getCoinsElegibilidade,
} from '../controllers/attempt.controller';
import { validateSchema } from '../middlewares/validate.middleware';
import {
  createAttemptSchema,
  saveAttemptAnswerSchema,
  submitAttemptSchema,
} from '../schemas/attempt.schema';
import { ensureAuthenticated } from '../middlewares/auth.middleware';
import { creditarCoinsMiddleware } from '../middlewares/creditar-coins.middleware';

const attemptsRouter = Router();

// O middleware lê o attemptId do corpo; copia o :id da URL para lá
function injetarAttemptId(req: Request, _res: Response, next: NextFunction) {
  const id = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  if (req.body.attemptId === undefined) {
    req.body.attemptId = id;
  }
  return next();
}

// Rota específica antes de '/:id' para não ser capturada como um id
attemptsRouter.get('/coins/elegibilidade', ensureAuthenticated, getCoinsElegibilidade);
attemptsRouter.get('/:id', readAttempt);
attemptsRouter.get('/', getAttemptsFromUser);
attemptsRouter.post('/', validateSchema(createAttemptSchema), createAttempt);
attemptsRouter.put('/:id/answers', validateSchema(saveAttemptAnswerSchema), saveAttemptAnswer);
attemptsRouter.post(
  '/:id/submit',
  ensureAuthenticated,
  validateSchema(submitAttemptSchema),
  injetarAttemptId,
  creditarCoinsMiddleware,
  submitAttempt,
);
attemptsRouter.delete('/:id', deleteAttempt);

export default attemptsRouter;