/** Merge independently paged chronological sources before advancing the cursor. */
export function chronologicalPage<T extends { id:string;created_at:string }>(sources:T[][],limit:number) {
  const unique=[...new Map(sources.flat().map(row=>[row.id,row])).values()]
    .sort((a,b)=>b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id))
  const rows=unique.slice(0,limit)
  return { rows,overflow:unique.length>limit,before:rows.at(-1)?.created_at ?? null }
}
