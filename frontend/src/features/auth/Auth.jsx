import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Button, TextField, Alert } from '@mui/material'
import AuthShell from '../../shared/components/AuthShell/AuthShell'
import { useAuth } from '../../authContext'
import styles from './Auth.module.css'

export function Login() {
  const navigate = useNavigate()
  const location = useLocation()
  const { login } = useAuth()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      await login(email, password)
      const from = location.state?.from
      const target = from?.pathname ? `${from.pathname}${from.search || ''}` : '/app'
      navigate(target, { replace: true })
    } catch (err) {
      const status = err?.response?.status
      if (!err?.response) {
        setError('Немає зʼєднання із сервером. Перевір інтернет і спробуй ще раз.')
      } else if (status === 429) {
        setError('Забагато спроб входу. Зачекай хвилину й спробуй знову.')
      } else if (status >= 500) {
        setError('Помилка сервера. Спробуй пізніше.')
      } else {
        setError(err.response?.data?.detail || 'Невірна електронна пошта або пароль')
      }
      setLoading(false)
    }
  }

  return (
    <AuthShell
      title="З поверненням"
      subtitle="Увійди, щоб керувати своїми світами"
      footer={
        <span>
          Немає акаунта?{' '}
          <Button className={styles.footerLink} onClick={() => navigate('/register')}>
            Зареєструватись
          </Button>
        </span>
      }
    >
      <form className={styles.form} onSubmit={submit}>
        {error && <Alert severity="error">{error}</Alert>}
        <TextField
          label="Електронна пошта"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          autoFocus
        />
        <TextField
          label="Пароль"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        <Button type="submit" className={styles.submitBtn} disabled={loading}>
          {loading ? 'Вхід...' : 'Увійти'}
        </Button>
      </form>
    </AuthShell>
  )
}

export function Register() {
  const navigate = useNavigate()
  const { register } = useAuth()
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setError('')
    try {
      await register(username, email, password)
      navigate('/app')
    } catch (err) {
      const data = err.response?.data
      const status = err.response?.status
      if (!err.response) {
        setError('Немає зʼєднання із сервером. Перевір інтернет і спробуй ще раз.')
      } else if (status === 429) {
        setError('Забагато спроб. Зачекай хвилину й спробуй знову.')
      } else if (status === 400 && data) {
        const msg = data?.username?.[0] || data?.email?.[0] || data?.password?.[0] || data?.detail
        setError(msg || 'Перевір введені дані')
      } else {
        setError('Щось пішло не так. Спробуй ще раз.')
      }
      setLoading(false)
    }
  }

  return (
    <AuthShell
      title="Створити акаунт"
      subtitle="Твій світ заслуговує на власний паспорт"
      footer={
        <span>
          Вже є акаунт?{' '}
          <Button className={styles.footerLink} onClick={() => navigate('/login')}>
            Увійти
          </Button>
        </span>
      }
    >
      <form className={styles.form} onSubmit={submit}>
        {error && <Alert severity="error">{error}</Alert>}
        <TextField
          label="Ім'я користувача"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          required
          autoFocus
        />
        <TextField
          label="Електронна пошта"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <TextField
          label="Пароль"
          type="password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          slotProps={{ htmlInput: { minLength: 8 } }}
          helperText="Мінімум 8 символів"
        />
        <Button type="submit" className={styles.submitBtn} disabled={loading}>
          {loading ? 'Створення...' : 'Зареєструватись'}
        </Button>
      </form>
    </AuthShell>
  )
}
