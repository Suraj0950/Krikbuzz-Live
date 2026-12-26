import { askChatSchema, askSchema, chatSchema, predictionSchema } from '@krikbuzz/shared';
import type { RequestHandler } from 'express';
import { currentUser, maybeUser } from '../middlewares/auth.middleware';
import type { AskService } from '../services/ask.service';
import type { ChatService } from '../services/chat.service';
import type { LeaderboardService } from '../services/leaderboard.service';
import type { PredictionService } from '../services/prediction.service';
import { parse } from '../validators/parse';
import { chatQuerySchema, predictionsQuerySchema } from '../validators/query.validators';
import { matchIdOf } from './match.controller';

interface FanServices {
  predictions: PredictionService;
  leaderboard: LeaderboardService;
  chat: ChatService;
  ask: AskService;
}

export function createFanController({ predictions, leaderboard, chat, ask }: FanServices) {
  const predict: RequestHandler = async (request, response) => {
    const prediction = await predictions.submit(matchIdOf(request), currentUser(request).id, parse(predictionSchema, request.body));
    response.status(201).json({ prediction });
  };

  const myPredictions: RequestHandler = async (request, response) => {
    const { limit } = parse(predictionsQuerySchema, request.query);
    const { id } = currentUser(request);
    const [items, stats] = await Promise.all([
      predictions.listForUser(matchIdOf(request), id, limit),
      predictions.statsForUser(matchIdOf(request), id),
    ]);
    response.json({ predictions: items, stats });
  };

  const standings: RequestHandler = async (request, response) => {
    const matchId = matchIdOf(request);
    const user = maybeUser(request);
    const top = await leaderboard.top(matchId);
    response.json({ leaderboard: top, me: user && (await leaderboard.positionOf(matchId, user.id, top, user.name)) });
  };

  const postMessage: RequestHandler = async (request, response) => {
    const { text } = parse(chatSchema, request.body);
    response.status(201).json({ message: await chat.post(matchIdOf(request), currentUser(request), text) });
  };

  const messages: RequestHandler = async (request, response) => {
    const { before, limit } = parse(chatQuerySchema, request.query);
    const page = await chat.history(matchIdOf(request), limit, before);
    response.json({ messages: page, nextBefore: page.length === limit ? page[0]!.id : null });
  };

  const askTheMatch: RequestHandler = async (request, response) => {
    const { question } = parse(askSchema, request.body);
    response.json(await ask.ask(matchIdOf(request), question));
  };

  /** Server-sent events, one `AskEvent` each, so that the fan can see Krik AI at work. */
  const chatAboutMatch: RequestHandler = async (request, response) => {
    const left = new AbortController();
    response.on('close', () => left.abort());
    const events = await ask.converse(matchIdOf(request), parse(askChatSchema, request.body), left.signal);
    // Nginx would otherwise hold every event back until the last.
    response.set({ 'Content-Type': 'text/event-stream', 'X-Accel-Buffering': 'no' });
    for await (const event of events) response.write(`data: ${JSON.stringify(event)}\n\n`);
    response.end();
  };

  return { predict, myPredictions, standings, postMessage, messages, askTheMatch, chatAboutMatch };
}
