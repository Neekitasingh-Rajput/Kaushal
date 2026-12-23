// Shows a friendly message instead of a blank screen if a page crashes while drawing.
import { Component } from 'react';

export default class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="empty error">
        <strong>Something went wrong on this page.</strong>
        <button className="btn btn-primary btn-sm" onClick={() => window.location.reload()}>Reload</button>
      </div>
    );
  }
}
