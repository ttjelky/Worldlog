import { useState } from 'react'

export const emptyWorld = {
  name: '',
  description: '',
  seed: '',
  start_date: '',
  game_version: '',
  server_address: '',
  cover_image: null,
  stock_cover: '',
  is_public: false,
}

export function useWorldForm(initial) {
  const [form, setForm] = useState(initial)
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const setBool = (k) => (_e, checked) => setForm((f) => ({ ...f, [k]: checked }))
  return { form, set, setBool, setForm }
}
