import { createBrowserRouter, Navigate, type RouteObject } from 'react-router'
import { PublicOnly, RequireSession } from './auth/guards'
import { LoginPage } from './pages/LoginPage'
import { ParentPage } from './pages/ParentPage'
import { SignUpPage } from './pages/SignUpPage'
import Showcase from './Showcase'

export const routes: RouteObject[] = [
  { path: '/login', element: <PublicOnly><LoginPage /></PublicOnly> },
  // No PublicOnly here: signing up starts a session before the family exists, and the page opens /parent itself once both are done.
  { path: '/signup', element: <SignUpPage /> },
  { path: '/parent', element: <RequireSession><ParentPage /></RequireSession> },
  { path: '/showcase', element: <Showcase /> },
  { path: '*', element: <Navigate to="/parent" replace /> },
]

export const router = createBrowserRouter(routes)
