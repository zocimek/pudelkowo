import { postProbe } from '../client'

declare global {
  interface Window {
    postProbe: typeof postProbe
  }
}

window.postProbe = postProbe
