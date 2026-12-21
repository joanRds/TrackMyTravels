import ConfirmDialog from '~/components/ConfirmDialog.vue'

// Remplace window.confirm() par une modale Nuxt UI : `if (await confirm({ title: '…' })) …`
export function useConfirm() {
  const overlay = useOverlay()
  const modal = overlay.create(ConfirmDialog, { destroyOnClose: true })
  return async (props: { title: string; description?: string; confirmLabel?: string; danger?: boolean }) =>
    Boolean(await modal.open(props))
}
