import { Component, Suspense, type ErrorInfo, type ReactNode } from "react";
import { FullPageSpinner } from "./FullPageSpinner";
import { Message } from "./Message";

interface RouteBoundaryProps {
  children: ReactNode;
  resetKey: string;
}

export class RouteBoundary extends Component<RouteBoundaryProps, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Page failed to load.", error, info.componentStack);
  }

  componentDidUpdate(previousProps: RouteBoundaryProps) {
    if (this.state.failed && previousProps.resetKey !== this.props.resetKey) {
      this.setState({ failed: false });
    }
  }

  render() {
    if (this.state.failed) {
      return (
        <Message type="error" onRetry={() => window.location.reload()}>
          Couldn't load this page.
        </Message>
      );
    }

    return <Suspense fallback={<FullPageSpinner />}>{this.props.children}</Suspense>;
  }
}
