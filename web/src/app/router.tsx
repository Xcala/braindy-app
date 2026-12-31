import { createBrowserRouter, Navigate } from 'react-router';
import { RequireAdmin, RequireAuth } from '../auth/RequireAuth';
import { Landing } from './Landing';
import { RouteError } from '../components/RouteError';
import { PageLoading } from '../components/PageLoading';
import { page, watchTarget } from './lazyPage';
import { DeliveriesToFiles } from '../assets/DeliveriesToFiles';

// Every page is its own file, fetched when it is opened (2026-12-26): a client never downloads the admin.
export const router = createBrowserRouter([
  { path: '/login', lazy: page(() => import('../pages/Login'), 'Login'), errorElement: <RouteError />, hydrateFallbackElement: <PageLoading /> },
  { path: '/p/:token', lazy: page(() => import('../pages/PublicProposal'), 'PublicProposal'), errorElement: <RouteError />, hydrateFallbackElement: <PageLoading /> },
  { path: '/r/:token', lazy: page(() => import('../pages/PublicReview'), 'PublicReview'), errorElement: <RouteError />, hydrateFallbackElement: <PageLoading /> },
  { path: '/u/:token', lazy: page(() => import('../pages/PublicUpload'), 'PublicUpload'), errorElement: <RouteError />, hydrateFallbackElement: <PageLoading /> },
  { path: '/k/:token', lazy: page(() => import('../pages/PublicCredentials'), 'PublicCredentials'), errorElement: <RouteError />, hydrateFallbackElement: <PageLoading /> },
  { path: '/entrar/:token', lazy: page(() => import('../pages/EnterLink'), 'EnterLink'), errorElement: <RouteError />, hydrateFallbackElement: <PageLoading /> },
  { path: '/s/:token', lazy: page(() => import('../pages/PublicShowcase'), 'PublicShowcase'), errorElement: <RouteError />, hydrateFallbackElement: <PageLoading /> },
  { path: '/v/:token', lazy: page(() => import('../pages/PublicPiece'), 'PublicPiece'), errorElement: <RouteError />, hydrateFallbackElement: <PageLoading /> },
  {
    element: <RequireAuth />,
    errorElement: <RouteError />,
    hydrateFallbackElement: <PageLoading />,
    children: [
      // Consent for the remote Braindy connector (Claude): outside the app shell, like the login.
      { path: 'conectar', lazy: page(() => import('../pages/Connect'), 'Connect') },
      { path: 'open/:brandId/:assetId', lazy: page(() => import('../pages/OpenFile'), 'OpenFile') },
      // The live presentation inside the proposal editor (an iframe): outside the app shell.
      { element: <RequireAdmin />, children: [{ path: 'admin/proposals/:id/preview', lazy: page(() => import('../pages/admin/ProposalPreview'), 'ProposalPreview') }] },
      {
        lazy: page(() => import('./AppShell'), 'AppShell'),
        children: [
          { index: true, element: <Landing /> },
          { path: 'home', lazy: page(() => import('../pages/Home'), 'Home') },
          { path: 'wrap', lazy: page(() => import('../wrap/WrapPage'), 'WrapPage') },
          { path: 'brand', element: <Navigate to="/brand/visual" replace /> },
          { path: 'brand/docs', element: <Navigate to="/brand/visual" replace /> },
          { path: 'brand/brain', lazy: page(() => import('../pages/BrandBrain'), 'BrandBrain') },
          { path: 'brand/:view', lazy: page(() => import('../pages/MyBrand'), 'MyBrand') },
          { path: 'assets', lazy: page(() => import('../pages/MyAssets'), 'MyAssets') },
          // Deliveries and Library are one page since 2026-11-29: approved deliveries are a filter of Files.
          { path: 'deliveries', element: <DeliveriesToFiles /> },
          { path: 'apps', lazy: page(() => import('../pages/MyApps'), 'MyApps') },
          { path: 'agents', lazy: page(() => import('../pages/MyAgents'), 'MyAgents') },
          { path: 'agents/:agentId', lazy: page(() => import('../pages/VoiceAgentPage'), 'VoiceAgentPage') },
          { path: 'calendar', lazy: page(() => import('../pages/Calendar'), 'Calendar') },
          { path: 'pauta', lazy: page(() => import('../pages/Pauta'), 'Pauta') },
          { path: 'research', lazy: page(() => import('../pages/MyResearch'), 'MyResearch') },
          { path: 'ask', element: <Navigate to="/requests?new=1" replace /> },
          { path: 'requests', lazy: page(() => import('../pages/Requests'), 'Requests') },
          { path: 'requests/approve', lazy: page(() => import('../pages/BatchApprove'), 'BatchApprove') },
          { path: 'requests/:id', lazy: page(() => import('../pages/RequestDetail'), 'RequestDetail') },
          { path: 'accesses', element: <Navigate to="/plan?tab=apps" replace /> },
          { path: 'settings', lazy: page(() => import('../pages/Settings'), 'Settings') },
          { path: 'onboarding', lazy: page(() => import('../pages/Onboarding'), 'Onboarding') },
          { path: 'report', lazy: page(() => import('../pages/Report'), 'Report') },
          { path: 'learn', lazy: page(() => import('../pages/Learn'), 'Learn') },
          { path: 'learn/:id', lazy: page(() => import('../pages/Learn'), 'LearnLesson') },
          { path: 'resources', lazy: page(() => import('../pages/Resources'), 'Resources') },
          { path: 'wishlist', lazy: page(() => import('../pages/Wishlist'), 'Wishlist') },
          { path: 'plan', lazy: page(() => import('../pages/MyPlan'), 'MyPlan') },
          { path: 'account', lazy: page(() => import('../pages/Account'), 'Account') },
          { path: 'cards', lazy: page(() => import('../pages/Cards'), 'Cards') },
          { path: 'alerts', lazy: page(() => import('../pwa/Alerts'), 'Alerts') },
          { path: 'pay', lazy: page(() => import('../pages/Pay'), 'Pay') },
          { path: 'pay/success', lazy: page(() => import('../pages/Pay'), 'PaySuccess') },
          {
            element: <RequireAdmin />,
            children: [
              { path: 'admin/today', lazy: page(() => import('../pages/admin/Today'), 'AdminToday') },
              { path: 'admin/studio', lazy: page(() => import('../pages/admin/Studio'), 'AdminStudio') },
              { path: 'admin/brands', lazy: page(() => import('../pages/admin/Brands'), 'AdminBrands') },
              { path: 'admin/criterio', lazy: page(() => import('../pages/admin/Criterio'), 'AdminCriterio') },
              { path: 'admin/proposals', lazy: page(() => import('../pages/admin/Proposals'), 'AdminProposals') },
              { path: 'admin/proposals/cases', lazy: page(() => import('../proposals/cases/CasesPage'), 'CasesPage') },
              { path: 'admin/proposals/cases/:caseId', lazy: page(() => import('../proposals/cases/CaseEditor'), 'CaseEditor') },
              { path: 'admin/proposals/:id', lazy: page(() => import('../pages/admin/ProposalDetail'), 'ProposalDetail') },
              { path: 'team', lazy: page(() => import('../pages/admin/Team'), 'AdminTeam') },
              { path: 'admin/whatsapp', lazy: page(() => import('../pages/admin/Whatsapp'), 'AdminWhatsapp') },
              { path: 'admin/onboarding', lazy: page(() => import('../pages/admin/Onboarding'), 'AdminOnboarding') },
              { path: 'admin/billing', lazy: page(() => import('../pages/admin/Billing'), 'AdminBilling') },
              { path: 'admin/costs', lazy: page(() => import('../pages/admin/Costs'), 'AdminCosts') },
              { path: 'admin/ai', lazy: page(() => import('../pages/admin/AiHealth'), 'AdminAiHealth') },
              { path: 'admin/usage', lazy: page(() => import('../pages/admin/Usage'), 'AdminUsage') },
              { path: 'admin/wrap', lazy: page(() => import('../wrap/AdminWrap'), 'AdminWrap') },
            ],
          },
        ],
      },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
]);
watchTarget(router);
