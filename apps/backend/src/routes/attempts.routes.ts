import { Router } from 'express';
import {
  createAttempt,
  readAttempt,
  deleteAttempt,
  saveAttemptAnswer,
  submitAttempt,
  getAttemptsFromUser,
} from '../controllers/attempt.controller';
import { validateSchema } from '../middlewares/validate.middleware';
import {
  createAttemptSchema,
  saveAttemptAnswerSchema,
  submitAttemptSchema,
} from '../schemas/attempt.schema';

const attemptsRouter = Router();

attemptsRouter.get('/:id', readAttempt);
attemptsRouter.get('/', getAttemptsFromUser);
attemptsRouter.post('/', validateSchema(createAttemptSchema), createAttempt);
attemptsRouter.put('/:id/answers', validateSchema(saveAttemptAnswerSchema), saveAttemptAnswer);
attemptsRouter.post('/:id/submit', validateSchema(submitAttemptSchema), submitAttempt);
attemptsRouter.delete('/:id', deleteAttempt);

export default attemptsRouter;