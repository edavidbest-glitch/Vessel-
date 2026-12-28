import { Component, type ErrorInfo, type ReactNode } from 'react';
import { RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      let friendly = 'Something went wrong while loading this view.';
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed?.error && typeof parsed.error === 'string') {
          friendly = parsed.error.includes('Missing or insufficient permissions')
            ? 'Your account does not have permission for this action. Please verify your email or sign in again.'
            : parsed.error;
        }
      } catch {
        friendly = this.state.message || friendly;
      }

      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F7F7F5] dark:bg-[#0C0D0F] p-6">
          <div className="max-w-md w-full bg-white dark:bg-[#141619] border border-zinc-200 dark:border-zinc-800 rounded-2xl p-8 text-center">
            <h1 className="font-display text-xl font-semibold text-zinc-900 dark:text-zinc-100">
              Unable to load view
            </h1>
            <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
              {friendly}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F5C4D] hover:bg-[#0B4A3E] dark:bg-[#2BA088] dark:hover:bg-[#238974] text-white text-sm font-medium transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              Reload app
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
