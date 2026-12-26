export type NeuralVoice = 'af_heart' | 'af_bella' | 'af_nicole' | 'bf_emma' | 'am_michael' | 'bm_george' | 'ef_dora';
export interface Region { x: number; y: number; width: number; height: number }
export interface DesktopAdapter {
  platform: string;
  available(): Promise<{ available: boolean; reason?: string }>;
  listWindows(): Promise<{ id: string; owner: string; title: string }[]>;
  captureWindow(id: string, destination: string): Promise<string>;
  listControls(id: string): Promise<{ name: string; role: string }[]>;
}
export function desktopAdapter(platform?: string): DesktopAdapter;
export function saveDesktopWorkflow(captures: { file: string; narration: string; region?: Region }[],
  destination: string, options?: { title?: string; voice?: string }): Promise<Workflow>;
export type Action =
  | { action: 'click'; selector: string }
  | { action: 'fill' | 'select' | 'press'; selector: string; value: string }
  | { action: 'wait'; ms: number }
  | { action: 'screenshot' }
  | { action: 'image'; file: string; region?: Region };
export type Step = Action & { narration: string; expect?: string; chapter?: string };
export interface Workflow {
  title: string;
  url?: string;
  source?: 'browser' | 'images';
  voice?: NeuralVoice | string;
  speechEngine?: 'kokoro' | 'espeak';
  speed?: number;
  viewport?: { width: number; height: number };
  mask?: string[];
  draftReview?: { approved: boolean; unresolved: { clause: number; reason: string }[];
    visibleControls?: number; hiddenControls?: number; navigation?: string };
  steps: Step[];
}
export interface InspectedControl {
  role: string;
  label: string;
  visible: boolean;
  sensitive: boolean;
  selector?: string;
}
export function inspectPage(page: import('playwright').Page): Promise<InspectedControl[]>;
export function draftFromInspection(input: { url: string; goal: string; controls: InspectedControl[];
  viewport?: { width: number; height: number } }): Workflow;
export function inspectWorkflow(input: { url: string; goal: string; headed?: boolean;
  storageState?: string; viewport?: { width: number; height: number } }): Promise<Workflow>;
export interface VideoOptions {
  output?: string;
  headed?: boolean;
  storageState?: string;
  timeout?: number;
  tempRoot?: string;
  workDir?: string;
  resume?: boolean;
  signal?: AbortSignal;
  onProgress?: (progress: { step: number; total: number }) => void;
}
export interface VideoResult {
  video: string;
  subtitles: string;
  steps: number;
  duration: number;
}
export interface Brief extends Omit<Workflow, 'steps'> {
  goal?: string;
  audience?: string;
  summary?: string;
  steps: (Action & { instruction: string; detail?: string; outcome?: string; expect?: string })[];
}
export function validateWorkflow(input: unknown): Workflow;
export function composeWorkflow(brief: Brief): Workflow;
export function createVideo(workflow: Workflow, options?: VideoOptions): Promise<VideoResult>;
export function createVideoFromBrief(brief: Brief, options?: VideoOptions): Promise<VideoResult>;
