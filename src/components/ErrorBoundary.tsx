import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error): void {
    console.error('App error boundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full w-full flex-col items-center justify-center bg-[#F6EFE9] p-6 text-center text-[#332425]">
          <h1 className="font-display text-3xl font-medium">You</h1>
          <p className="mt-2 max-w-sm text-sm text-[#725A5D]">
            Une erreur inattendue est survenue. Rechargez la page pour reprendre tranquillement.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-5 rounded-full bg-[#9C4B5A] px-5 py-2.5 text-sm font-medium text-white cursor-pointer"
          >
            Recharger
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
