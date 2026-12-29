export type Round = {
  pending: string[]
  saved: string[]
  skipped: string[]
  existing: string[]
  total: number
}

export function orderedIds(ids: string[], preference: unknown) {
  const available = new Set(ids)
  const ordered: string[] = []
  if (Array.isArray(preference)) {
    for (const id of preference) if (available.delete(id)) ordered.push(id)
  }
  return [...ordered, ...available]
}

export function startRound(ids: string[], recorded: string[]): Round {
  const done = new Set(recorded)
  const pending = ids.filter(id => !done.has(id))
  return { pending, existing: ids.filter(id => done.has(id)), saved: [], skipped: [], total: pending.length }
}

export function advance(round: Round, status: "saved" | "skipped" | "existing"): Round {
  const [id, ...pending] = round.pending
  if (!id) return round
  return { ...round, pending, [status]: [...round[status], id] }
}

export function retrySkipped(round: Round): Round {
  return { ...round, pending: round.skipped, total: round.skipped.length, skipped: [] }
}
