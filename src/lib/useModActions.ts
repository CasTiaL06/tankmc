import { confirmDialog } from '../components/ui'

// Kurulu mod işlemleri: profil listesi ve ayrıntı ekranı AYNI servisleri kullanır, böylece iki ekranın durumu tutarsız olmaz.
export interface Act {
  locked: boolean
  toggle(m: ModRec): Promise<void>
  remove(m: ModRec): Promise<void>
  change(m: ModRec, to: { id: string; number: string; older?: boolean; deps?: string[] }): Promise<boolean>
}
export function modActions(inst: Inst | undefined, put: (i: Inst) => void, toast: (m: string) => void, locked: boolean): Act {
  const t = window.tank!
  const guard = () => { if (!inst) return false; if (locked) { toast('Oyun hazırlanırken veya çalışırken mod değişikliği yapılamaz.'); return false } return true }
  // Başka modların gerektirdiği moda dokunulursa önce uyarılır; onay olmadan işlem yapılmaz
  const withDeps = async (m: ModRec, verb: string, call: (force: boolean) => ReturnType<typeof t.mods.toggle>) => {
    let r = await call(false)
    if (!r.ok && r.kind === 'dependents') { if (!(await confirmDialog({ title: `“${m.title}” ${verb}?`, text: `${r.list?.join(', ')} bu modu gerektiriyor. Devam edersen bu modlar oyunda hata verebilir.`, ok: 'Yine de devam et', danger: true }))) return; r = await call(true) }
    if (r.ok) put(r.instance); else toast(r.error)
  }
  return {
    locked,
    toggle: async m => { if (guard()) await withDeps(m, m.enabled ? 'devre dışı bırakılsın mı' : 'etkinleştirilsin mi', f => t.mods.toggle(inst!.id, m.projectId, f)) },
    remove: async m => { if (!guard()) return; if (!(await confirmDialog({ title: `“${m.title}” kaldırılsın mı?`, text: 'Mod dosyası profilden silinir.', ok: 'Kaldır', danger: true }))) return; await withDeps(m, 'kaldırılsın mı', f => t.mods.uninstall(inst!.id, m.projectId, f)) },
    change: async (m, to) => {
      if (!guard()) return false
      const lines = [`${m.title}: ${m.version || '?'} → ${to.number}`, ...(to.deps?.length ? [`Kurulacak bağımlılıklar: ${to.deps.join(', ')}`] : []), ...(to.older ? ['Bu daha eski bir sürüm: uyumluluk ve bağımlılık sorunları çıkabilir.'] : []), 'Yeni dosya önce indirilip doğrulanır; başarısız olursa mevcut sürüm korunur. Dünyalar ve mod ayarların değişmez.']
      if (!(await confirmDialog({ title: to.older ? 'Eski sürüme geçilsin mi?' : 'Mod güncellensin mi?', text: lines.join('\n\n'), ok: to.older ? 'Eski sürüme geç' : 'Güncelle', danger: !!to.older }))) return false
      const r = await t.mods.change(inst!.id, m.projectId, to.id)
      if (r.ok) { put(r.instance); toast(`${m.title}: ${r.from} → ${r.to}${r.installedDeps.length ? ` (+ ${r.installedDeps.join(', ')})` : ''}`); return true }
      toast(r.error); return false
    },
  }
}
