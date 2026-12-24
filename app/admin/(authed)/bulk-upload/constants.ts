// Any import with more rows than this uses chunked commit (poll-based) in the
// detail-page UI. Smaller imports commit in one shot.
export const SYNC_COMMIT_CEILING = 50;

export function shouldChunk(rowsTotal: number): boolean {
  return rowsTotal > SYNC_COMMIT_CEILING;
}
