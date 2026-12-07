import type { Meta } from '@storybook/react-vite'
import './base.css'
import './notebook.css'
import { scenes, viewports } from './scenes'

// Visual proposal B. Its styles apply only inside [data-direction='notebook'].
const meta = {
  title: 'Proposals/B Programmer notebook',
  parameters: { layout: 'fullscreen', viewport: { options: viewports } },
} satisfies Meta
export default meta
const b = scenes('notebook', 'proposals-b-programmer-notebook')
export const Home = b.home
export const WorkshopEditing = b.editing
export const WorkshopAfterStep = b.afterStep
export const Palette = b.palette
export const HomeStep = b.homeStep
export const WorkshopKeyboard = b.keyboard
export const WorkshopPrinted = b.printed
