import { createContext, useContext } from 'react'

/**
 * Tells a screen where it is drawn. On a phone every screen fills the display. On a laptop a
 * SplitView draws the list and the opened item side by side, so the opened item needs no
 * back button and the list needs to know it shares the display.
 */
export interface Pane {
  /** The screen sits next to a list that is still visible: hide its back button. */
  besideList: boolean
}

export const PaneContext = createContext<Pane>({ besideList: false })

export const usePane = () => useContext(PaneContext)
