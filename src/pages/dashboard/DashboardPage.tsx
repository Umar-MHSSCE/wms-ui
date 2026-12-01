import { useMemo, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  InputAdornment,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { api } from '../../api/endpoints'
import type { OccupancyPoint, Pallet } from '../../api/types'
import GlassPanel from '../../components/GlassPanel'
import { usePolling } from '../../hooks/usePolling'
import { brand, cellColors } from '../../theme'

// The dashboard is for inspection, not live control, so a slower poll is enough.
const DASHBOARD_POLL_MS = 10000

function shortDate(iso: string): string {
  // Parse as a local date so "2026-12-01" never shifts to the previous day.
  return new Date(`${iso}T00:00:00`).toLocaleDateString(undefined, {
    day: '2-digit',
    month: 'short',
  })
}

function StatTile({ label, value, hint }: { label: string; value: number; hint?: string }) {
  return (
    <GlassPanel
      sx={{ p: { xs: 2, sm: 2.5 }, minWidth: 0 }}
      data-testid={`stat-${label.toLowerCase().replace(/\s+/g, '-')}`}
    >
      <Typography color="text.secondary" sx={{ fontSize: { xs: 12, sm: 14 } }}>
        {label}
      </Typography>
      <Typography
        sx={{
          fontWeight: 800,
          fontSize: { xs: 22, sm: 40 },
          lineHeight: 1.15,
          letterSpacing: '-0.03em',
          overflowWrap: 'anywhere',
        }}
      >
        {value.toLocaleString()}
      </Typography>
      {hint && (
        <Typography
          color="text.secondary"
          sx={{ display: 'block', fontSize: { xs: 11, sm: 12 }, lineHeight: 1.3 }}
        >
          {hint}
        </Typography>
      )}
    </GlassPanel>
  )
}

function OccupancyChart({ history }: { history: OccupancyPoint[] }) {
  const rows = history.map((point) => ({ ...point, label: shortDate(point.date) }))
  const summary = rows
    .map((row) => `${row.label}: ${row.occupied} occupied, ${row.free} free`)
    .join('; ')

  return (
    <>
      {/* On phones the chart keeps a readable width and scrolls sideways inside its own box. */}
      <Box sx={{ overflowX: 'auto', pb: 0.5 }}>
        <Box
          role="img"
          aria-label={`Occupancy over the last seven days. ${summary}`}
          sx={{ height: { xs: 240, sm: 320 }, minWidth: 520, width: '100%' }}
          data-testid="occupancy-chart"
        >
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={rows}
            margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
            barCategoryGap="35%"
          >
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="label" interval={0} tick={{ fontSize: 12 }} />
            <YAxis allowDecimals={false} domain={[0, 24]} ticks={[0, 6, 12, 18, 24]} tick={{ fontSize: 12 }} />
            <Tooltip itemStyle={{ color: brand.navy, fontWeight: 600 }} labelStyle={{ color: brand.navy, fontWeight: 700 }} />
            <Legend formatter={(value: string) => <span style={{ color: brand.navy }}>{value}</span>} />
            <Bar
              dataKey="occupied"
              name="Occupied"
              stackId="capacity"
              fill={cellColors.occupied.bg}
              stroke={cellColors.occupied.border}
              strokeWidth={2}
              maxBarSize={44}
              isAnimationActive={false}
            />
            <Bar
              dataKey="free"
              name="Free"
              stackId="capacity"
              fill={cellColors.free.bg}
              stroke={cellColors.free.border}
              strokeWidth={2}
              maxBarSize={44}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
        </Box>
      </Box>

      {/* The same numbers as text, for screen readers and for exact values. */}
      <TableContainer sx={{ mt: 2, overflowX: 'auto' }}>
        <Table size="small" aria-label="Daily occupancy values" sx={{ minWidth: 560, '& .MuiTableCell-root': { px: { xs: 1, sm: 2 }, fontSize: { xs: 12, sm: 14 }, whiteSpace: 'nowrap' } }}>
          <TableHead>
            <TableRow>
              <TableCell>Day</TableCell>
              {rows.map((row) => (
                <TableCell key={row.date} align="right">
                  {row.label}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            <TableRow>
              <TableCell component="th" scope="row">
                Occupied
              </TableCell>
              {rows.map((row) => (
                <TableCell key={row.date} align="right">
                  {row.occupied}
                </TableCell>
              ))}
            </TableRow>
            <TableRow>
              <TableCell component="th" scope="row">
                Free
              </TableCell>
              {rows.map((row) => (
                <TableCell key={row.date} align="right">
                  {row.free}
                </TableCell>
              ))}
            </TableRow>
          </TableBody>
        </Table>
      </TableContainer>
    </>
  )
}

function matches(pallet: Pallet, query: string): boolean {
  const haystack = [
    pallet.location,
    pallet.pallet_number,
    pallet.barcode,
    pallet.product_name,
    pallet.loaded_by ?? '',
  ]
    .join(' ')
    .toLowerCase()
  return haystack.includes(query.toLowerCase())
}

export default function DashboardPage() {
  const { data, error, loading, lastUpdated, refresh } = usePolling(
    api.dashboard,
    DASHBOARD_POLL_MS,
  )
  const [query, setQuery] = useState('')

  const pallets = useMemo(() => {
    const all = data?.pallets ?? []
    const trimmed = query.trim()
    return trimmed ? all.filter((pallet) => matches(pallet, trimmed)) : all
  }, [data, query])

  return (
    <>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 2, mb: 3 }}>
        <Box>
          <Typography variant="h4" component="h1">
            Auditor dashboard
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 0.5 }}>
            Current stock and the last seven days of occupancy.
          </Typography>
        </Box>
        {lastUpdated && (
          <Typography variant="body2" color="text.secondary" sx={{ alignSelf: 'flex-end' }}>
            Updated {lastUpdated.toLocaleTimeString()}
          </Typography>
        )}
      </Box>

      {error && data && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          {error.message} Showing the last known figures.
        </Alert>
      )}
      {error && !data && !loading && (
        <Alert
          severity="error"
          sx={{ mb: 2 }}
          action={
            <Button size="small" variant="outlined" onClick={() => void refresh()}>
              Try again
            </Button>
          }
        >
          {error.message}
        </Alert>
      )}

      {!data ? (
        loading && <Skeleton variant="rounded" height={320} aria-label="Loading dashboard" />
      ) : (
        <Box sx={{ display: 'grid', gap: 3, gridTemplateColumns: 'minmax(0, 1fr)' }}>
          <Box
            sx={{
              display: 'grid',
              gap: 2,
              gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', md: 'repeat(4, minmax(0, 1fr))' },
            }}
          >
            <StatTile
              label="Occupied"
              value={data.current.occupied}
              hint={`of ${data.current.total_storage} storage locations`}
            />
            <StatTile label="Free" value={data.current.free} hint="available now" />
            <StatTile label="Pallets" value={data.pallets.length} hint="in the warehouse" />
            <StatTile label="Total units" value={data.total_units} hint="across all pallets" />
          </Box>

          <GlassPanel sx={{ p: { xs: 1.5, sm: 3 } }}>
            <Typography variant="h6" component="h2">
              Occupancy, last 7 days
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              Each bar is the occupied count at the end of that day (occupied + free = 24). Today
              shows the live count so far.
            </Typography>
            {data.history.length > 0 ? (
              <OccupancyChart history={data.history} />
            ) : (
              <Typography color="text.secondary">No history recorded yet.</Typography>
            )}
          </GlassPanel>

          <GlassPanel sx={{ p: { xs: 1.5, sm: 3 } }}>
            <Box
              sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 2, mb: 2 }}
            >
              <Typography variant="h6" component="h2">
                Pallets in the warehouse
              </Typography>
              <TextField
                size="small"
                label="Search pallets"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                slotProps={{
                  input: { startAdornment: <InputAdornment position="start">🔍</InputAdornment> },
                }}
              />
            </Box>

            {pallets.length === 0 ? (
              <Typography color="text.secondary">
                {data.pallets.length === 0
                  ? 'The warehouse is empty.'
                  : 'No pallets match your search.'}
              </Typography>
            ) : (
              <TableContainer sx={{ overflowX: 'auto' }}>
                <Table size="small" aria-label="Pallets in the warehouse" sx={{ minWidth: 560, '& .MuiTableCell-root': { px: { xs: 1, sm: 2 }, fontSize: { xs: 12, sm: 14 }, whiteSpace: 'nowrap' } }}>
                  <TableHead>
                    <TableRow>
                      <TableCell>Location</TableCell>
                      <TableCell>Pallet</TableCell>
                      <TableCell>Barcode</TableCell>
                      <TableCell>Product</TableCell>
                      <TableCell align="right">Qty</TableCell>
                      <TableCell>Loaded</TableCell>
                      <TableCell>By</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {pallets.map((pallet) => (
                      <TableRow key={pallet.pallet_number}>
                        <TableCell sx={{ fontWeight: 700 }}>{pallet.location}</TableCell>
                        <TableCell>{pallet.pallet_number}</TableCell>
                        <TableCell>{pallet.barcode}</TableCell>
                        <TableCell>{pallet.product_name}</TableCell>
                        <TableCell align="right">{pallet.quantity.toLocaleString()}</TableCell>
                        <TableCell>
                          {new Date(pallet.loaded_at).toLocaleString()}
                        </TableCell>
                        <TableCell>{pallet.loaded_by ?? '—'}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </TableContainer>
            )}
          </GlassPanel>
        </Box>
      )}
    </>
  )
}