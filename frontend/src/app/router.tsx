import type { ReactNode } from 'react';
import { createBrowserRouter } from 'react-router';
import { GuestOnly, RequireAdmin, RequireAuth } from '@/features/auth/guards';
import { AccountPage } from '@/pages/AccountPage';
import { AdminListingsPage } from '@/pages/admin/AdminListingsPage';
import { HomePage } from '@/pages/HomePage';
import { ListingPage } from '@/pages/ListingPage';
import { NotFoundPage } from '@/pages/NotFoundPage';
import { ForgotPasswordPage } from '@/pages/auth/ForgotPasswordPage';
import { LoginPage } from '@/pages/auth/LoginPage';
import { RegisterPage } from '@/pages/auth/RegisterPage';
import { ResetPasswordPage } from '@/pages/auth/ResetPasswordPage';
import { VerifyEmailPage } from '@/pages/auth/VerifyEmailPage';
import { ReceivedEnquiriesPage } from '@/pages/enquiries/ReceivedEnquiriesPage';
import { SentEnquiriesPage } from '@/pages/enquiries/SentEnquiriesPage';
import { EditListingPage } from '@/pages/my-listings/EditListingPage';
import { MyListingsPage } from '@/pages/my-listings/MyListingsPage';
import { NewListingPage } from '@/pages/my-listings/NewListingPage';
import { AuthLayout } from './layouts/AuthLayout';
import { RootLayout } from './layouts/RootLayout';

const signedIn = (page: ReactNode) => <RequireAuth>{page}</RequireAuth>;
const guestOnly = (page: ReactNode) => <GuestOnly>{page}</GuestOnly>;

export const router = createBrowserRouter([
  {
    // Full layout: navbar with search, account links and footer.
    element: <RootLayout />,
    children: [
      // Public: anyone can browse and view listings.
      // Fills the screen on desktop; only the results area scrolls (see RootLayout).
      { index: true, element: <HomePage />, handle: { fullHeight: true } },
      { path: 'listings/:slug', element: <ListingPage /> },

      // Signed-in users
      { path: 'account', element: signedIn(<AccountPage />) },
      { path: 'my/listings', element: signedIn(<MyListingsPage />) },
      { path: 'my/listings/new', element: signedIn(<NewListingPage />) },
      { path: 'my/listings/:id', element: signedIn(<EditListingPage />) },
      { path: 'my/enquiries', element: signedIn(<ReceivedEnquiriesPage />) },
      { path: 'my/enquiries/sent', element: signedIn(<SentEnquiriesPage />) },

      // Admin
      {
        path: 'admin/listings',
        element: (
          <RequireAdmin>
            <AdminListingsPage />
          </RequireAdmin>
        ),
      },

      { path: '*', element: <NotFoundPage /> },
    ],
  },
  {
    // Minimal layout for sign-in pages: logo only, no navbar.
    element: <AuthLayout />,
    children: [
      { path: 'login', element: guestOnly(<LoginPage />) },
      { path: 'register', element: guestOnly(<RegisterPage />) },
      { path: 'forgot-password', element: <ForgotPasswordPage /> },
      { path: 'reset-password', element: <ResetPasswordPage /> },
      { path: 'verify-email', element: <VerifyEmailPage /> },
    ],
  },
]);
