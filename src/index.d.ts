export type Step = { narration: string; expect?: string } & (
  | { action: 'click'; selector: string }
  | { action: 'fill' | 'select' | 'press'; selector: string; value: string }
  | { action: 'wait'; ms: number }
  | { action: 'screenshot' }
);
export interface Workflow {
  title: string;
  url: string;
  steps: Step[];
  voice?: string;
  speed?: number;
  viewport?: { width: number; height: number };
  mask?: string[];
}
export interface VideoOptions {
  output?: string;
  headed?: boolean;
  storageState?: string;
  timeout?: number;
  tempRoot?: string;
  onProgress?: (progress: { step: number; total: number }) => void;
}
export interface VideoResult {
  video: string;
  subtitles: string;
  steps: number;
  duration: number;
}
export function validateWorkflow(input: unknown): Required<Workflow>;
export function createVideo(workflow: Workflow, options?: VideoOptions): Promise<VideoResult>;
