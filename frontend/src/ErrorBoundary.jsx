import { Component } from 'react';

export default class ErrorBoundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error, info) { console.error('App crashed:', error, info); }
  render() {
    if (this.state.error) {
      return (
        <div className="fatal-shell">
          <div className="fatal-card">
            <div className="fatal-icon">⚠</div>
            <h1 className="section-title" style={{ fontSize: '1.1rem', marginBottom: 6 }}>Something went wrong</h1>
            <p className="glossy-empty" style={{ fontSize: '0.8rem', marginBottom: 14 }}>We've logged this and will investigate.</p>
            <button className="btn-premium" onClick={() => window.location.reload()}>
              Refresh Session
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
