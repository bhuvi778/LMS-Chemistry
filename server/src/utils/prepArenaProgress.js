export const applyPyqResetProgress = (payload, progressRows = []) => {
  const answeredByTopic = new Map(
    progressRows.map((row) => [String(row._id), Math.max(0, Number(row.answered) || 0)]),
  );
  const apply = (topics = []) => topics.map((topic) => {
    const answered = answeredByTopic.get(String(topic._id)) || 0;
    const questionCount = Math.max(0, Number(topic.questionCount) || 0);
    return {
      ...topic,
      progress: questionCount ? Math.min(100, Math.round((answered / questionCount) * 100)) : 0,
      answeredCount: answered,
    };
  });

  if (Array.isArray(payload)) return apply(payload);
  if (Array.isArray(payload?.data)) return { ...payload, data: apply(payload.data) };
  if (Array.isArray(payload?.items)) return { ...payload, items: apply(payload.items) };
  return payload;
};
