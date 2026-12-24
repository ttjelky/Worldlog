import { useNavigate } from 'react-router-dom'
import { auth } from '../../api'
import StatusScreen from '../../shared/components/StatusScreen/StatusScreen'
import { useDocumentTitle } from '../../shared/hooks/useDocumentTitle'

export default function NotFoundPage() {
  useDocumentTitle('Сторінку не знайдено')
  const navigate = useNavigate()
  const signedIn = auth.isAuthenticated()

  return (
    <StatusScreen
      look="lost"
      title="Далі світу немає"
      text="Такої сторінки не існує або її видалили. Перевір адресу чи повернись назад."
    >
      <button type="button" onClick={() => navigate(signedIn ? '/app' : '/')}>
        {signedIn ? 'До моїх світів' : 'На головну'}
      </button>
      <button type="button" onClick={() => navigate(-1)}>
        Назад
      </button>
    </StatusScreen>
  )
}
