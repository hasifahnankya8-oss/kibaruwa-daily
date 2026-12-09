import { Component, ErrorInfo, ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected application error occurred.',
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Application ErrorBoundary caught:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      let friendlyMessage = 'Something went wrong while syncing data. Please reload and try again.';
      try {
        const parsed = JSON.parse(this.state.errorMessage);
        if (parsed?.error) {
          friendlyMessage = `Access or sync error (${parsed.operationType ?? 'operation'}): ${parsed.error}`;
        }
      } catch {
        friendlyMessage = this.state.errorMessage;
      }

      return (
        <div className="flex min-h-screen items-center justify-center bg-[#F8F9FA] p-6">
          <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6">
            <p className="text-xs font-semibold text-red-700">Application Notice</p>
            <h1 className="font-display mt-2 text-xl font-bold text-slate-900">
              Unable to complete request
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">{friendlyMessage}</p>
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, errorMessage: '' })}
              className="mt-5 rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 cursor-pointer"
            >
              Return to Kibaruwa Daily
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
