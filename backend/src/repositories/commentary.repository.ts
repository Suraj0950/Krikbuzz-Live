import type { CommentaryLine } from '@krikbuzz/shared';
import { CommentaryModel } from '../models/commentary.model';

const FIELDS = { _id: 0, seq: 1, text: 1, source: 1 } as const;

export const commentaryRepository = {
  /** First writer wins. Returns false if the delivery already has a line. */
  async saveOnce(matchId: string, line: CommentaryLine): Promise<boolean> {
    const result = await CommentaryModel.updateOne(
      { matchId, seq: line.seq },
      { $setOnInsert: { text: line.text, source: line.source } },
      { upsert: true },
    );
    return result.upsertedCount === 1;
  },

  async exists(matchId: string, seq: number): Promise<boolean> {
    return (await CommentaryModel.exists({ matchId, seq })) !== null;
  },

  async findBySeqs(matchId: string, seqs: number[]): Promise<Map<number, CommentaryLine>> {
    const lines = await CommentaryModel.find({ matchId, seq: { $in: seqs } }, FIELDS).lean<CommentaryLine[]>();
    return new Map(lines.map((line) => [line.seq, line]));
  },
};
