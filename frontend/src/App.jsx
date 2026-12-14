import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router';
import { useAuth } from './auth.jsx';
import Layout from './components/Layout.jsx';
import FatalGate from './components/FatalGate.jsx';
import { Thinking } from './components/ui.jsx';

const page = (load) => lazy(load);
const Landing = page(() => import('./pages/Landing.jsx'));
const Auth = page(() => import('./pages/Auth.jsx'));
const Dashboard = page(() => import('./pages/Dashboard.jsx'));
const Profile = page(() => import('./pages/Profile.jsx'));
const Interviews = page(() => import('./pages/Interviews.jsx'));
const InterviewRoom = page(() => import('./pages/InterviewRoom.jsx'));
const Roadmap = page(() => import('./pages/Roadmap.jsx'));
const Aptitude = page(() => import('./pages/Aptitude.jsx'));
const CsHub = page(() => import('./pages/CsHub.jsx'));
const ExamRoom = page(() => import('./pages/ExamRoom.jsx'));
const Content = page(() => import('./pages/Content.jsx'));
const Admin = page(() => import('./pages/Admin.jsx'));
const NotFound = page(() => import('./pages/NotFound.jsx'));

// The admin page exists only when VITE_ADMIN_PATH is set. Nothing on the site links to it.
const ADMIN = import.meta.env.VITE_ADMIN_PATH;
// Real pages that need a login. Anything else is a genuine 404.
const PRIVATE = ['profile', 'interview', 'roadmap', 'aptitude', 'cs', 'exam', 'content'];

export default function App() {
  const { user, ready } = useAuth();
  if (!ready) {
    return (
      <>
        <FatalGate />
        <Thinking label="Opening Fluke" />
      </>
    );
  }

  return (
    <>
      <FatalGate />
      <Suspense fallback={<Thinking label="Loading" />}>
        <Routes>
          {ADMIN && <Route path={`/${ADMIN}`} element={<Admin />} />}
          {user ? (
            <>
              <Route path="/login" element={<Navigate to="/" replace />} />
              <Route path="/signup" element={<Navigate to="/" replace />} />
              <Route element={<Layout />}>
                <Route path="/" element={<Dashboard />} />
                <Route path="/profile" element={<Profile />} />
                <Route path="/interview" element={<Interviews />} />
                <Route path="/interview/:id" element={<InterviewRoom />} />
                <Route path="/roadmap" element={<Roadmap />} />
                <Route path="/aptitude" element={<Aptitude />} />
                <Route path="/cs" element={<CsHub />} />
                <Route path="/exam/:id" element={<ExamRoom />} />
                <Route path="/content" element={<Content />} />
              </Route>
            </>
          ) : (
            <>
              <Route path="/" element={<Landing />} />
              <Route path="/login" element={<Auth mode="login" />} />
              <Route path="/signup" element={<Auth mode="signup" />} />
              {PRIVATE.map((p) => (
                <Route key={p} path={`/${p}/*`} element={<Navigate to="/login" replace />} />
              ))}
            </>
          )}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </>
  );
}
