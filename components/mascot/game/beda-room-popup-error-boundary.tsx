"use client";

import { Component, type ReactNode } from "react";

type Props = {
  children: ReactNode;
  onReset?: () => void;
};

type State = { error: Error | null };

/** Keeps a broken gift / tree popup from tearing down the whole Bé Da screen. */
export class BedaRoomPopupErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error) {
    console.error("[beda room popup]", error);
    this.props.onReset?.();
  }

  render() {
    if (this.state.error) return null;
    return this.props.children;
  }
}