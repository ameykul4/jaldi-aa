"use client";
import { Component, type ReactNode } from "react";

export class ErrorBoundary extends Component<{ children: ReactNode; label: string }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div role="alert" className="rounded-[var(--r-card)] border border-t3 bg-surface p-4 text-sm">
        <p className="display text-xl text-t3">{this.props.label} stopped</p>
        <p className="mt-1 text-dim">{this.state.error.message}</p>
        <button className="mt-3 rounded-[var(--r-chip)] bg-raised px-3 py-1" onClick={() => this.setState({ error: null })}>Try again</button>
      </div>
    );
  }
}
