import { Component, type ErrorInfo, type ReactNode } from "react";
import { DataError } from "../data/training-data.ts";

interface Props {
  onReset: () => void;
  children: ReactNode;
}

interface State {
  error: Error | null;
}

/** Catches data-loading/render errors below the header and offers a retry. */
export class DataErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(error, info.componentStack);
  }

  private retry = () => {
    this.props.onReset();
    this.setState({ error: null });
  };

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    const known = error instanceof DataError;
    return (
      <div role="alert" className="card mx-auto mt-16 max-w-lg p-6 text-center">
        <p className="eyebrow">Something went wrong</p>
        <h1 className="mt-2 text-xl font-semibold tracking-tight">
          {known && error.kind === "missing"
            ? "No training data yet"
            : known && error.kind === "stale"
              ? "Training data is out of date"
              : "Couldn’t show the training data"}
        </h1>
        <p className="mt-2 text-sm text-ink-2">
          {known ? error.message : "An unexpected error occurred while drawing the dashboard."}
        </p>
        <button
          type="button"
          onClick={this.retry}
          className="mt-5 rounded-full bg-accent px-4 py-2 text-sm font-semibold text-accent-ink transition-transform active:scale-95"
        >
          Try again
        </button>
      </div>
    );
  }
}
