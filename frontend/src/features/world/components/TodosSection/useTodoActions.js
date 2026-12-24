import { useMutation, useQueryClient } from '@tanstack/react-query'
import api from '../../../../api'
import { queryKeys } from '../../../../shared/api/queryKeys'
import { useFeedback } from '../../../../shared/feedback/feedbackContext'
import { useUndo } from '../../../../shared/undo/undoContext'
import { useInlineSave } from '../shared/useInlineSave'

/** Дії із задачею, однакові в картці задач, у проєкті й у відкритій задачі. */
export function useTodoActions(worldId) {
  const qc = useQueryClient()
  const { notify } = useFeedback()
  const undo = useUndo()
  const todosKey = queryKeys.todos(worldId)
  const projectsKey = queryKeys.projects(worldId)
  const worldKey = queryKeys.world(worldId)

  const { mutate: toggle } = useMutation({
    mutationFn: (todo) =>
      api.patch(`/worlds/${worldId}/todos/${todo.id}/`, { is_done: !todo.is_done }),
    onMutate: async (todo) => {
      const next = !todo.is_done
      await qc.cancelQueries({ queryKey: todosKey })
      await qc.cancelQueries({ queryKey: projectsKey })
      const prevTodos = qc.getQueryData(todosKey)
      const prevProjects = qc.getQueryData(projectsKey)
      qc.setQueryData(todosKey, (old) =>
        old?.map((x) => (x.id === todo.id ? { ...x, is_done: next } : x)),
      )
      qc.setQueryData(projectsKey, (old) =>
        old?.map((p) => {
          if (p.id !== todo.project) return p
          const total = p.todos_count ?? 0
          const done = Math.max(0, (p.todos_done ?? 0) + (next ? 1 : -1))
          return { ...p, todos_done: done, progress: total ? Math.round((done / total) * 100) : 0 }
        }),
      )
      return { prevTodos, prevProjects }
    },
    onError: (_err, _todo, ctx) => {
      if (ctx?.prevTodos) qc.setQueryData(todosKey, ctx.prevTodos)
      if (ctx?.prevProjects) qc.setQueryData(projectsKey, ctx.prevProjects)
      notify('Не вдалося оновити задачу')
    },
    onSettled: () => {
      ;[todosKey, projectsKey, worldKey].forEach((queryKey) => qc.invalidateQueries({ queryKey }))
    },
  })

  const patch = useInlineSave({
    request: (id, changes) => api.patch(`/worlds/${worldId}/todos/${id}/`, changes),
    listKey: todosKey,
    alsoKeys: [projectsKey, worldKey],
  })

  const remove = (todo) =>
    undo.deleteItem({
      id: todo.id,
      url: `/worlds/${worldId}/todos/${todo.id}/`,
      queryKeys: [todosKey, projectsKey, worldKey],
      message: `Задачу «${todo.title}» видалено`,
      nouns: ['задача', 'задачі', 'задач'],
    })

  return { toggle, patch, remove }
}
