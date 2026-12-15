export function excerpts(text: string, question = "", limit = 5) {
  const words = [
    ...new Set(question.toLowerCase().match(/[\p{L}\d]{3,}/gu)),
  ].slice(0, 20);
  return (
    text
      .split(/\n+|(?<=[.!?])\s+/)
      .flatMap((x) => x.match(/.{1,400}/gu) ?? [])
      .map((x) => ({
        x,
        n: words.filter((w) => x.toLowerCase().includes(w)).length,
      }))
      .filter((x) => !words.length || x.n)
      .sort((a, b) => b.n - a.n)
      .slice(0, limit)
      .map((v) => v.x)
      .join("\n") || "No matching passage."
  );
}
