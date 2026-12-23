import DescriptionIcon from '@mui/icons-material/DescriptionOutlined'
import { PAGE_TYPE_ICONS } from './wikiSchemas'

export default function WikiTypeIcon({ type, fontSize = 20 }) {
  const Icon = PAGE_TYPE_ICONS[type] || DescriptionIcon
  return <Icon sx={{ fontSize }} aria-hidden="true" />
}
