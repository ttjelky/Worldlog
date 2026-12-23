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

export const isWorldFormDirty = (form) =>
  Object.keys(emptyWorld).some((key) => form[key] !== emptyWorld[key])

export function toWorldFormData(form) {
  const data = new FormData()
  Object.entries(form).forEach(([key, value]) => {
    if (value !== null && value !== '') data.append(key, value)
  })
  return data
}
