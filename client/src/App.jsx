import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import ProtectedRoute from './components/auth/ProtectedRoute';
import RoleProtectedRoute from './components/auth/RoleProtectedRoute';
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import AdminDashboard from './pages/admin/AdminDashboard';
import ElectionsList from './pages/admin/ElectionsList';
import ElectionForm from './pages/admin/ElectionForm';
import ElectionDetails from './pages/admin/ElectionDetails';
import ManageCandidates from './pages/admin/ManageCandidates';
import VoterDashboard from './pages/voter/VoterDashboard';
import VoterElections from './pages/voter/VoterElections';
import VoterElectionDetails from './pages/voter/VoterElectionDetails';
import VoterProfile from './pages/voter/VoterProfile';
import Results from './pages/Results';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          <Route element={<ProtectedRoute />}>
            <Route path="/results" element={<Results />} />

            <Route element={<RoleProtectedRoute allowedRoles={['admin']} />}>
              <Route path="/admin/dashboard" element={<AdminDashboard />} />
              <Route path="/admin/elections" element={<ElectionsList />} />
              <Route path="/admin/elections/create" element={<ElectionForm />} />
              <Route path="/admin/elections/:id" element={<ElectionDetails />} />
              <Route path="/admin/elections/:id/edit" element={<ElectionForm />} />
              <Route
                path="/admin/elections/:id/candidates"
                element={<ManageCandidates />}
              />
            </Route>

            <Route element={<RoleProtectedRoute allowedRoles={['voter']} />}>
              <Route path="/voter/dashboard" element={<VoterDashboard />} />
              <Route path="/voter/elections" element={<VoterElections />} />
              <Route path="/voter/elections/:id" element={<VoterElectionDetails />} />
              <Route path="/voter/profile" element={<VoterProfile />} />
            </Route>
          </Route>
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}
