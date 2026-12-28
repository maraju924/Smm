import React from 'react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallbackTitle?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  errorStack?: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      errorStack: undefined,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected rendering error occurred.',
      errorStack: error?.stack,
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('[Boostlagbe ErrorBoundary]', error, info?.componentStack);
  }

  private handleReset = () => {
    this.setState({ hasError: false, errorMessage: '', errorStack: undefined });
  };

  private handleReload = () => {
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-[60vh] flex items-center justify-center p-6 bg-slate-950 text-slate-100">
        <div className="max-w-lg w-full rounded-2xl border border-rose-500/30 bg-slate-900/90 p-6 shadow-2xl space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400 font-bold text-lg">
              !
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">
                {this.props.fallbackTitle || 'কিছু একটা সমস্যা হয়েছে (Something went wrong)'}
              </h2>
              <p className="text-xs text-slate-400">
                ভয় পাবেন না—আপনার অ্যাকাউন্ট ও ব্যালেন্স সম্পূর্ণ নিরাপদ আছে।
              </p>
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-rose-300 break-words">
            {this.state.errorMessage}
          </div>

          <div className="flex flex-wrap gap-3 pt-1">
            <button
              type="button"
              onClick={this.handleReset}
              className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold transition cursor-pointer"
            >
              আবার চেষ্টা করুন
            </button>
            <button
              type="button"
              onClick={this.handleReload}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-sm font-semibold border border-slate-700 transition cursor-pointer"
            >
              পেজ রিলোড দিন
            </button>
          </div>
        </div>
      </div>
    );
  }
}

export default ErrorBoundary;
