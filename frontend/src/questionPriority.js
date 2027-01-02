const PRIORITY_ORDER = { High: 0, Medium: 1, Low: 2 }

// Keep every questions view in the same High -> Medium -> Low order, even for
// analyses saved before priority ordering was enforced by the backend.
export function sortQuestionsByPriority(questions) {
  if (!Array.isArray(questions)) return []
  return questions
    .map((question, index) => ({ question, index }))
    .sort((a, b) => {
      const aRank = PRIORITY_ORDER[a.question?.priority] ?? 3
      const bRank = PRIORITY_ORDER[b.question?.priority] ?? 3
      return aRank - bRank || a.index - b.index
    })
    .map(({ question }) => question)
}
