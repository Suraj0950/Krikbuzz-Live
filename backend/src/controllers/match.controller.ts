import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { getFixture, simulateSchema, type Ball } from '@krikbuzz/shared';
import type { Request, RequestHandler } from 'express';
import { ballRepository } from '../repositories/ball.repository';
import { matchRepository } from '../repositories/match.repository';
import { statisticsRepository } from '../repositories/statistics.repository';
import type { CommentaryService } from '../services/commentary.service';
import type { DeliveryService } from '../services/delivery.service';
import { errors } from '../utils/errors';
import { parse } from '../validators/parse';
import { ballsQuerySchema, commentaryQuerySchema, fixtureParamSchema, historyQuerySchema } from '../validators/query.validators';

async function* ballsAsJson(balls: AsyncIterable<Ball>): AsyncGenerator<string> {
  yield '{"balls":[';
  let separator = '';
  for await (const ball of balls) {
    yield separator + JSON.stringify(ball);
    separator = ',';
  }
  yield ']}';
}

export const matchIdOf = (request: Request): string => String(request.params.id);

export function createMatchController(deliveries: DeliveryService, commentary: CommentaryService) {
  /** Shared guard so unknown matches are a 404 on every nested route. */
  const requireMatch: RequestHandler = async (request, _response, next) => {
    if (!(await matchRepository.exists(matchIdOf(request)))) throw errors.notFound('Match');
    next();
  };

  const list: RequestHandler = async (_request, response) => {
    response.json({ matches: await matchRepository.list() });
  };

  const get: RequestHandler = async (request, response) => {
    const match = await matchRepository.find(matchIdOf(request));
    if (!match) throw errors.notFound('Match');
    response.json({ match });
  };

  /** Streams, because a client may legitimately ask for a very long history. */
  const balls: RequestHandler = async (request, response) => {
    const { since, limit } = parse(ballsQuerySchema, request.query);
    response.type('application/json');
    const source = Readable.from(ballsAsJson(ballRepository.stream(matchIdOf(request), since, limit)));
    await pipeline(source, response).catch((error: NodeJS.ErrnoException) => {
      // The client went away mid-download; there is nobody left to answer.
      if (error.code !== 'ERR_STREAM_PREMATURE_CLOSE') throw error;
    });
  };

  const commentaryPage: RequestHandler = async (request, response) => {
    const { before, limit } = parse(commentaryQuerySchema, request.query);
    const items = await commentary.page(matchIdOf(request), before, limit);
    response.json({ items, nextBefore: items.length === limit ? items.at(-1)!.ball.seq : null });
  };

  const history: RequestHandler = async (request, response) => {
    const { before, limit } = parse(historyQuerySchema, request.query);
    const fixtures = await statisticsRepository.history(matchIdOf(request), (n) => getFixture(n).venue, before, limit);
    response.json({ fixtures, nextBefore: fixtures.length === limit ? fixtures.at(-1)!.fixture : null });
  };

  const fixture: RequestHandler = async (request, response) => {
    const { fixture: number } = parse(fixtureParamSchema, request.params);
    const innings = await statisticsRepository.findFixture(matchIdOf(request), number);
    if (innings.length === 0) throw errors.notFound('Fixture');
    response.json({ fixture: number, innings });
  };

  const simulate: RequestHandler = async (request, response) => {
    const { count, outcome } = parse(simulateSchema, request.body);
    const bowled: Ball[] = [];
    for (let i = 0; i < count; i += 1) bowled.push(await deliveries.bowl(matchIdOf(request), outcome));
    response.json({ balls: bowled, lastSeq: bowled.at(-1)!.seq });
  };

  return { requireMatch, list, get, balls, commentaryPage, history, fixture, simulate };
}
