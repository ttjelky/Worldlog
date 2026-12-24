/** Додає створений запис у список одразу, щоб його можна було відкрити, не чекаючи запиту. */
export const cacheCreated = (qc, queryKey, item) =>
  qc.setQueryData(queryKey, (old) =>
    !old || !item?.id || old.some((x) => x.id === item.id) ? old : [item, ...old],
  )
