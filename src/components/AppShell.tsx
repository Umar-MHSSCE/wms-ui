import { useState } from 'react'
import {
  Avatar,
  Box,
  Button,
  Container,
  Divider,
  IconButton,
  Menu,
  MenuItem,
  SvgIcon,
  Typography,
} from '@mui/material'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { canManageUsers, canViewDashboard, ROLE_LABELS } from '../auth/permissions'
import { cellColors, glass } from '../theme'
import GlassPanel from './GlassPanel'

// Compact dropdown surface shared by the account menu and the navigation menu.
const menuPaper = {
  sx: {
    ...glass.light,
    background: 'rgba(255,255,255,0.97)',
    mt: 1,
    minWidth: 168,
    borderRadius: '14px',
  },
}

const menuItemSx = { py: 0.875, px: 2, minHeight: 0, fontSize: 14, fontWeight: 600 }

/** Header + page frame for every signed-in screen. Nav shows only what the role can open. */
export default function AppShell() {
  const { user, signOut } = useAuth()
  const { pathname } = useLocation()
  const [accountAnchor, setAccountAnchor] = useState<HTMLElement | null>(null)
  const [navAnchor, setNavAnchor] = useState<HTMLElement | null>(null)
  if (!user) return null

  const accountOpen = accountAnchor !== null
  const navOpen = navAnchor !== null
  const closeAccount = () => setAccountAnchor(null)
  const closeNav = () => setNavAnchor(null)

  const links = [
    { to: '/warehouse', label: 'Warehouse map', show: true },
    { to: '/shuttle', label: 'Shuttle', show: true },
    { to: '/dashboard', label: 'Dashboard', show: canViewDashboard(user.role) },
    { to: '/users', label: 'Users', show: canManageUsers(user.role) },
  ].filter((link) => link.show)

  return (
    <>
      <Box
        component="a"
        href="#main"
        sx={{
          position: 'absolute',
          left: 8,
          top: -64,
          zIndex: 20,
          px: 2,
          py: 1,
          borderRadius: 2,
          bgcolor: 'secondary.main',
          color: '#FFFFFF',
          textDecoration: 'none',
          '&:focus': { top: 8 },
        }}
      >
        Skip to content
      </Box>

      <Box component="header" sx={{ position: 'sticky', top: 0, zIndex: 10 }}>
        <GlassPanel
          sx={{
            // Flush with the top and both sides: only the bottom corners are round.
            borderRadius: '0 0 20px 20px',
            px: { xs: 2, sm: 3 },
            py: { xs: 1.75, sm: 1.75 },
            minHeight: { xs: 68, sm: 72 },
            display: 'flex',
            alignItems: 'center',
            columnGap: { xs: 1.25, sm: 3 },
          }}
        >
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, mr: 'auto', minWidth: 0 }}>
            {/* A1, the transfer point, as the brand mark. */}
            <Box
              aria-hidden
              sx={{ width: 18, height: 18, borderRadius: '5px', bgcolor: cellColors.transfer.border }}
            />
            <Typography sx={{ fontWeight: 800, letterSpacing: '-0.02em', fontSize: { xs: 18, sm: 20 } }}>Warehouse</Typography>
          </Box>

          {/* Desktop / tablet: links inline. */}
          <Box
            component="nav"
            aria-label="Main"
            sx={{ display: { xs: 'none', md: 'flex' }, gap: 0.5 }}
          >
            {links.map(({ to, label }) => (
              <Button
                key={to}
                component={NavLink}
                to={to}
                size="small"
                sx={{
                  whiteSpace: 'nowrap',
                  '&.active': {
                    bgcolor: 'secondary.main',
                    color: '#FFFFFF',
                    '&:hover': { bgcolor: 'secondary.main' },
                  },
                }}
              >
                {label}
              </Button>
            ))}
          </Box>

          {/* Account: avatar (+ name on wider screens). */}
          <Button
            variant="outlined"
            size="small"
            onClick={(event) => setAccountAnchor(event.currentTarget)}
            aria-label="Account menu"
            aria-haspopup="menu"
            aria-expanded={accountOpen}
            aria-controls={accountOpen ? 'account-menu' : undefined}
            sx={{
              pl: 0.5,
              pr: { xs: 0.5, sm: 1.25 },
              gap: 1,
              minHeight: 44,
              minWidth: 0,
            }}
          >
            <Avatar
              aria-hidden
              sx={{ width: 26, height: 26, bgcolor: 'secondary.main', fontSize: 13, fontWeight: 800 }}
            >
              {user.username.charAt(0).toUpperCase()}
            </Avatar>
            <Box component="span" sx={{ display: { xs: 'none', sm: 'inline' } }}>
              {user.username}
            </Box>
            <SvgIcon
              aria-hidden
              viewBox="0 0 24 24"
              sx={{ fontSize: 18, ml: -0.25, display: { xs: 'none', sm: 'inline-block' } }}
            >
              <path d="M7 10l5 5 5-5z" />
            </SvgIcon>
          </Button>

          {/* Phone: three-line button opens the links as a dropdown. */}
          <IconButton
            aria-label="Open navigation menu"
            aria-haspopup="menu"
            aria-expanded={navOpen}
            aria-controls={navOpen ? 'nav-menu' : undefined}
            onClick={(event) => setNavAnchor(event.currentTarget)}
            sx={{
              display: { xs: 'inline-flex', md: 'none' },
              width: 44,
              height: 44,
              color: 'secondary.main',
              border: '1px solid rgba(255,255,255,0.95)',
              bgcolor: 'rgba(255,255,255,0.72)',
              boxShadow: '0 4px 14px rgba(2,26,59,0.08)',
              '&:hover': { bgcolor: 'rgba(255,255,255,0.96)' },
            }}
          >
            <SvgIcon aria-hidden viewBox="0 0 24 24" sx={{ fontSize: 22 }}>
              <path d="M4 7h16M4 12h16M4 17h16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </SvgIcon>
          </IconButton>

          <Menu
            id="nav-menu"
            anchorEl={navAnchor}
            open={navOpen}
            onClose={closeNav}
            anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
            transformOrigin={{ vertical: 'top', horizontal: 'right' }}
            slotProps={{ paper: menuPaper }}
          >
            {links.map(({ to, label }) => (
              <MenuItem
                key={to}
                component={NavLink}
                to={to}
                onClick={closeNav}
                selected={pathname === to}
                sx={menuItemSx}
              >
                {label}
              </MenuItem>
            ))}
          </Menu>

          <Menu
            id="account-menu"
            anchorEl={accountAnchor}
            open={accountOpen}
            onClose={closeAccount}
            anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
            transformOrigin={{ vertical: 'top', horizontal: 'right' }}
            slotProps={{ paper: menuPaper }}
          >
            <Box sx={{ px: 2, py: 1 }}>
              <Typography sx={{ fontWeight: 700, fontSize: 14, lineHeight: 1.3 }}>
                {user.username}
              </Typography>
              <Typography sx={{ fontSize: 12 }} color="text.secondary">
                {ROLE_LABELS[user.role]}
              </Typography>
            </Box>
            <Divider />
            <MenuItem
              onClick={() => {
                closeAccount()
                signOut()
              }}
              sx={menuItemSx}
            >
              Sign out
            </MenuItem>
          </Menu>
        </GlassPanel>
      </Box>

      <Container
        component="main"
        id="main"
        tabIndex={-1}
        maxWidth="lg"
        sx={{ px: { xs: 2, sm: 3 }, pt: { xs: 3, sm: 2.5 }, pb: { xs: 4, sm: 3 }, outline: 'none' }}
      >
        <Outlet />
      </Container>
    </>
  )
}