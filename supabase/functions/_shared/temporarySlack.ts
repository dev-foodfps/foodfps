export interface TemporarySlackMatch {
  id: string;
  username: string;
  mode: string;
  score: number;
  kills: number;
  deaths: number;
  started_at: string;
  finished_at: string;
}

const slackText = (value: string) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');

export function temporarySlackMessage(match: TemporarySlackMatch): string {
  return [
    '*Temporary FoodFPS score — UNVERIFIED, manual review required*',
    `Player: ${slackText(match.username)}`,
    `Mode: ${slackText(match.mode)}`,
    `Score: ${match.score} · Kills: ${match.kills} · Deaths: ${match.deaths}`,
    `Started: ${match.started_at}`,
    `Finished: ${match.finished_at}`,
    `Match ID: ${match.id}`,
    'No account score was changed automatically.',
  ].join('\n');
}
