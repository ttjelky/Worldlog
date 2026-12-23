import { useState } from 'react'
import { IconButton, InputAdornment, TextField } from '@mui/material'
import VisibilityIcon from '@mui/icons-material/VisibilityOutlined'
import VisibilityOffIcon from '@mui/icons-material/VisibilityOffOutlined'

export default function PasswordField({ htmlInput, ...props }) {
  const [shown, setShown] = useState(false)
  return (
    <TextField
      label="Пароль"
      type={shown ? 'text' : 'password'}
      required
      {...props}
      slotProps={{
        htmlInput,
        inputLabel: { required: false },
        input: {
          endAdornment: (
            <InputAdornment position="end">
              <IconButton
                size="small"
                onClick={() => setShown((v) => !v)}
                aria-label={shown ? 'Сховати пароль' : 'Показати пароль'}
              >
                {shown ? (
                  <VisibilityOffIcon fontSize="small" />
                ) : (
                  <VisibilityIcon fontSize="small" />
                )}
              </IconButton>
            </InputAdornment>
          ),
        },
      }}
    />
  )
}
