import { Router, Request, Response } from 'express';
import { body, validationResult } from 'express-validator';
import { classifyIntent } from './intentEngine.js';

const router = Router();

router.post(
  '/',
  body('text').isString().trim().notEmpty().isLength({ max: 500 }),
  (req: Request, res: Response) => {
    if (!validationResult(req).isEmpty()) {
      return res.status(400).json({ error: 'Invalid input' });
    }
    const { text } = req.body as { text: string };
    res.json(classifyIntent(text));
  },
);

export default router;
