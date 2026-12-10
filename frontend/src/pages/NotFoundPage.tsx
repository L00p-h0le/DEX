import { Link } from 'react-router';
import { Card } from '../components/ui/Card';

export function NotFoundPage() {
  return (
    <div className="max-w-md mx-auto text-center">
      <Card accent="orange" elevation="lifted">
        <p className="m-0 font-display font-black text-7xl">404</p>
        <p className="font-bold">This page left the pool.</p>
        <Link to="/swap" className="inline-block mt-2 px-5 py-2.5 bg-primary text-on-accent neo-border shadow-neo neo-press font-display font-bold uppercase no-underline">
          Back to Swap
        </Link>
      </Card>
    </div>
  );
}
