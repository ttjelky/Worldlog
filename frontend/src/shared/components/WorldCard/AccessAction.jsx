/** Дія на картці світу, до якого гравець ще не має доступу. */
export default function AccessAction({ world, access }) {
  if (access.sentIds.has(world.id)) return 'Запит надіслано'
  return (
    <button
      type="button"
      disabled={access.request.isPending}
      onClick={() => access.request.mutate(world.id)}
    >
      Запросити доступ
    </button>
  )
}
