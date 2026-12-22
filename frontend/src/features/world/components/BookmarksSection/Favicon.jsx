import { useState } from 'react'
import { OpenInNew as OpenInNewIcon } from '../../../../shared/components/PixelIcon/icons'

export default function Favicon({ domain }) {
  const [stage, setStage] = useState(0)
  if (!domain || stage > 1) {
    return <OpenInNewIcon fontSize="small" />
  }
  const src =
    stage === 0
      ? `https://${domain}/favicon.ico`
      : `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=64`
  return (
    <img
      src={src}
      alt=""
      width={16}
      height={16}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setStage((s) => s + 1)}
    />
  )
}
