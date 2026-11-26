import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from './context/AuthContext';
import Layout from './components/Layout';
import { homeFor, Spinner } from './components/ui';
import Landing from './pages/Landing';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import Jobs from './pages/Jobs';
import Tracker from './pages/Tracker';
import Reminders from './pages/Reminders';
import Strategy from './pages/Strategy';
import Mock from './pages/Mock';
import Practice from './pages/Practice';
import History from './pages/History';
import Resume from './pages/Resume';
import Experts from './pages/Experts';
import Sessions from './pages/Sessions';
import Recruiter from './pages/Recruiter';
import Interviewer from './pages/Interviewer';
import Profile from './pages/Profile';
import Call from './pages/Call';

function Protected({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <Spinner text="Loading..." />;
  return user ? children : <Navigate to="/login" replace />;
}

// Restrict a page to some roles; everyone else is sent to their own home page
const Only = ({ roles, children }) => {
  const { user } = useAuth();
  return roles.includes(user.role) ? children : <Navigate to={homeFor(user.role)} replace />;
};
const S = ({ children }) => <Only roles={['user', 'admin']}>{children}</Only>;

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/login" element={<Login />} />
      <Route element={<Protected><Layout /></Protected>}>
        <Route path="/dashboard" element={<S><Dashboard /></S>} />
        <Route path="/jobs" element={<S><Jobs /></S>} />
        <Route path="/tracker" element={<S><Tracker /></S>} />
        <Route path="/reminders" element={<S><Reminders /></S>} />
        <Route path="/strategy" element={<S><Strategy /></S>} />
        <Route path="/mock" element={<S><Mock /></S>} />
        <Route path="/practice" element={<S><Practice /></S>} />
        <Route path="/history" element={<S><History /></S>} />
        <Route path="/resume" element={<S><Resume /></S>} />
        <Route path="/experts" element={<S><Experts /></S>} />
        <Route path="/sessions" element={<S><Sessions /></S>} />
        <Route path="/recruiter" element={<Only roles={['recruiter', 'admin']}><Recruiter /></Only>} />
        <Route path="/interviewer" element={<Only roles={['interviewer']}><Interviewer /></Only>} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/call/:roomId" element={<Only roles={['user', 'admin', 'interviewer']}><Call /></Only>} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
