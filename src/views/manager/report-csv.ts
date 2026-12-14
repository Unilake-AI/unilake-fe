export function downloadReport(rows: (string | number)[][], filename: string) {
  const csv = rows
    .map((row) =>
      row
        .map((value) => {
          let cell = String(value)
          if (typeof value === 'string' && /^[\s]*[=+@-]/.test(cell)) cell = "'" + cell
          return '"' + cell.replaceAll('"', '""') + '"'
        })
        .join(',')
    )
    .join('\r\n')
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
