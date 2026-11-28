import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected application error occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('NightPulse ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0D0B1A] text-slate-100 flex items-center justify-center p-6">
          <div className="max-w-lg w-full rounded-2xl border border-rose-500/30 bg-[#17152F] p-6 shadow-xl">
            <h1 className="text-xl font-bold text-rose-300">NightPulse encountered an issue</h1>
            <p className="mt-2 text-sm text-slate-300 leading-relaxed">
              {this.state.message}
            </p>
            <p className="mt-3 text-xs text-slate-400">
              If a permission or network issue occurred, you can reload the workspace or continue in Demo Mode.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex items-center justify-center rounded-xl bg-teal-500 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-teal-400 transition"
            >
              Reload NightPulse
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
