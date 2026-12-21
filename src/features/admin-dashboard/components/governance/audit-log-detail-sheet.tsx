'use client'

import { Badge } from '@/components/ui/badge'
import { Pre } from '@/components/ui/pre'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle
} from '@/components/ui/sheet'
import { formatDateTimeId } from '@/lib/format-id'
import type { AuditLogItemDto } from '../../types'

export function AuditLogDetailSheet({
  item,
  open,
  onOpenChange
}: {
  item: AuditLogItemDto | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  if (!item) {
    return null
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="w-full sm:max-w-xl">
        <SheetHeader>
          <SheetTitle className="font-mono">{item.action}</SheetTitle>
          <SheetDescription>
            {formatDateTimeId(item.createdAt)} | {item.entityType}
            {item.entityId ? ` (${item.entityId.slice(0, 8)})` : ''}
          </SheetDescription>
        </SheetHeader>

        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 pb-6">
          <div className="grid grid-cols-1 gap-3 rounded-xl bg-surface p-3.5 sm:grid-cols-2">
            <div>
              <span className="type-meta text-muted-foreground">Aktor</span>
              <p className="type-body-sm font-medium text-foreground">
                {item.actorName ?? 'Sistem'}
              </p>
              <p className="type-meta text-muted-foreground">{item.actorEmail ?? '-'}</p>
            </div>
            <div>
              <span className="type-meta text-muted-foreground">Peran &amp; Request ID</span>
              <div className="mt-1 flex flex-wrap items-center gap-1.5">
                <Badge variant="outline">{item.actorRole ?? 'system'}</Badge>
                {item.requestId ? (
                  <span className="type-code text-muted-foreground" translate="no">
                    {item.requestId.slice(0, 12)}
                  </span>
                ) : null}
              </div>
            </div>
            {item.reason ? (
              <div className="sm:col-span-2">
                <span className="type-meta text-muted-foreground">Alasan</span>
                <p className="type-body-sm mt-0.5 text-foreground">{item.reason}</p>
              </div>
            ) : null}
          </div>

          {item.beforeState ? (
            <Pre
              title="State Sebelumnya"
              language="json"
              size="sm"
              wrap
              wrapToggle
              contentClassName="max-h-56"
            >
              {JSON.stringify(item.beforeState, null, 2)}
            </Pre>
          ) : null}

          {item.afterState ? (
            <Pre
              title="State Sesudahnya"
              language="json"
              size="sm"
              wrap
              wrapToggle
              contentClassName="max-h-56"
            >
              {JSON.stringify(item.afterState, null, 2)}
            </Pre>
          ) : null}
        </div>
      </SheetContent>
    </Sheet>
  )
}
