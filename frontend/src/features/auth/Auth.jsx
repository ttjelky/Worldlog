import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { TextField } from '@mui/material'
import { useAuth } from '../../authContext'
import { useDocumentTitle } from '../../shared/hooks/useDocumentTitle'
import AuthShell from './AuthShell'
import PasswordField from '../../shared/ui/PasswordField'
import { commonError, returnPath } from './authErrors'
import styles from './AuthShell.module.css'

const noStar = { inputLabel: { required: false } }

export function Login() {
  useDocumentTitle('Вхід')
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
      navigate(returnPath(location.state), { replace: true })
    } catch (err) {
      setError(commonError(err) || err.response.data?.detail || 'Неправильна пошта або пароль')
      setLoading(false)
    }
  }

  return (
    <AuthShell
      look="login"
      title="З поверненням"
      text="Твої світи на місці. Увійди й пиши далі."
      footer={
        <>
          Ще немає акаунта?{' '}
          <Link to="/register" state={location.state}>
            Створити
          </Link>
        </>
      }
    >
      <form className={styles.form} onSubmit={submit}>
        {error && (
          <p className={styles.error} role="alert">
            {error}
          </p>
        )}
        <TextField
          label="Електронна пошта"
          type="email"
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          slotProps={noStar}
          required
          autoFocus
        />
        <PasswordField
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <button type="submit" className={styles.submit} disabled={loading}>
          {loading ? 'Входимо…' : 'Увійти'}
        </button>
      </form>
    </AuthShell>
  )
}

export function Register() {
  useDocumentTitle('Реєстрація')
  const navigate = useNavigate()
  const location = useLocation()
  const { register } = useAuth()
  const [form, setForm] = useState({ username: '', email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [loading, setLoading] = useState(false)

  const change = (name) => (e) => {
    setForm((f) => ({ ...f, [name]: e.target.value }))
    setErrors((prev) => ({ ...prev, [name]: undefined }))
  }

  const submit = async (e) => {
    e.preventDefault()
    setLoading(true)
    setErrors({})
    try {
      await register(form.username, form.email, form.password)
      navigate(returnPath(location.state), { replace: true })
    } catch (err) {
      const data = err.response?.data
      const common = commonError(err)
      const byField = {
        username: data?.username?.[0],
        email: data?.email?.[0],
        password: data?.password?.[0],
      }
      const known = byField.username || byField.email || byField.password
      setErrors(
        common
          ? { form: common }
          : known
            ? byField
            : { form: data?.detail || 'Перевір введені дані' },
      )
      setLoading(false)
    }
  }

  return (
    <AuthShell
      look="register"
      title="Новий акаунт"
      text="Один на всі твої світи й світи друзів."
      footer={
        <>
          Уже є акаунт?{' '}
          <Link to="/login" state={location.state}>
            Увійти
          </Link>
        </>
      }
    >
      <form className={styles.form} onSubmit={submit}>
        {errors.form && (
          <p className={styles.error} role="alert">
            {errors.form}
          </p>
        )}
        <TextField
          label="Нікнейм"
          autoComplete="username"
          value={form.username}
          onChange={change('username')}
          error={Boolean(errors.username)}
          helperText={errors.username || 'За ним тебе знайдуть друзі'}
          slotProps={{ ...noStar, htmlInput: { minLength: 3 } }}
          required
          autoFocus
        />
        <TextField
          label="Електронна пошта"
          type="email"
          autoComplete="email"
          value={form.email}
          onChange={change('email')}
          error={Boolean(errors.email)}
          helperText={errors.email}
          slotProps={noStar}
          required
        />
        <PasswordField
          autoComplete="new-password"
          value={form.password}
          onChange={change('password')}
          error={Boolean(errors.password)}
          helperText={errors.password || 'Щонайменше 8 символів'}
          htmlInput={{ minLength: 8 }}
        />
        <button type="submit" className={styles.submit} disabled={loading}>
          {loading ? 'Створюємо…' : 'Створити акаунт'}
        </button>
      </form>
    </AuthShell>
  )
}
