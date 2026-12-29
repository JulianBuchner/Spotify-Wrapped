/** Content of a chart tooltip. Text nodes, not HTML: names may be typed by the person. */
export interface TooltipRow {
  color: string
  text: string
}

export function tooltipBox(head: string, rows: TooltipRow[] = []): HTMLElement {
  const box = document.createElement('div')
  const title = document.createElement('strong')
  title.textContent = head
  box.append(title)
  for (const { color, text } of rows) {
    const row = document.createElement('div')
    const dot = document.createElement('span')
    dot.style.cssText = `display:inline-block;width:8px;height:8px;margin-right:8px;border-radius:2px;background:${color}`
    row.append(dot, text)
    box.append(row)
  }
  return box
}
