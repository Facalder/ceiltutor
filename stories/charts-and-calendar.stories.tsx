import * as React from 'react'
import type { Story } from '@ladle/react'
import type { DateRange } from 'react-day-picker'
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
import { DatePicker, DateRangePicker, DateTimePicker } from '@/components/ui/date-picker'
import { formatDateLabel } from '@/components/ui/date-picker/date-picker-helpers'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import { formatDateTimeId } from '@/lib/format-id'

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
  const [selectedDate, setSelectedDate] = React.useState<Date | undefined>(new Date(2026, 11, 18))

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-start gap-6">
        <Calendar
          mode="single"
          selected={selectedDate}
          onSelect={setSelectedDate}
          showTodayButton
          onSelectToday={() => setSelectedDate(new Date())}
        />
        <Calendar
          mode="single"
          captionLayout="dropdown"
          selected={selectedDate}
          onSelect={setSelectedDate}
        />
      </div>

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

export const CalendarRangeAndBounds: Story = () => {
  const [range, setRange] = React.useState<DateRange | undefined>({
    from: new Date(2026, 11, 15),
    to: new Date(2026, 11, 21)
  })
  const [boundedDate, setBoundedDate] = React.useState<Date | undefined>(new Date(2026, 11, 18))

  return (
    <div className="flex flex-wrap items-start gap-6">
      <Calendar mode="range" selected={range} onSelect={setRange} />
      <Calendar
        mode="single"
        selected={boundedDate}
        defaultMonth={new Date(2026, 11, 1)}
        disabled={{ before: new Date(2026, 11, 10) }}
        onSelect={setBoundedDate}
      />
    </div>
  )
}

export const DatePickers: Story = () => {
  const [singleDate, setSingleDate] = React.useState<Date | null>(new Date(2026, 11, 18))
  const [rangeValue, setRangeValue] = React.useState<DateRange | undefined>({
    from: new Date(2026, 11, 15),
    to: new Date(2026, 11, 21)
  })
  const [scheduleStart, setScheduleStart] = React.useState<Date | null>(
    new Date(2026, 11, 18, 9, 0)
  )

  return (
    <Card className="max-w-lg">
      <CardHeader>
        <CardTitle>Pemilih Tanggal dan Waktu</CardTitle>
        <CardDescription>
          Popover di layar lebar dan drawer responsif di layar sempit di bawah 640px.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="story-date-picker">Tanggal Sesi</FieldLabel>
            <DatePicker id="story-date-picker" value={singleDate} onChange={setSingleDate} />
            <FieldDescription>
              Terpilih: {singleDate ? formatDateLabel(singleDate) : 'Belum dipilih'}
            </FieldDescription>
          </Field>

          <Field>
            <FieldLabel htmlFor="story-date-range">Rentang Eksperimen</FieldLabel>
            <DateRangePicker id="story-date-range" value={rangeValue} onChange={setRangeValue} />
            <FieldDescription>
              {rangeValue?.from ? formatDateLabel(rangeValue.from) : 'Belum diatur'} –{' '}
              {rangeValue?.to ? formatDateLabel(rangeValue.to) : '...'}
            </FieldDescription>
          </Field>

          <Field>
            <FieldLabel htmlFor="story-date-time">Jadwal Mulai Praktikum</FieldLabel>
            <DateTimePicker
              id="story-date-time"
              value={scheduleStart}
              defaultTime="08:00"
              onChange={setScheduleStart}
            />
            <FieldDescription>
              Terjadwal: {scheduleStart ? formatDateTimeId(scheduleStart) : 'Belum dijadwalkan'}
            </FieldDescription>
          </Field>
        </FieldGroup>
      </CardContent>
    </Card>
  )
}
