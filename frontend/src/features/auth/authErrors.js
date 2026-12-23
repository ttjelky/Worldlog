/** Помилки, однакові для входу й реєстрації. null, якщо сервер назвав конкретну причину. */
export function commonError(err) {
  const status = err?.response?.status
  if (!err?.response) return 'Немає зʼєднання із сервером. Перевір інтернет і спробуй ще раз.'
  if (status === 429) return 'Забагато спроб. Зачекай хвилину й спробуй знову.'
  if (status >= 500) return 'Сервер не впорався із запитом. Спробуй трохи пізніше.'
  return null
}

/** Куди повернути гравця після входу: сторінка, з якої його перенаправило, або світи. */
export function returnPath(state) {
  const from = state?.from
  return from?.pathname ? `${from.pathname}${from.search || ''}` : '/app'
}
