'use client'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Pre } from '@/components/ui/pre'
import type { PolicySimulationResultDto } from '../../types'

export function PolicySimulationResultCard({
  result
}: {
  result: PolicySimulationResultDto | null
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Hasil Keputusan Engine</CardTitle>
        <CardDescription>
          Output ceiling terkunci, guard aktif, serta fragmen direktif yang dikirim ke Stage 2.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {result ? (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="info" className="font-mono" translate="no">
                Computed: {result.computedCeiling ?? 'null'}
              </Badge>
              <Badge variant="success" className="font-mono" translate="no">
                Locked: {result.lockedCeiling ?? 'null'}
              </Badge>
              <Badge variant="outline">{result.mode}</Badge>
            </div>

            {result.appliedGuards.length > 0 ? (
              <div className="flex flex-col gap-2">
                <span className="type-label text-foreground">Guard yang Aktif:</span>
                {result.appliedGuards.map((guard, idx) => (
                  <div key={`${guard.guardName}-${idx}`} className="rounded-xl bg-surface p-3">
                    <span className="type-code font-semibold text-foreground">
                      {guard.guardName}
                    </span>{' '}
                    <span className="type-code text-muted-foreground">
                      ({guard.beforeCeiling} -&gt; {guard.afterCeiling})
                    </span>
                    <p className="type-meta mt-1 text-muted-foreground">{guard.reason}</p>
                  </div>
                ))}
              </div>
            ) : (
              <Alert variant="default">
                <AlertTitle>Tidak ada guard memotong transisi</AlertTitle>
                <AlertDescription>Ceiling hasil sesuai dengan prasyarat bukti.</AlertDescription>
              </Alert>
            )}

            <Pre
              title={`Directive (${result.directive.title})`}
              wrap
              wrapToggle
              size="sm"
              contentClassName="max-h-64"
            >
              {result.directive.systemPromptFragment}
            </Pre>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">
            Atur parameter di panel kiri lalu klik Jalankan Simulasi Policy untuk melihat hasil.
          </p>
        )}
      </CardContent>
    </Card>
  )
}
