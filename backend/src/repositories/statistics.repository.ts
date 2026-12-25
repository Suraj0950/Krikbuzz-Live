import type { FixtureHistoryItem, InningsRecord, InningsSummary } from '@krikbuzz/shared';
import { MatchStatisticsModel, type MatchStatisticsRecord } from '../models/matchStatistics.model';

const toRecord = (record: MatchStatisticsRecord): InningsRecord => ({
  ...record,
  completedAt: record.completedAt.toISOString(),
});

const PUBLIC_FIELDS = { _id: 0, createdAt: 0, updatedAt: 0 } as const;

export const statisticsRepository = {
  /** Returns true only for the call that created the archive entry. */
  async archive(record: InningsRecord): Promise<boolean> {
    const { matchId, innings, ...rest } = record;
    const result = await MatchStatisticsModel.updateOne(
      { matchId, innings },
      { $setOnInsert: { ...rest, completedAt: new Date(rest.completedAt) } },
      { upsert: true },
    );
    return result.upsertedCount === 1;
  },

  async findFixture(matchId: string, fixture: number): Promise<InningsRecord[]> {
    const records = await MatchStatisticsModel.find(
      { matchId, innings: { $in: [fixture * 2 - 1, fixture * 2] } },
      PUBLIC_FIELDS,
    )
      .sort({ innings: 1 })
      .lean<MatchStatisticsRecord[]>();
    return records.map(toRecord);
  },

  async findInnings(matchId: string, innings: number): Promise<InningsRecord | null> {
    const record = await MatchStatisticsModel.findOne({ matchId, innings }, PUBLIC_FIELDS).lean<MatchStatisticsRecord>();
    return record && toRecord(record);
  },

  async findWithoutSummary(matchId: string, limit: number): Promise<InningsRecord[]> {
    const records = await MatchStatisticsModel.find({ matchId, summary: null }, PUBLIC_FIELDS)
      .sort({ innings: -1 })
      .limit(limit)
      .lean<MatchStatisticsRecord[]>();
    return records.map(toRecord);
  },

  async saveSummary(matchId: string, innings: number, summary: InningsSummary): Promise<void> {
    await MatchStatisticsModel.updateOne({ matchId, innings }, { $set: { summary } });
  },

  /** Completed fixtures, newest first. One query for the page: both innings are adjacent in the index. */
  async history(matchId: string, venueOf: (fixture: number) => string, beforeFixture: number, limit: number): Promise<FixtureHistoryItem[]> {
    const records = await MatchStatisticsModel.find(
      { matchId, innings: { $lte: (beforeFixture - 1) * 2 } },
      { _id: 0, fixture: 1, result: 1, completedAt: 1, 'scorecard.innings': 1, 'scorecard.battingTeam': 1, 'scorecard.runs': 1, 'scorecard.wickets': 1, 'scorecard.legalBalls': 1 },
    )
      .sort({ innings: -1 })
      .limit(limit * 2 + 1)
      .lean<MatchStatisticsRecord[]>();

    const items: FixtureHistoryItem[] = [];
    for (const closing of records) {
      // Only the second innings carries a result; a lone first innings is still in progress.
      if (!closing.result || items.length === limit) continue;
      const opening = records.find((record) => record.fixture === closing.fixture && !record.result);
      items.push({
        fixture: closing.fixture,
        venue: venueOf(closing.fixture),
        result: closing.result,
        completedAt: closing.completedAt.toISOString(),
        innings: [opening, closing].flatMap((record) => (record ? [record.scorecard] : [])),
      });
    }
    return items;
  },
};
