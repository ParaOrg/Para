import { RouteVoteCounts } from './route-vote-counts';
import { useRouteVotesQuery } from '../data/use-route-votes-query';

interface RouteVotesPanelProps {
  routeId: string;
}

/** The open route's votes, read for a signed-in editor (useRouteVotesQuery). */
export function RouteVotesPanel({ routeId }: RouteVotesPanelProps) {
  const query = useRouteVotesQuery(routeId);
  if (query.isPending) return <RouteVoteCounts votes="loading" />;
  if (query.isError) return <RouteVoteCounts votes="error" onRetry={() => void query.refetch()} />;
  return <RouteVoteCounts votes={query.data} />;
}
