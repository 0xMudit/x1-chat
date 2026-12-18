export interface UpdaterState {
  status: 'idle' | 'available' | 'downloading' | 'downloaded' | 'installing' | 'error'
  version?: string
  currentVersion?: string
  progress?: number
  received?: number
  total?: number
  size?: number
  notes?: string
  error?: string
  message?: string
  filePath?: string
}

export interface X1UpdaterApi {
  getState: () => Promise<UpdaterState>
  update: () => Promise<UpdaterState>
  onStatus: (callback: (state: UpdaterState) => void) => () => void
}

declare global {
  interface Window {
    x1Updater?: X1UpdaterApi
  }
}
