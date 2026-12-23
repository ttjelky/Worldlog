export const LAST_DAY = 285

/** День світу за часткою прогорнутої сторінки (0…1). */
export const dayAt = (progress) => 1 + Math.round(progress * (LAST_DAY - 1))

/** Сонце і місяць міняються кожні 20 днів, інакше на гортанні вони б блимали. */
export const isNight = (day) => Math.floor(day / 20) % 2 === 1
