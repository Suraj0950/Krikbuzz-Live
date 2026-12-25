import { Compass } from 'lucide-react';
import { Link } from 'react-router';
import { useDocumentTitle } from '@/components/layout/PageTitle';
import { buttonStyles } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/states';

export default function NotFoundPage() {
  useDocumentTitle('Page not found');
  return (
    <EmptyState icon={Compass} title="That one went past the boundary" action={<Link to="/" className={buttonStyles()}>Back to the live match</Link>}>
      This page doesn't exist, or the link is out of date.
    </EmptyState>
  );
}
