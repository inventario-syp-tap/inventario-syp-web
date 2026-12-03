import '@testing-library/jest-dom/vitest'
import { cleanup, configure } from '@testing-library/react'
import { afterEach } from 'vitest'

// Sin `globals` de Vitest, Testing Library no desmonta solo entre pruebas.
afterEach(() => cleanup())

// `findBy…` y `waitFor` esperan 1 s por defecto: con la PC ocupada, la primera pintura tras la consulta falsa
// llegó a tardar más (S12, encabezado.test.tsx). 5 s da margen sin ocultar fallos: lo que nunca aparece igual falla.
configure({ asyncUtilTimeout: 5_000 })

// jsdom no trae lo que usan Radix (popover, checkbox) y cmdk (combobox): versiones mínimas solo para pruebas.
if (!('ResizeObserver' in globalThis)) {
  class ResizeObserverFalso {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  Object.defineProperty(globalThis, 'ResizeObserver', { value: ResizeObserverFalso, configurable: true })
}
if (!Element.prototype.scrollIntoView) Element.prototype.scrollIntoView = function scrollIntoView() {}
if (!Element.prototype.hasPointerCapture) Element.prototype.hasPointerCapture = () => false
if (!Element.prototype.releasePointerCapture) Element.prototype.releasePointerCapture = () => {}
