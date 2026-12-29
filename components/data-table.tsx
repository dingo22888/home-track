"use client"

import { useIsMobile } from "@/hooks/use-mobile"
import { useMemo } from "react"
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight } from "lucide-react"
import {
  flexRender, getCoreRowModel, getPaginationRowModel, getSortedRowModel,
  useReactTable, type ColumnDef,
} from "@tanstack/react-table"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Button } from "@/components/ui/button"
import { useI18n } from "@/lib/i18n"

export function DataTable<T extends { id: string }>({
  data, columns, label, newest = false,
}: { data: T[]; columns: ColumnDef<T>[]; label: string; newest?: boolean }) {
  const { locale, language } = useI18n()
  const collator = useMemo(() => new Intl.Collator(locale, { numeric: true, sensitivity: "base" }), [locale])
  const table = useReactTable({
    data, columns, getRowId: row => row.id,
    initialState: {
      sorting: newest ? [{ id: "reading_date", desc: true }] : [{ id: "name", desc: false }],
      pagination: { pageIndex: 0, pageSize: 25 },
    },
    enableSortingRemoval: false,
    enableMultiSort: false,
    defaultColumn: {
      sortDescFirst: false,
      sortUndefined: "last",
      sortingFn: (a,b,id) => {
        const x = a.getValue(id), y = b.getValue(id)
        return typeof x === "number" && typeof y === "number" ? x-y :
          collator.compare(String(x ?? ""), String(y ?? ""))
      },
    },
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  })
  const de = language === "de"
  const mobile = useIsMobile()
  const sort = table.getState().sorting[0]
  const Direction = sort.desc ? ArrowDown : ArrowUp
  return <>
    {mobile ? <section aria-label={label} className="mobile-list">
      <div className="flex items-center gap-2 border-b bg-muted/50 px-3 py-1">
        <label className="flex min-w-0 flex-1 items-center gap-2 text-sm text-muted-foreground">
          {de ? "Sortieren" : "Sort by"}
          <select className="min-h-11 min-w-0 flex-1 rounded bg-card px-1 text-base text-foreground"
            value={sort.id} onChange={event => table.setSorting([{id:event.target.value, desc:false}])}>
            {table.getAllLeafColumns().map(column => <option key={column.id} value={column.id}>
              {String(column.columnDef.header)}
            </option>)}
          </select>
        </label>
        <Button size="icon" variant="ghost" className="size-11 text-primary"
          aria-label={sort.desc ? (de ? "Aufsteigend sortieren" : "Sort ascending") : (de ? "Absteigend sortieren" : "Sort descending")}
          onClick={() => table.getColumn(sort.id)?.toggleSorting()}><Direction /></Button>
      </div>
      <ul className="divide-y">
        {table.getRowModel().rows.map(row => <li key={row.id} className="px-3 py-2">
          <dl className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm tabular-nums">
            {row.getVisibleCells().map(cell => {
              const id = cell.column.id
              if ((id === "notes" || id === "location") && !cell.getValue()) return null
              return <div key={cell.id} data-field={id}>
                <dt className="sr-only">{String(cell.column.columnDef.header)}</dt>
                <dd>{flexRender(cell.column.columnDef.cell, cell.getContext())}</dd>
              </div>
            })}
          </dl>
        </li>)}
      </ul>
    </section> : <Table aria-label={label}>
      <TableHeader>
        {table.getHeaderGroups().map(group => <TableRow key={group.id}>
          {group.headers.map(header => {
            const direction = header.column.getIsSorted()
            const Icon = direction === "asc" ? ArrowUp : direction === "desc" ? ArrowDown : ArrowUpDown
            return <TableHead key={header.id} scope="col"
              aria-sort={direction === "asc" ? "ascending" : direction === "desc" ? "descending" : undefined}>
              <button type="button" className="flex min-h-11 w-full items-center gap-1.5 rounded-sm hover:text-primary focus-visible:ring-2 focus-visible:ring-ring"
                onClick={header.column.getToggleSortingHandler()}>
                {flexRender(header.column.columnDef.header,header.getContext())}
                <Icon aria-hidden className={direction ? "size-4 text-primary" : "size-3.5 text-muted-foreground"} />
              </button>
            </TableHead>
          })}
        </TableRow>)}
      </TableHeader>
      <TableBody>
        {table.getRowModel().rows.map(row => <TableRow key={row.id}>
          {row.getVisibleCells().map(cell => <TableCell key={cell.id}>
            {flexRender(cell.column.columnDef.cell, cell.getContext())}
          </TableCell>)}
        </TableRow>)}
      </TableBody>
    </Table>}
    {table.getPageCount()>1 && <div className="flex items-center justify-between gap-2 border-t px-4 py-3 text-sm">
      <span aria-live="polite">{de?"Seite":"Page"} {table.getState().pagination.pageIndex+1} / {table.getPageCount()} · {data.length} {de?"Einträge":"entries"}</span>
      <div className="flex gap-2">
        <Button size="icon" variant="outline" aria-label={de?"Vorherige Seite":"Previous page"} disabled={!table.getCanPreviousPage()} onClick={()=>table.previousPage()}><ChevronLeft /></Button>
        <Button size="icon" variant="outline" aria-label={de?"Nächste Seite":"Next page"} disabled={!table.getCanNextPage()} onClick={()=>table.nextPage()}><ChevronRight /></Button>
      </div>
    </div>}
  </>
}
