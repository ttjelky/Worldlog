import styles from './ParticipantsSection.module.css'

export const ROLE_OPTIONS = [
  { value: 'editor', label: 'Редактор', desc: 'Може додавати та змінювати дані' },
  { value: 'viewer', label: 'Глядач', desc: 'Лише перегляд' },
]

export const ROLE_LABELS = {
  owner: 'Власник',
  editor: 'Редактор',
  viewer: 'Глядач',
}

export const ROLE_CHIP_CLASS = {
  owner: styles.roleOwner,
  editor: styles.roleEditor,
  viewer: styles.roleViewer,
}
