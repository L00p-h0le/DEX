import { Card } from '../components/ui/Card';
import { ButtonLink } from '../components/ui/ButtonLink';

export function NotFoundPage() {
  return (
    <div className="max-w-md mx-auto text-center">
      <Card variant="bezel" innerClassName="flex flex-col items-center gap-3 py-6">
        <p className="m-0 font-display font-bold text-6xl tracking-tight text-primary">404</p>
        <p className="m-0 font-medium text-muted">This page left the pool.</p>
        <ButtonLink to="/swap" variant="primary" className="mt-2">
          Back to Swap
        </ButtonLink>
      </Card>
    </div>
  );
}
