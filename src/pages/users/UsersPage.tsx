import { useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Skeleton,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material'
import { ApiError } from '../../api/client'
import { api } from '../../api/endpoints'
import type { ManagedUser } from '../../api/types'
import { useAuth } from '../../auth/AuthContext'
import { ROLE_LABELS } from '../../auth/permissions'
import GlassPanel from '../../components/GlassPanel'
import { useNotify } from '../../components/NotifyProvider'
import { usePolling } from '../../hooks/usePolling'
import UserDialog from './UserDialog'

const USERS_POLL_MS = 10000

// Role / status / actions are separate columns from 600px up; on phones they stack under the name.
const desktopOnly = { display: { xs: 'none', sm: 'table-cell' } } as const

export default function UsersPage() {
  const { user: me } = useAuth()
  const notify = useNotify()
  const { data, error, loading, refresh } = usePolling(() => api.users.list(), USERS_POLL_MS)

  // `session` changes on every open so the dialog always starts with a clean form.
  const [dialog, setDialog] = useState<{ session: number; user: ManagedUser | null } | null>(null)
  const [removing, setRemoving] = useState<ManagedUser | null>(null)
  const [removeBusy, setRemoveBusy] = useState(false)

  function handleSaved(message: string) {
    setDialog(null)
    notify(message, 'success')
    void refresh()
  }

  async function confirmRemove() {
    if (!removing) return
    setRemoveBusy(true)
    try {
      await api.users.remove(removing.id)
      notify(`Access removed for ${removing.username}.`, 'success')
    } catch (caught) {
      notify(caught instanceof ApiError ? caught.message : 'Could not remove the user.', 'error')
    } finally {
      setRemoveBusy(false)
      setRemoving(null)
      void refresh()
    }
  }

  return (
    <>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', gap: 2, mb: 3 }}>
        <Box>
          <Typography variant="h4" component="h1">
            User management
          </Typography>
          <Typography color="text.secondary" sx={{ mt: 0.5 }}>
            Create users, reset passwords, change roles and remove access.
          </Typography>
        </Box>
        <Button
          variant="contained"
          onClick={() => setDialog({ session: Date.now(), user: null })}
          size="small"
          sx={{ alignSelf: { xs: 'flex-start', sm: 'center' } }}
        >
          Add user
        </Button>
      </Box>

      {error && (
        <Alert
          severity={data ? 'warning' : 'error'}
          sx={{ mb: 2 }}
          action={
            data ? undefined : (
              <Button size="small" variant="outlined" onClick={() => void refresh()}>
                Try again
              </Button>
            )
          }
        >
          {data ? `${error.message} Showing the last known list.` : error.message}
        </Alert>
      )}

      <GlassPanel sx={{ p: { xs: 1, sm: 2 } }}>
        {!data ? (
          loading && <Skeleton variant="rounded" height={180} aria-label="Loading users" />
        ) : (
          <TableContainer>
            <Table size="small" aria-label="Users" sx={{ '& .MuiTableCell-root': { px: { xs: 1, sm: 2 }, py: { xs: 0.75, sm: 1 } } }}>
              <TableHead sx={{ display: { xs: 'none', sm: 'table-header-group' } }}>
                <TableRow>
                  <TableCell>Username</TableCell>
                  <TableCell sx={desktopOnly}>Role</TableCell>
                  <TableCell sx={desktopOnly}>Status</TableCell>
                  <TableCell align="right" sx={desktopOnly}>
                    Actions
                  </TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {data.map((row) => {
                  const isSelf = row.id === me?.id
                  const isAdmin = row.role === 'admin'
                  const statusChip = (
                    <Chip
                      size="small"
                      label={row.is_active ? 'Active' : 'Removed'}
                      color={row.is_active ? 'success' : 'default'}
                      variant="outlined"
                    />
                  )
                  const actions = row.is_active ? (
                    <Box
                      sx={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: { xs: 0, sm: 0.5 },
                        ml: { xs: -1, sm: 0 },
                        justifyContent: { xs: 'flex-start', sm: 'flex-end' },
                      }}
                    >
                      <Button size="small" sx={{ minWidth: 0, py: { xs: 0.25, sm: undefined } }} onClick={() => setDialog({ session: Date.now(), user: row })}>
                        {isAdmin ? 'Reset password' : 'Edit'}
                      </Button>
                      {!isAdmin && !isSelf && (
                        <Button size="small" color="error" sx={{ minWidth: 0, py: { xs: 0.25, sm: undefined } }} onClick={() => setRemoving(row)}>
                          Remove
                        </Button>
                      )}
                    </Box>
                  ) : null
                  return (
                    <TableRow key={row.id} data-testid={`user-row-${row.username}`}>
                      <TableCell sx={{ fontWeight: 700, overflowWrap: 'anywhere' }}>
                        {row.username}
                        {isSelf && (
                          <Typography component="span" color="text.secondary" sx={{ ml: 1 }}>
                            (you)
                          </Typography>
                        )}
                        {/* Phones: line 1 = name + status, line 2 = role + actions (instead of 4 tall lines). */}
                        <Box sx={{ display: { xs: 'flex', sm: 'none' }, flexDirection: 'column', gap: 0.25, mt: 0.25 }}>
                          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
                            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 400 }}>
                              {ROLE_LABELS[row.role]}
                            </Typography>
                            {statusChip}
                          </Box>
                          {actions}
                        </Box>
                      </TableCell>
                      <TableCell sx={desktopOnly}>{ROLE_LABELS[row.role]}</TableCell>
                      <TableCell sx={desktopOnly}>{statusChip}</TableCell>
                      <TableCell align="right" sx={desktopOnly}>
                        {actions}
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </GlassPanel>

      {dialog && (
        <UserDialog
          key={dialog.session}
          user={dialog.user}
          onClose={() => setDialog(null)}
          onSaved={handleSaved}
        />
      )}

      <Dialog
        open={removing !== null}
        onClose={() => {
          if (!removeBusy) setRemoving(null)
        }}
        aria-labelledby="remove-user-title"
      >
        <DialogTitle id="remove-user-title">Remove access?</DialogTitle>
        <DialogContent>
          <DialogContentText>
            {removing?.username} will no longer be able to sign in. Pallets they loaded stay in the
            warehouse.
          </DialogContentText>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setRemoving(null)} disabled={removeBusy}>
            Cancel
          </Button>
          <Button variant="contained" color="error" onClick={() => void confirmRemove()} disabled={removeBusy}>
            {removeBusy ? 'Removing…' : 'Remove access'}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  )
}