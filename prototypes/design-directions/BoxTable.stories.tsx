import type { Meta } from '@storybook/react-vite'
import './base.css'
import './table.css'
import { scenes, viewports } from './scenes'

// Visual proposal A. Its styles apply only inside [data-direction='table'].
const meta = {
  title: 'Proposals/A Box table',
  parameters: { layout: 'fullscreen', viewport: { options: viewports } },
} satisfies Meta
export default meta
const a = scenes('table', 'proposals-a-box-table')
export const Home = a.home
export const WorkshopEditing = a.editing
export const WorkshopAfterStep = a.afterStep
export const Palette = a.palette
export const HomeStep = a.homeStep
export const WorkshopKeyboard = a.keyboard
export const WorkshopPrinted = a.printed
