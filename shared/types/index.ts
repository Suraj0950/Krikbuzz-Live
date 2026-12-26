import type { PREDICTION_BUCKETS } from '../constants/index';

export type Role = 'fan' | 'admin';

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  role: Role;
}

export interface Player {
  name: string;
  role: 'batter' | 'keeper' | 'all-rounder' | 'bowler';
  /** 0-1 skill ratings consumed by the simulator only. */
  batting: number;
  bowling: number;
}

export interface Team {
  id: string;
  name: string;
  short: string;
  city: string;
  venue: string;
  color: string;
  accent: string;
  squad: Player[];
}

export interface Fixture {
  number: number;
  /** Team batting in the first innings. */
  first: Team;
  second: Team;
  venue: string;
  tossWinner: Team;
  tossDecision: 'bat' | 'bowl';
}

export type ExtraType = 'wide' | 'noball' | 'bye' | 'legbye';
export type DismissalType = 'bowled' | 'caught' | 'lbw' | 'stumped' | 'run out' | 'hit wicket';

export interface Ball {
  matchId: string;
  /** Strictly increasing within a match, gap-free, starting at 1. */
  seq: number;
  /** Increases for the lifetime of the match: odd = 1st innings of a fixture, even = 2nd. */
  innings: number;
  fixture: number;
  /** Zero-based over index. */
  over: number;
  /** 1-6: the legal ball being bowled. Extras repeat the number of the ball to be re-bowled. */
  ball: number;
  runs: number;
  batRuns: number;
  extras: number;
  extraType: ExtraType | null;
  isLegal: boolean;
  isFreeHit: boolean;
  isWicket: boolean;
  dismissalType: DismissalType | null;
  dismissedPlayer: string | null;
  fielder: string | null;
  batsman: string;
  nonStriker: string;
  bowler: string;
  battingTeam: string;
  bowlingTeam: string;
  timestamp: string;
}

export interface BatterLine {
  name: string;
  position: number;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  isOut: boolean;
  dismissal: string | null;
}

export interface BowlerLine {
  name: string;
  legalBalls: number;
  runs: number;
  wickets: number;
  maidens: number;
  dots: number;
  wides: number;
  noBalls: number;
}

export interface FallOfWicket {
  wicket: number;
  runs: number;
  legalBalls: number;
  batter: string;
}

export interface OverSummary {
  over: number;
  runs: number;
  wickets: number;
  bowler: string;
}

export interface ExtrasTally {
  wides: number;
  noBalls: number;
  byes: number;
  legByes: number;
  total: number;
}

export interface InningsState {
  innings: number;
  battingTeam: string;
  bowlingTeam: string;
  runs: number;
  wickets: number;
  legalBalls: number;
  extras: ExtrasTally;
  batting: BatterLine[];
  bowling: BowlerLine[];
  fallOfWickets: FallOfWicket[];
  striker: string | null;
  nonStriker: string | null;
  /** Bowler of the most recent delivery. */
  bowler: string | null;
  partnership: { runs: number; balls: number };
  currentOver: { over: number; runs: number; wickets: number; bowlerRuns: number; deliveries: number };
  overs: OverSummary[];
  isFreeHit: boolean;
  target: number | null;
  isComplete: boolean;
}

export interface FixtureResult {
  winner: string | null;
  summary: string;
  playerOfTheMatch: string;
}

export interface MatchState {
  matchId: string;
  lastSeq: number;
  fixture: number;
  /** One or two innings of the current fixture. */
  innings: InningsState[];
  result: FixtureResult | null;
  recentBalls: Ball[];
}

export interface MatchSummary {
  id: string;
  name: string;
  status: 'live' | 'completed';
  state: MatchState;
  updatedAt: string;
}

export type PredictionBucket = (typeof PREDICTION_BUCKETS)[number];
export type PredictionStatus = 'open' | 'scored' | 'void';

export interface Prediction {
  id: string;
  matchId: string;
  innings: number;
  over: number;
  bucket: PredictionBucket;
  status: PredictionStatus;
  points: number;
  overRuns: number | null;
  createdAt: string;
}

export interface PredictionStats {
  total: number;
  scored: number;
  correct: number;
  adjacent: number;
  points: number;
  accuracy: number;
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  username: string;
  totalPoints: number;
  correctPredictions: number;
  totalPredictions: number;
}

export interface ChatMessage {
  id: string;
  matchId: string;
  userId: string;
  username: string;
  role: Role;
  text: string;
  createdAt: string;
}

export type TextSource = 'ai' | 'template';

/** What `POST /matches/:id/ask/stream` sends, in order: thinking, text, done. */
export type AskEvent =
  | { type: 'thinking' }
  | { type: 'text'; text: string }
  /**
   * `grounded`: the answer rests on the scorecard, either computed from it or checked against it.
   * `isAiDown`: an AI provider is configured but could not answer, so the scorecard did.
   */
  | { type: 'done'; source: TextSource; grounded: boolean; isAiDown: boolean };

export interface CommentaryLine {
  seq: number;
  text: string;
  source: TextSource;
}

export interface CommentaryItem {
  ball: Ball;
  commentary: CommentaryLine | null;
}

export interface InningsSummary {
  headline: string;
  highlights: string[];
  source: TextSource;
}

/** Archived scorecard for one completed innings. */
export interface InningsRecord {
  matchId: string;
  fixture: number;
  innings: number;
  scorecard: InningsState;
  result: FixtureResult | null;
  summary: InningsSummary | null;
  completedAt: string;
}

export interface FixtureHistoryItem {
  fixture: number;
  venue: string;
  result: FixtureResult;
  completedAt: string;
  innings: Pick<InningsState, 'innings' | 'battingTeam' | 'runs' | 'wickets' | 'legalBalls'>[];
}

export interface OverSettled {
  innings: number;
  over: number;
  runs: number;
  bucket: PredictionBucket;
}

/** Every frame the server can put on the wire. Only `ball` frames carry a top-level `seq`. */
export type ServerFrame =
  | { type: 'welcome'; matchId: string; data: { lastSeq: number; since: number; reset: boolean } }
  | { type: 'synced'; matchId: string; data: { lastSeq: number } }
  | { type: 'heartbeat'; matchId: string; data: { lastSeq: number; viewers: number } }
  | { type: 'ball'; matchId: string; seq: number; data: Ball }
  | { type: 'commentary'; matchId: string; data: CommentaryLine }
  | { type: 'chat'; matchId: string; data: ChatMessage }
  | { type: 'over_settled'; matchId: string; data: OverSettled }
  | { type: 'innings_summary'; matchId: string; data: { innings: number; fixture: number } };

export interface ApiErrorBody {
  error: { code: string; message: string; details?: unknown };
}
