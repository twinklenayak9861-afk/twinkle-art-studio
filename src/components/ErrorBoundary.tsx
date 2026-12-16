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
      message: error.message || 'An unexpected error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F7F2E8] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#B99A54]/40 rounded-xl p-8 text-center shadow-sm">
            <h1 className="font-display text-3xl font-bold text-[#214B38] mb-3">
              Something went wrong
            </h1>
            <p className="text-sm text-[#4A5D52] mb-6 leading-relaxed">
              We ran into a temporary issue loading this page. Please refresh or return to the
              studio home page.
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.href = '/';
              }}
              className="px-5 py-2.5 bg-[#214B38] text-[#F7F2E8] rounded-lg text-sm font-medium hover:bg-[#193A2B] transition-colors"
            >
              Return Home
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
