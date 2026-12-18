// Ollama server URL. Inside a container set OLLAMA_URL, for example
// http://host.docker.internal:11434, because 127.0.0.1 is the container itself.
export const OLLAMA_URL = (process.env.OLLAMA_URL || 'http://127.0.0.1:11434').replace(/\/+$/, '')
