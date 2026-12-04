/**
 * WorldInteraction — Lightweight zero-render-loop state bridge between
 * the Three.js PersistentWorld (raycasting & 3D animations) and LandingSceneHud.
 */

export type MonitorFilter = 'all' | 'devices' | 'activity' | 'events';

export interface HoveredObjectInfo {
  id: string;
  title: string;
  detail: string;
  x: number;
  y: number;
}

export interface WorldInteractionState {
  monitorFilter: MonitorFilter;
  detectionSignalIdx: number | null;
  investigationNodeIdx: number | null;
  responseStageOverride: number | null;
  guardianPulseAt: number;
  hovered: HoveredObjectInfo | null;
}

type Listener = (state: WorldInteractionState) => void;

class WorldInteractionBus {
  private state: WorldInteractionState = {
    monitorFilter: 'all',
    detectionSignalIdx: null,
    investigationNodeIdx: null,
    responseStageOverride: null,
    guardianPulseAt: -10,
    hovered: null,
  };

  private listeners = new Set<Listener>();

  public getState(): WorldInteractionState {
    return this.state;
  }

  public subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener(this.state);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    this.listeners.forEach((l) => l(this.state));
  }

  public setMonitorFilter(filter: MonitorFilter): void {
    const next = this.state.monitorFilter === filter ? 'all' : filter;
    this.state = { ...this.state, monitorFilter: next };
    this.emit();
  }

  public setDetectionSignal(idx: number | null): void {
    const next = this.state.detectionSignalIdx === idx ? null : idx;
    this.state = { ...this.state, detectionSignalIdx: next };
    this.emit();
  }

  public setInvestigationNode(idx: number | null): void {
    const next = this.state.investigationNodeIdx === idx ? null : idx;
    this.state = { ...this.state, investigationNodeIdx: next };
    this.emit();
  }

  public setResponseStage(idx: number | null): void {
    const next = this.state.responseStageOverride === idx ? null : idx;
    this.state = { ...this.state, responseStageOverride: next };
    this.emit();
  }

  public triggerGuardianPulse(elapsed: number): void {
    this.state = { ...this.state, guardianPulseAt: elapsed };
    this.emit();
  }

  public setHovered(hovered: HoveredObjectInfo | null): void {
    const prev = this.state.hovered;
    if (
      prev?.id === hovered?.id &&
      prev?.x === hovered?.x &&
      prev?.y === hovered?.y
    ) {
      return;
    }
    this.state = { ...this.state, hovered };
    this.emit();
  }

  public reset(): void {
    this.state = {
      monitorFilter: 'all',
      detectionSignalIdx: null,
      investigationNodeIdx: null,
      responseStageOverride: null,
      guardianPulseAt: -10,
      hovered: null,
    };
    this.emit();
  }
}

export const worldInteraction = new WorldInteractionBus();
