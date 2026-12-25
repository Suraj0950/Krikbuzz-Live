export const queryKeys = {
  chat: (matchId: string) => ['chat', matchId] as const,
  leaderboard: (matchId: string) => ['leaderboard', matchId] as const,
  myPredictions: (matchId: string) => ['predictions', matchId] as const,
  history: (matchId: string) => ['history', matchId] as const,
  fixture: (matchId: string, fixture: number) => ['fixture', matchId, fixture] as const,
  pushKey: ['push-key'] as const,
};
