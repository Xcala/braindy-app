import { createBrowserRouter, Navigate } from 'react-router';
import { RequireAdmin, RequireAuth } from '../auth/RequireAuth';
import { AppShell } from './AppShell';
import { Landing } from './Landing';
import { RouteError } from '../components/RouteError';
import { Login } from '../pages/Login';
import { EnterLink } from '../pages/EnterLink';
import { MyBrand } from '../pages/MyBrand';
import { BrandBrain } from '../pages/BrandBrain';
import { MyAssets } from '../pages/MyAssets';
import { DeliveriesToFiles } from '../assets/DeliveriesToFiles';
import { MyApps } from '../pages/MyApps';
import { Calendar } from '../pages/Calendar';
import { Pauta } from '../pages/Pauta';
import { MyPlan } from '../pages/MyPlan';
import { MyResearch } from '../pages/MyResearch';
import { MyAgents } from '../pages/MyAgents';
import { AdminBrands } from '../pages/admin/Brands';
import { AdminProposals } from '../pages/admin/Proposals';
import { CasesPage } from '../proposals/cases/CasesPage';
import { CaseEditor } from '../proposals/cases/CaseEditor';
import { ProposalPreview } from '../pages/admin/ProposalPreview';
import { ProposalDetail } from '../pages/admin/ProposalDetail';
import { PublicProposal } from '../pages/PublicProposal';
import { Requests } from '../pages/Requests';
import { RequestDetail } from '../pages/RequestDetail';
import { BatchApprove } from '../pages/BatchApprove';
import { Home } from '../pages/Home';
import { AdminTeam } from '../pages/admin/Team';
import { AdminWhatsapp } from '../pages/admin/Whatsapp';
import { PublicReview } from '../pages/PublicReview';
import { PublicPiece } from '../pages/PublicPiece';
import { PublicUpload } from '../pages/PublicUpload';
import { PublicCredentials } from '../pages/PublicCredentials';
import { PublicShowcase } from '../pages/PublicShowcase';
import { Settings } from '../pages/Settings';
import { Onboarding } from '../pages/Onboarding';
import { Report } from '../pages/Report';
import { AdminOnboarding } from '../pages/admin/Onboarding';
import { AdminBilling } from '../pages/admin/Billing';
import { AdminCosts } from '../pages/admin/Costs';
import { AdminAiHealth } from '../pages/admin/AiHealth';
import { AdminUsage } from '../pages/admin/Usage';
import { Pay, PaySuccess } from '../pages/Pay';
import { AdminToday } from '../pages/admin/Today';
import { Learn, LearnLesson } from '../pages/Learn';
import { Resources } from '../pages/Resources';
import { Wishlist } from '../pages/Wishlist';
import { AdminCriterio } from '../pages/admin/Criterio';
import { AdminStudio } from '../pages/admin/Studio';
import { Connect } from '../pages/Connect';
import { Account } from '../pages/Account';
import { Cards } from '../pages/Cards';
import { Alerts } from '../pwa/Alerts';
import { OpenFile } from '../pages/OpenFile';
import { WrapPage } from '../wrap/WrapPage';
import { AdminWrap } from '../wrap/AdminWrap';

export const router = createBrowserRouter([
  { path: '/login', element: <Login />, errorElement: <RouteError /> },
  { path: '/p/:token', element: <PublicProposal />, errorElement: <RouteError /> },
  { path: '/r/:token', element: <PublicReview />, errorElement: <RouteError /> },
  { path: '/u/:token', element: <PublicUpload />, errorElement: <RouteError /> },
  { path: '/k/:token', element: <PublicCredentials />, errorElement: <RouteError /> },
  { path: '/entrar/:token', element: <EnterLink />, errorElement: <RouteError /> },
  { path: '/s/:token', element: <PublicShowcase />, errorElement: <RouteError /> },
  { path: '/v/:token', element: <PublicPiece />, errorElement: <RouteError /> },
  {
    element: <RequireAuth />,
    errorElement: <RouteError />,
    children: [
      // Consent for the remote Braindy connector (Claude): outside the app shell, like the login.
      { path: 'conectar', element: <Connect /> },
      { path: 'open/:brandId/:assetId', element: <OpenFile /> },
      // The live presentation inside the proposal editor (an iframe): outside the app shell.
      { element: <RequireAdmin />, children: [{ path: 'admin/proposals/:id/preview', element: <ProposalPreview /> }] },
      {
        element: <AppShell />,
        children: [
          { index: true, element: <Landing /> },
          { path: 'home', element: <Home /> },
          { path: 'wrap', element: <WrapPage /> },
          { path: 'brand', element: <Navigate to="/brand/visual" replace /> },
          { path: 'brand/docs', element: <Navigate to="/brand/visual" replace /> },
          { path: 'brand/brain', element: <BrandBrain /> },
          { path: 'brand/:view', element: <MyBrand /> },
          { path: 'assets', element: <MyAssets /> },
          // Deliveries and Library are one page since 2026-11-29: approved deliveries are a filter of Files.
          { path: 'deliveries', element: <DeliveriesToFiles /> },
          { path: 'apps', element: <MyApps /> },
          { path: 'agents', element: <MyAgents /> },
          { path: 'calendar', element: <Calendar /> },
          { path: 'pauta', element: <Pauta /> },
          { path: 'research', element: <MyResearch /> },
          { path: 'ask', element: <Navigate to="/requests?new=1" replace /> },
          { path: 'requests', element: <Requests /> },
          { path: 'requests/approve', element: <BatchApprove /> },
          { path: 'requests/:id', element: <RequestDetail /> },
          { path: 'accesses', element: <Navigate to="/plan?tab=apps" replace /> },
          { path: 'settings', element: <Settings /> },
          { path: 'onboarding', element: <Onboarding /> },
          { path: 'report', element: <Report /> },
          { path: 'learn', element: <Learn /> },
          { path: 'learn/:id', element: <LearnLesson /> },
          { path: 'resources', element: <Resources /> },
          { path: 'wishlist', element: <Wishlist /> },
          { path: 'plan', element: <MyPlan /> },
          { path: 'account', element: <Account /> },
          { path: 'cards', element: <Cards /> },
          { path: 'alerts', element: <Alerts /> },
          { path: 'pay', element: <Pay /> },
          { path: 'pay/success', element: <PaySuccess /> },
          {
            element: <RequireAdmin />,
            children: [
              { path: 'admin/today', element: <AdminToday /> },
              { path: 'admin/studio', element: <AdminStudio /> },
              { path: 'admin/brands', element: <AdminBrands /> },
              { path: 'admin/criterio', element: <AdminCriterio /> },
              { path: 'admin/proposals', element: <AdminProposals /> },
              { path: 'admin/proposals/cases', element: <CasesPage /> },
              { path: 'admin/proposals/cases/:caseId', element: <CaseEditor /> },
              { path: 'admin/proposals/:id', element: <ProposalDetail /> },
              { path: 'team', element: <AdminTeam /> },
              { path: 'admin/whatsapp', element: <AdminWhatsapp /> },
              { path: 'admin/onboarding', element: <AdminOnboarding /> },
              { path: 'admin/billing', element: <AdminBilling /> },
              { path: 'admin/costs', element: <AdminCosts /> },
              { path: 'admin/ai', element: <AdminAiHealth /> },
              { path: 'admin/usage', element: <AdminUsage /> },
              { path: 'admin/wrap', element: <AdminWrap /> },
            ],
          },
        ],
      },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
]);
