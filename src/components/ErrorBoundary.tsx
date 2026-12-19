import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('App ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-[100dvh] items-center justify-center bg-[#060A09] p-6 text-[#F4F6F5]">
          <div className="w-full max-w-md rounded-xl border border-[#F5B942]/35 bg-[#0D1412] p-6 text-center">
            <h1 className="font-display text-3xl font-bold text-white">Something went wrong</h1>
            <p className="mt-2 text-sm text-[#9BA8A1]">
              Please reload the page to reconnect to the league hub.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 rounded-md bg-[#F5B942] px-5 py-2.5 text-sm font-bold text-[#0A0E0C] hover:bg-[#E5A72B]"
            >
              Reload App
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
