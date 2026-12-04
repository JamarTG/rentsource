import { SavedPage } from '@/pages/saved/SavedPage';
import type { ReactNode } from 'react';
import { createBrowserRouter, Navigate } from 'react-router';
import { GuestOnly, RequireAdmin, RequireAuth } from '@/features/auth/guards';
import { AccountPage } from '@/pages/AccountPage';
import { AdminListingsPage } from '@/pages/admin/AdminListingsPage';
import { AdminOverviewPage } from '@/pages/admin/AdminOverviewPage';
import { AdminPackagesPage } from '@/pages/admin/AdminPackagesPage';
import { AdminReportsPage } from '@/pages/admin/AdminReportsPage';
import { AdminUserPage } from '@/pages/admin/AdminUserPage';
import { AdminUsersPage } from '@/pages/admin/AdminUsersPage';
import { AdminVerificationsPage } from '@/pages/admin/AdminVerificationsPage';
import { CheckoutPage } from '@/pages/checkout/CheckoutPage';
import { OrderStatusPage } from '@/pages/checkout/OrderStatusPage';
import { TestPaymentPage } from '@/pages/checkout/TestPaymentPage';
import { HomePage } from '@/pages/HomePage';
import { WelcomePage } from '@/pages/WelcomePage';
import { PrivacyPage } from '@/pages/legal/PrivacyPage';
import { TermsPage } from '@/pages/legal/TermsPage';
import { ListingPage } from '@/pages/ListingPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage';
import { LoginPage } from '@/pages/auth/LoginPage';
import { RegisterPage } from '@/pages/auth/RegisterPage';
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage';
import { VerifyEmailPage } from '@/pages/auth/VerifyEmailPage';
import { KeepListingsUpPage } from '@/pages/auth/KeepListingsUpPage';
import { RequestsPage } from '@/pages/enquiries/RequestsPage';
import { MessagesPage } from '@/pages/messages/MessagesPage';
import { NewWantedPage } from '@/pages/wanted/NewWantedPage';
import { WantedDetailPage } from '@/pages/wanted/WantedDetailPage';
import { WantedPage } from '@/pages/wanted/WantedPage';
import { EditListingPage } from '@/pages/my-listings/EditListingPage';
import { MyListingsPage } from '@/pages/my-listings/MyListingsPage';
import { NewListingPage } from '@/pages/my-listings/NewListingPage';
import { AuthLayout } from './layouts/AuthLayout';
import { RootLayout } from './layouts/RootLayout';

const signedIn = (page: ReactNode) => <RequireAuth>{page}</RequireAuth>;
const guestOnly = (page: ReactNode) => <GuestOnly>{page}</GuestOnly>;

export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    children: [
      { index: true, element: <HomePage />, handle: { fullHeight: true } },
      // Category / parish landing pages (the ones Google lists): same browse page, filters in the path.
      { path: 'rent/in/:parish', element: <HomePage />, handle: { fullHeight: true } },
      { path: 'rent/:category', element: <HomePage />, handle: { fullHeight: true } },
      { path: 'rent/:category/:parish', element: <HomePage />, handle: { fullHeight: true } },
      { path: 'listings/:slug', element: <ListingPage /> },
      { path: 'wanted', element: <WantedPage /> },
      { path: 'terms', element: <TermsPage /> },
      { path: 'privacy', element: <PrivacyPage /> },
      { path: 'wanted/new', element: signedIn(<NewWantedPage />) },
      { path: 'wanted/:id', element: <WantedDetailPage /> },

      { path: 'welcome', element: signedIn(<WelcomePage />) },
      { path: 'account', element: signedIn(<AccountPage />) },
      { path: 'my/listings', element: signedIn(<MyListingsPage />) },
      { path: 'my/saved', element: signedIn(<SavedPage />) },
      { path: 'my/listings/new', element: signedIn(<NewListingPage />) },
      { path: 'my/listings/:id', element: signedIn(<EditListingPage />) },
      { path: 'my/listings/:id/checkout', element: signedIn(<CheckoutPage />) },
      { path: 'checkout/test/:reference', element: signedIn(<TestPaymentPage />) },
      { path: 'checkout/orders/:id', element: signedIn(<OrderStatusPage />) },
      { path: 'my/enquiries', element: signedIn(<RequestsPage />) },
      { path: 'messages', element: signedIn(<MessagesPage />), handle: { fullHeight: true } },
      { path: 'messages/:id', element: signedIn(<MessagesPage />), handle: { fullHeight: true } },
      { path: 'my/enquiries/sent', element: <Navigate to="/my/enquiries" replace /> },

      {
        path: 'admin/listings',
        element: (
          <RequireAdmin>
            <AdminListingsPage />
          </RequireAdmin>
        ),
      },
      {
        path: 'admin',
        element: (
          <RequireAdmin>
            <AdminOverviewPage />
          </RequireAdmin>
        ),
      },
      {
        path: 'admin/reports',
        element: (
          <RequireAdmin>
            <AdminReportsPage />
          </RequireAdmin>
        ),
      },
      {
        path: 'admin/users',
        element: (
          <RequireAdmin>
            <AdminUsersPage />
          </RequireAdmin>
        ),
      },
      {
        path: 'admin/users/:id',
        element: (
          <RequireAdmin>
            <AdminUserPage />
          </RequireAdmin>
        ),
      },
      {
        path: 'admin/verifications',
        element: (
          <RequireAdmin>
            <AdminVerificationsPage />
          </RequireAdmin>
        ),
      },
      {
        path: 'admin/packages',
        element: (
          <RequireAdmin>
            <AdminPackagesPage />
          </RequireAdmin>
        ),
      },

      { path: '*', element: <NotFoundPage /> },
    ],
  },
  {
    element: <AuthLayout />,
    children: [
      { path: 'login', element: guestOnly(<LoginPage />) },
      { path: 'register', element: guestOnly(<RegisterPage />) },
      { path: 'forgot-password', element: <ForgotPasswordPage /> },
      { path: 'reset-password', element: <ResetPasswordPage /> },
      { path: 'verify-email', element: <VerifyEmailPage /> },
      { path: 'keep-listings-up', element: <KeepListingsUpPage /> },
    ],
  },
]);
