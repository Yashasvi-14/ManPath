/* oxlint-disable react/only-export-components -- route table, not a hot-reload boundary */
import { lazy } from 'react'
import { Navigate, type RouteObject } from 'react-router-dom'
import { AppShell } from '@/components/layout/AppShell'
import { AuthLayout } from '@/components/layout/AuthLayout'
import { RouteError } from '@/components/feedback/RouteError'
import { ProtectedRoute, PublicOnlyRoute } from '@/features/auth/RouteGuards'

// Each screen is its own chunk, so charts and forms download only when visited.
const LoginPage = lazy(() => import('@/features/auth/LoginPage'))
const RegisterPage = lazy(() => import('@/features/auth/RegisterPage'))
const VerifyEmailPage = lazy(() => import('@/features/auth/VerifyEmailPage'))
const DashboardPage = lazy(() => import('@/features/dashboard/DashboardPage'))
const AssessmentPage = lazy(() => import('@/features/assessment/AssessmentPage'))
const AssessmentResultPage = lazy(() => import('@/features/assessment/AssessmentResultPage'))
const HistoryPage = lazy(() => import('@/features/history/HistoryPage'))
const AssessmentDetailPage = lazy(() => import('@/features/history/AssessmentDetailPage'))
const AnalyticsPage = lazy(() => import('@/features/analytics/AnalyticsPage'))
const AssistantPage = lazy(() => import('@/features/assistant/AssistantPage'))
const WhatIfPage = lazy(() => import('@/features/whatif/WhatIfPage'))
const NotFoundPage = lazy(() => import('@/features/NotFoundPage'))

export const routes: RouteObject[] = [
  {
    errorElement: <RouteError />,
    children: [
      // Signed-out only.
      {
        element: <PublicOnlyRoute />,
        children: [
          {
            element: <AuthLayout />,
            children: [
              { path: 'login', element: <LoginPage /> },
              { path: 'register', element: <RegisterPage /> },
            ],
          },
        ],
      },

      // The emailed verification link (`/verify-email?token=…`) must work whether or not
      // the visitor is signed in.
      {
        element: <AuthLayout />,
        children: [{ path: 'verify-email', element: <VerifyEmailPage /> }],
      },

      // Signed-in only.
      {
        element: <ProtectedRoute />,
        children: [
          {
            element: <AppShell />,
            children: [
              { index: true, element: <Navigate to="/dashboard" replace /> },
              { path: 'dashboard', element: <DashboardPage /> },
              { path: 'assessment', element: <AssessmentPage /> },
              { path: 'assessment/result', element: <AssessmentResultPage /> },
              { path: 'history', element: <HistoryPage /> },
              { path: 'history/:assessmentId', element: <AssessmentDetailPage /> },
              { path: 'analytics', element: <AnalyticsPage /> },
              // One route with an optional id: the page stays mounted when a first message creates the conversation.
              { path: 'assistant/:conversationId?', element: <AssistantPage /> },
              { path: 'what-if', element: <WhatIfPage /> },
            ],
          },
        ],
      },

      { path: '*', element: <NotFoundPage /> },
    ],
  },
]
