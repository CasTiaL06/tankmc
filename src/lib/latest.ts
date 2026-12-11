// "Son istek kazanır": eski (geç gelen) yanıtların yeni sonuçların üzerine yazmasını engeller
export function latest() {
  let n = 0
  return { begin(): () => boolean { const my = ++n; return () => my === n }, invalidate() { n++ } }
}
