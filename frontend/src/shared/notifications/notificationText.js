const FRIEND_TEXT = {
  friend_request: (name) => `${name} хоче додати тебе в друзі`,
  friend_accepted: (name) => `${name} приймає твій запит у друзі`,
}

export const senderName = (n) => n.from_user_display_name || n.from_user_username || 'Користувач'

/** Текст сповіщення. Про друзів складаємо тут, бо імʼя могло змінитися після надсилання. */
export const notificationText = (n) =>
  FRIEND_TEXT[n.notification_type]?.(senderName(n)) || n.message || senderName(n)
