import { Component, type ReactNode } from 'react';
import { ErrorState } from '@/components/ui/states';

/** Last resort for rendering bugs and for lazy chunks that disappear after a deployment. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { hasFailed: boolean }> {
  override state = { hasFailed: false };

  static getDerivedStateFromError() {
    return { hasFailed: true };
  }

  override render() {
    if (!this.state.hasFailed) return this.props.children;
    return <ErrorState message="This page ran into a problem. Reloading usually fixes it." onRetry={() => window.location.reload()} />;
  }
}
