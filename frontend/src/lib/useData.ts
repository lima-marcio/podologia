import { useCallback, useEffect, useState } from 'react'

/** Carrega dados de uma função assíncrona e expõe reload. */
export function useData<T>(loader: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const load = useCallback(loader, deps)

  const reload = useCallback(async () => {
    setLoading(true)
    try {
      setData(await load())
      setError(null)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao carregar dados.')
    } finally {
      setLoading(false)
    }
  }, [load])

  useEffect(() => {
    let alive = true
    setLoading(true)
    load()
      .then((d) => alive && (setData(d), setError(null)))
      .catch((e) => alive && setError(e instanceof Error ? e.message : 'Erro ao carregar dados.'))
      .finally(() => alive && setLoading(false))
    return () => {
      alive = false
    }
  }, [load])

  return { data, error, loading, reload, setData }
}
