export interface UpdaterState {
  kind?:string
  status: 'paused' | 'idle' | 'checking' | 'current' | 'available' | 'downloading' | 'downloaded' | 'installing' | 'error'
  version?: string
  currentVersion?: string
  progress?: number
  received?: number
  bytesPerSecond?: number
  total?: number
  size?: number
  notes?: string
  error?: string
  message?: string
  filePath?: string
}

export interface X1UpdaterApi {
  engineStatus?:(callback:(message:string)=>void)=>()=>void
  rollback?:()=>Promise<string>
  channel?:(value?:'beta'|'stable')=>Promise<'beta'|'stable'>
  getState: () => Promise<UpdaterState>
  pause: () => Promise<UpdaterState>
  check: () => Promise<UpdaterState>
  update: () => Promise<UpdaterState>
  onStatus: (callback: (state: UpdaterState) => void) => () => void
}

declare global {
  interface Window {
    x1Metrics?: { consent(on?:boolean):Promise<boolean>; model(id:string):void }
    x1Updater?: X1UpdaterApi
  }
}
