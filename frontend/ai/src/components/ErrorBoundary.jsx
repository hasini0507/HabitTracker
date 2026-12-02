import { Component } from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);

    this.state = {
      hasError: false,
    };
  }

  static getDerivedStateFromError() {
    return {
      hasError: true,
    };
  }

  componentDidCatch(error, errorInfo) {
    if (import.meta.env.DEV) {
      console.error("Application error:", error, errorInfo);
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6">

          <div className="card p-8 max-w-md w-full text-center">

            <div className="w-16 h-16 mx-auto rounded-2xl bg-rose-500/10 flex items-center justify-center mb-5">

              <AlertTriangle
                size={30}
                className="text-rose-500"
              />

            </div>

            <h1 className="text-xl font-bold">
              Something went wrong
            </h1>

            <p className="text-sm text-muted mt-3">
              An unexpected error occurred. Please reload
              the application and try again.
            </p>

            <button
              type="button"
              className="btn-primary mt-6 mx-auto"
              onClick={() => window.location.reload()}
            >
              <RefreshCw size={16} />
              Reload application
            </button>

          </div>

        </div>
      );
    }

    return this.props.children;
  }
}