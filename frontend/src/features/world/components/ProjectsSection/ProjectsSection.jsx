import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { FolderOutlined as FolderOutlinedIcon } from '../../../../shared/components/PixelIcon/icons'
import api from '../../../../api'
import { queryKeys } from '../../../../shared/api/queryKeys'
import { SectionTabs } from '../shared/SectionHeading'
import { useExpandableCard } from '../shared/expandableCardContext'
import { useOpenItem } from '../shared/openItem'
import IdeasSection from '../IdeasSection/IdeasSection'
import ProjectsList from './ProjectsList'

// Одна картка на два розділи: проєкти та ідеї, з яких вони виростають
export default function ProjectsSection({ worldId, accent, userRole }) {
  const { payload, guard } = useExpandableCard()
  const [tab, setTab] = useState(payload?.tab || 'projects')

  // Запис, до якого перейшли зі звʼязку: спершу його вкладка, тоді він сам
  const [request, setRequest] = useState(null)
  useOpenItem(['project', 'idea'], (id, type) => {
    setTab(type === 'idea' ? 'ideas' : 'projects')
    setRequest({ id })
  })

  const { data: projects = [] } = useQuery({
    queryKey: queryKeys.projects(worldId),
    queryFn: () => api.get(`/worlds/${worldId}/projects/`).then((r) => r.data),
  })
  const { data: ideas = [] } = useQuery({
    queryKey: queryKeys.ideas(worldId),
    queryFn: () => api.get(`/worlds/${worldId}/ideas/`).then((r) => r.data),
  })

  const heading = (
    <SectionTabs
      icon={<FolderOutlinedIcon fontSize="small" />}
      label="Проєкти та ідеї"
      value={tab}
      onChange={(next) =>
        guard(() => {
          setRequest(null)
          setTab(next)
        })
      }
      tabs={[
        ['projects', 'Проєкти', projects.length],
        ['ideas', 'Ідеї', ideas.length],
      ]}
    />
  )

  return tab === 'ideas' ? (
    <IdeasSection
      worldId={worldId}
      accent={accent}
      userRole={userRole}
      heading={heading}
      request={request}
      onConverted={() => setTab('projects')}
    />
  ) : (
    <ProjectsList
      worldId={worldId}
      accent={accent}
      canEdit={Boolean(userRole) && userRole !== 'viewer'}
      projects={projects}
      request={request}
      heading={heading}
    />
  )
}
