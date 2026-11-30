import { Link } from 'react-router-dom';
import { describeMatch } from '../lib/match';
import { useStore } from '../lib/store';
import InningsBreak from '../components/score/InningsBreak';
import ResultCard from '../components/score/ResultCard';
import ScoringPanel from '../components/score/ScoringPanel';

export default function Score() {
  const match = useStore((s) => s.match);

  if (!match) {
    return (
      <div className="pt-10 text-center">
        <p className="text-3xl font-extrabold">No match in progress</p>
        <Link to="/new" className="btn btn-accent mt-6 text-lg">
          Start a match
        </Link>
      </div>
    );
  }

  const view = describeMatch(match);
  if (view.inningsIndex === 1 && view.status !== 'inProgress') {
    return <ResultCard match={match} view={view} />;
  }
  if (view.status !== 'inProgress') return <InningsBreak view={view} />;
  return <ScoringPanel view={view} />;
}