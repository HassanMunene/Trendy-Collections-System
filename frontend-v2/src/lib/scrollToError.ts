/** After a save fails validation, bring the first highlighted field into view: long forms hide it. */
export function scrollToFirstError(formId: string) {
  requestAnimationFrame(() => {
    const field = document.querySelector<HTMLElement>(`#${formId} [aria-invalid="true"]`)
    field?.scrollIntoView({ block: 'center', behavior: 'smooth' })
    field?.focus({ preventScroll: true })
  })
}
