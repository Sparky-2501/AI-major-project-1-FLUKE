import { Component } from 'react';
import ErrorScene from './ErrorScene.jsx';

/** Catches crashes while drawing a page, including a page file that failed to load. */
export default class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    console.error(error);
  }

  render() {
    return this.state.failed ? <ErrorScene kind="crash" /> : this.props.children;
  }
}
