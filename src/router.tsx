import { createBrowserRouter, Navigate } from 'react-router'
import { PublicOnly, RequireSession } from './auth/guards'
import { LoginPage } from './pages/LoginPage'
import { ParentPage } from './pages/ParentPage'
import { SignUpPage } from './pages/SignUpPage'
import Showcase from './Showcase'

export const router = createBrowserRouter([
  { path: '/login', element: <PublicOnly><LoginPage /></PublicOnly> },
  { path: '/signup', element: <PublicOnly><SignUpPage /></PublicOnly> },
  { path: '/parent', element: <RequireSession><ParentPage /></RequireSession> },
  { path: '/showcase', element: <Showcase /> },
  { path: '*', element: <Navigate to="/parent" replace /> },
])
