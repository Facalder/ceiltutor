import * as React from 'react'
import type { Story } from '@ladle/react'
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import { Calendar } from '@/components/ui/calendar'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious
} from '@/components/ui/carousel'
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig
} from '@/components/ui/chart'

export default {
  title: 'UI / Grafik Kalender dan Carousel'
}

const sampleSeries = [
  { session: 'Pertemuan 1', goTurns: 6, javaTurns: 5 },
  { session: 'Pertemuan 2', goTurns: 8, javaTurns: 7 },
  { session: 'Pertemuan 3', goTurns: 5, javaTurns: 6 }
]

const chartConfig = {
  goTurns: {
    label: 'Go (Sampel)',
    color: 'var(--chart-1)'
  },
  javaTurns: {
    label: 'Java (Sampel)',
    color: 'var(--chart-3)'
  }
} satisfies ChartConfig

export const AnalyticalChart: Story = () => (
  <Card className="max-w-2xl">
    <CardHeader>
      <CardTitle>Berapa distribusi turn per pertemuan pada data sampel preview?</CardTitle>
      <CardDescription>
        [DATA CONTOH PREVIEW] Ilustrasi penggunaan palet Tailwind Blue pada ChartContainer.
      </CardDescription>
    </CardHeader>
    <CardContent>
      <ChartContainer config={chartConfig} className="min-h-64 w-full">
        <BarChart data={sampleSeries}>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="session" tickLine={false} axisLine={false} />
          <YAxis tickLine={false} axisLine={false} />
          <ChartTooltip content={<ChartTooltipContent />} />
          <Bar dataKey="goTurns" fill="var(--color-goTurns)" radius={4} />
          <Bar dataKey="javaTurns" fill="var(--color-javaTurns)" radius={4} />
        </BarChart>
      </ChartContainer>
    </CardContent>
  </Card>
)

export const CalendarAndCarousel: Story = () => {
  const [selectedDate, setSelectedDate] = React.useState<Date | undefined>(new Date(2026, 11, 17))

  return (
    <div className="flex flex-col gap-8">
      <Calendar
        mode="single"
        selected={selectedDate}
        onSelect={setSelectedDate}
        className="w-fit rounded-xl border"
      />

      <div className="mx-12 max-w-md">
        <Carousel>
          <CarouselContent>
            {[
              'Pertemuan 1: Pointer Go',
              'Pertemuan 2: Koleksi Java',
              'Pertemuan 3: Konkurensi'
            ].map((title) => (
              <CarouselItem key={title}>
                <Card>
                  <CardHeader>
                    <CardTitle>{title}</CardTitle>
                    <CardDescription>Contoh item slide carousel.</CardDescription>
                  </CardHeader>
                </Card>
              </CarouselItem>
            ))}
          </CarouselContent>
          <CarouselPrevious />
          <CarouselNext />
        </Carousel>
      </div>
    </div>
  )
}
