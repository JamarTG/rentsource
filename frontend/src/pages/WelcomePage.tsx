import { Link } from 'react-router';
import { Container } from '@/components/ui/Container';
import { useCurrentUser } from '@/features/auth/hooks';
import { GettingStarted } from '@/features/onboarding/GettingStarted';
import { useDocumentTitle } from '@/lib/useDocumentTitle';

/**
 * Where a brand-new account lands: the two things people come to do, plus the self-ticking
 * "Getting started" steps. Replaces landing on the account settings page.
 */
export function WelcomePage() {
  const { data: user } = useCurrentUser();
  useDocumentTitle('Welcome | RentSource');
  const firstName = user?.fullName.split(' ')[0];

  const choice =
    'group flex flex-col rounded-2xl border border-line bg-white p-6 transition-colors hover:border-brand-500 dark:bg-surface';
  return (
    <Container className="py-10 sm:py-14">
      <h1 className="text-2xl font-bold sm:text-3xl">
        Welcome to RentSource{firstName ? `, ${firstName}` : ''}!
      </h1>
      <p className="mt-2 text-subtle">What would you like to do first?</p>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <Link to="/" className={choice}>
          <span className="text-lg font-bold group-hover:underline">Find something to rent</span>
          <span className="mt-1 text-subtle">
            Tools, sound systems, tents, cameras and more, from owners across Jamaica.
          </span>
        </Link>
        <Link to="/my/listings/new" className={choice}>
          <span className="text-lg font-bold group-hover:underline">List an item for free</span>
          <span className="mt-1 text-subtle">
            Earn from things you already own. It stays up for as long as you want.
          </span>
        </Link>
      </div>

      <GettingStarted className="mt-8" />
    </Container>
  );
}
